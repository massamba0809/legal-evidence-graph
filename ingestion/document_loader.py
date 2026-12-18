"""Orchestration de l'ingestion d'un document : PDF -> articles JSON (data/processed/) -> Neo4j."""
from __future__ import annotations

import json
import logging
import re
from pathlib import Path

from pydantic import BaseModel, ValidationError

from config import settings
from ingestion.article_parser import detect_document_repeals, extract_references, finalize, parse_articles
from ingestion.pdf_extractor import PdfExtractionError, extract_pages

log = logging.getLogger(__name__)


class ArticleRecord(BaseModel):
    """Contrat d'article partagé avec retrieval/ (champs obligatoires sans valeur par défaut)."""
    document_id: str
    article_id: str
    article_number: str
    content: str
    pdf_page: int | None = None
    source_url: str | None = None
    document_title: str | None = None
    document_type: str | None = None
    effective_date: str | None = None
    status: str = "to_verify"
    references: list[dict] = []
    article_title: str | None = None


def load_sources(path: Path | None = None) -> dict[str, dict]:
    """Registre des sources (data/documents/sources.json) indexé par `file_name`
    (chemin relatif à data/documents/, séparateur « / »)."""
    path = Path(path or settings.SOURCES_FILE)
    if not path.exists():
        return {}
    data = json.loads(path.read_text("utf-8"))
    return {d["file_name"]: d for d in data.get("documents", []) if d.get("file_name")}


def _other_documents(document_id: str) -> list[dict]:
    """Codes déjà ingérés (data/processed/) pouvant être cités nommément par ce document."""
    from ingestion.article_parser import number_key
    docs = []
    for f in sorted(Path(settings.PROCESSED_DIR).glob("*.json")):
        try:
            data = json.loads(f.read_text("utf-8"))
        except (OSError, json.JSONDecodeError):
            continue
        meta = data.get("document") if isinstance(data, dict) else None
        if not meta or meta.get("document_id") == document_id or meta.get("document_type") != "code":
            continue
        by_key = {}
        for a in data.get("articles", []):
            m = re.match(r"^([A-Z]?)\.?(\d+)(?:\s+(\w+))?$", a["article_number"])
            if m and "_DUP" not in a["article_id"]:
                by_key[number_key(m.group(1), m.group(2), m.group(3))] = a
        docs.append({"document_id": meta["document_id"], "title": meta.get("title"),
                     "publication_date": meta.get("publication_date"), "articles_by_key": by_key})
    return docs


def _default_document_id(pdf_path: Path) -> str:
    return re.sub(r"[^A-Z0-9]+", "_", pdf_path.stem.upper()).strip("_")


def ingest_document(pdf_path: str, metadata: dict, to_neo4j: bool = True) -> dict:
    """Extrait les articles d'un PDF, les enregistre dans data/processed/<document_id>.json
    et les importe dans Neo4j.

    metadata : document_id (sinon dérivé du nom de fichier), title, document_type, source_url,
               publication_date, effective_date, status, publisher, retrieved_at, version_note...

    Ne lève pas d'exception : retourne un rapport avec status "ok" | "partial" | "error".
    "partial" = JSON produit mais import Neo4j impossible (Neo4j arrêté, par exemple).
    """
    path = Path(pdf_path)
    meta = {"status": "to_verify", "document_type": "unknown", **(metadata or {})}
    meta.setdefault("document_id", _default_document_id(path))
    meta.setdefault("title", path.stem)
    meta.setdefault("file_name", path.name)
    report: dict = {"document_id": meta["document_id"], "file": str(path), "status": "error"}

    try:
        pages, ext_info = extract_pages(str(path))
        articles, parse_report = parse_articles(pages, meta)
        parse_report["two_column_pages"] = ext_info.two_column_pages
        parse_report["ocr_pages"] = ext_info.ocr_pages
        parse_report["repeated_lines_removed"] = ext_info.repeated_lines_removed
        if ext_info.ocr_pages:
            meta.setdefault("quality_notes", [])
            meta["quality_notes"] = list(meta["quality_notes"]) + [
                f"{ext_info.ocr_pages} page(s) issues d'OCR : texte à relire avant citation"]
        if not articles:
            report["error"] = "Aucun article détecté (mise en page non reconnue ?)"
            return report
        ref_stats = extract_references(articles, _other_documents(meta["document_id"]),
                                       meta.get("publication_date"))
        articles = finalize(articles)
        quality = "ocr" if ext_info.ocr_pages else "text"
        for a in articles:
            a["source_quality"] = quality
            if quality == "ocr":
                # Texte issu d'OCR : aucune relation n'est considérée comme vérifiée.
                for r in a["references"]:
                    r["validation_status"] = "to_verify"
                    r["source_quality"] = "ocr"
            ArticleRecord(**a)  # validation du contrat
    except (PdfExtractionError, ValidationError) as exc:
        report["error"] = str(exc)
        return report
    except Exception as exc:  # noqa: BLE001 — un document défectueux ne bloque pas les autres
        log.exception("Échec d'ingestion de %s", path)
        report["error"] = f"{exc.__class__.__name__}: {exc}"
        return report

    report.update({"extraction": parse_report, "references": ref_stats})

    out_dir = Path(settings.PROCESSED_DIR)
    out_dir.mkdir(parents=True, exist_ok=True)
    out_file = out_dir / f"{meta['document_id']}.json"
    tmp = out_file.with_suffix(".json.tmp")
    tmp.write_text(json.dumps({"document": meta, "report": report, "articles": articles},
                              ensure_ascii=False, indent=2), "utf-8")
    tmp.replace(out_file)
    report["output_file"] = str(out_file)
    report["status"] = "ok"

    if to_neo4j:
        from graph.graph_builder import build_graph
        from graph.neo4j_client import Neo4jUnavailable
        try:
            report["neo4j"] = build_graph(meta, articles)
        except Neo4jUnavailable as exc:
            report["neo4j"] = {"error": str(exc)}
            report["status"] = "partial"
        except Exception as exc:  # noqa: BLE001
            log.exception("Import Neo4j échoué pour %s", meta["document_id"])
            report["neo4j"] = {"error": f"{exc.__class__.__name__}: {exc}"}
            report["status"] = "partial"
    return report


# --------------------------------------------------------------------------- #
# Relations entre documents (abrogation d'un texte entier)
# --------------------------------------------------------------------------- #
DOCUMENT_RELATIONS_FILE = "_document_relations.json"  # « relation » dans le nom : ignoré par retrieval/


def link_documents(to_neo4j: bool = True) -> dict:
    """Détecte les abrogations entre documents ingérés (« La présente loi abroge la loi n° 97-17 »),
    marque le document abrogé et ses articles, puis écrit les relations Document -> Document.
    Statut de l'article abrogé : "repealed" si la relation est vérifiée, sinon "possibly_repealed"."""
    out_dir = Path(settings.PROCESSED_DIR)
    data = {}
    for f in sorted(out_dir.glob("*.json")):
        try:
            d = json.loads(f.read_text("utf-8"))
        except (OSError, json.JSONDecodeError):
            continue
        if isinstance(d, dict) and "document" in d:
            data[f] = d
    docs = [d["document"] for d in data.values()]
    relations = []
    for d in data.values():
        rels = detect_document_repeals(d["articles"], docs)
        if d["document"].get("quality_notes") and any("OCR" in q for q in d["document"]["quality_notes"]):
            for r in rels:
                r["validation_status"] = "to_verify"
                r["source_quality"] = "ocr"
        relations.extend(rels)

    repealed = {}
    for r in relations:
        status = "repealed" if r["validation_status"] == "verified" else "possibly_repealed"
        if repealed.get(r["target_document_id"], {}).get("status") != "repealed":
            repealed[r["target_document_id"]] = {"status": status, "by": r["source_document_id"],
                                                 "article": r["evidence_article_id"]}
    for f, d in data.items():
        info = repealed.get(d["document"]["document_id"])
        if not info:
            continue
        d["document"]["status"] = info["status"]
        d["document"]["repealed_by"] = info["by"]
        for a in d["articles"]:
            a["status"] = info["status"]
            a["repealed_by"] = info["by"]
        f.write_text(json.dumps(d, ensure_ascii=False, indent=2), "utf-8")

    (out_dir / DOCUMENT_RELATIONS_FILE).write_text(
        json.dumps({"relations": relations}, ensure_ascii=False, indent=2), "utf-8")
    result = {"relations": len(relations), "repealed": repealed}
    if to_neo4j:
        from graph.graph_builder import apply_document_relations
        from graph.neo4j_client import Neo4jUnavailable
        try:
            apply_document_relations(relations, repealed)
        except Neo4jUnavailable as exc:
            result["neo4j_error"] = str(exc)
    return result
