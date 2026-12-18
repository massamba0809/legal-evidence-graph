"""Lecture du graphe : article, relations autour d'articles candidats, références sortantes.

Backend : Neo4j. Si Neo4j est injoignable et GRAPH_FALLBACK_JSON=true, les mêmes relations
(extraites de façon déterministe) sont lues depuis data/processed/ ; chaque résultat porte
alors backend="json_fallback". Aucune relation n'est jamais inventée.
"""
from __future__ import annotations

import json
import logging
from pathlib import Path

from config import settings
from graph import queries as Q
from graph.neo4j_client import Neo4jUnavailable, run_query

log = logging.getLogger(__name__)

ARTICLE_FIELDS = ("article_id", "article_number", "content", "pdf_page", "pdf_page_end", "document_id",
                  "document_title", "source_url", "section", "article_title", "text_title", "status",
                  "repealed_by", "source_quality")
RELATION_FIELDS = ("source_method", "confidence", "validation_status", "evidence_text",
                   "evidence_article_id", "evidence_page", "raw_citation")


# --------------------------------------------------------------------------- #
# Secours JSON (data/processed/)
# --------------------------------------------------------------------------- #
_json_cache: dict = {"key": None, "articles": {}, "relations": []}


def _load_processed() -> tuple[dict[str, dict], list[dict]]:
    files = sorted(Path(settings.PROCESSED_DIR).glob("*.json"))
    key = tuple((f.name, f.stat().st_mtime) for f in files)
    if _json_cache["key"] != key:
        articles, relations = {}, []
        for f in files:
            try:
                data = json.loads(f.read_text("utf-8"))
            except (OSError, json.JSONDecodeError):
                continue
            if not isinstance(data, dict) or "document" not in data:
                continue  # seuls les fichiers produits par l'ingestion
            for a in data.get("articles", []):
                articles[a["article_id"]] = a
                relations.extend(a.get("references", []))
        relations = [r for r in relations
                     if r["source_article_id"] in articles and r["target_article_id"] in articles]
        _json_cache.update(key=key, articles=articles, relations=relations)
    return _json_cache["articles"], _json_cache["relations"]


def _with_fallback(neo4j_fn, json_fn):
    try:
        return neo4j_fn()
    except Neo4jUnavailable as exc:
        if not settings.GRAPH_FALLBACK_JSON:
            raise
        log.warning("%s — lecture depuis data/processed/ (json_fallback)", exc)
        return json_fn()


def _result(seed: str, rtype: str, source: str, target: str, rel: dict, other: dict, backend: str) -> dict:
    out = {k: other.get(k) for k in ARTICLE_FIELDS}
    out.update({k: rel.get(k) for k in RELATION_FIELDS})
    out.update({
        "anchor_article_id": seed,
        "relation_type": rtype,
        "direction": "out" if source == seed else "in",
        "source_article_id": source,
        "target_article_id": target,
        "verified": rel.get("validation_status") == "verified",
        "backend": backend,
    })
    return out


# --------------------------------------------------------------------------- #
# API publique
# --------------------------------------------------------------------------- #
def get_article(article_id: str) -> dict | None:
    """Retourne un article (avec `document`) à partir de son identifiant, ou None."""
    def neo():
        rows = run_query(Q.GET_ARTICLE, {"article_id": article_id})
        if not rows:
            return None
        art = rows[0]["article"]
        art["document"] = rows[0]["document"]
        art["backend"] = "neo4j"
        return art

    def js():
        articles, _ = _load_processed()
        art = articles.get(article_id)
        return {**{k: v for k, v in art.items() if k != "references"}, "backend": "json_fallback"} if art else None

    return _with_fallback(neo, js)


def get_document(document_id: str) -> dict | None:
    """Métadonnées d'un document + relations entre documents (REPEALS entrantes/sortantes).
    Utile pour avertir : « ce texte est (possiblement) abrogé par … »."""
    def neo():
        rows = run_query(Q.GET_DOCUMENT, {"document_id": document_id})
        if not rows:
            return None
        return {**rows[0]["document"], "relations": rows[0]["relations"], "backend": "neo4j"}

    def js():
        for f in Path(settings.PROCESSED_DIR).glob("*.json"):
            try:
                data = json.loads(f.read_text("utf-8"))
            except (OSError, json.JSONDecodeError):
                continue
            if isinstance(data, dict) and data.get("document", {}).get("document_id") == document_id:
                rels_file = Path(settings.PROCESSED_DIR) / "_document_relations.json"
                rels = json.loads(rels_file.read_text("utf-8")).get("relations", []) if rels_file.exists() else []
                rels = [{**r, "direction": "out" if r["source_document_id"] == document_id else "in"}
                        for r in rels if document_id in (r["source_document_id"], r["target_document_id"])]
                return {**data["document"], "relations": rels, "backend": "json_fallback"}
        return None

    return _with_fallback(neo, js)


def retrieve_related(article_ids: list[str], include_to_verify: bool = True,
                     relation_types: list[str] | None = None, limit: int = 100) -> list[dict]:
    """Retourne les articles liés (1 saut, relations sortantes ET entrantes) aux articles fournis.

    Chaque résultat contient : article_id, article_number, content, pdf_page, document_id,
    relation_type, source_method, validation_status — plus anchor_article_id (article de départ),
    direction ("out" : l'ancre cite l'article ; "in" : l'article cite l'ancre),
    source_article_id, target_article_id, verified, confidence, evidence_text, evidence_page, backend.

    Tri : relations vérifiées d'abord, puis confiance décroissante.
    `include_to_verify=False` ne garde que les relations validation_status="verified".
    """
    ids = [a for a in dict.fromkeys(article_ids or []) if a]
    if not ids:
        return []
    types = [t for t in (relation_types or Q.RELATION_TYPES) if t in Q.RELATION_TYPES]

    def neo():
        rows = run_query(Q.RELATED, {"article_ids": ids, "types": types,
                                     "include_to_verify": include_to_verify, "limit": limit})
        return [_result(r["seed_id"], r["relation_type"], r["source_article_id"], r["target_article_id"],
                        r["rel"], r["other"], "neo4j") for r in rows]

    def js():
        articles, relations = _load_processed()
        out = []
        for seed in ids:
            for rel in relations:
                if rel["relation_type"] not in types:
                    continue
                if not include_to_verify and rel.get("validation_status") != "verified":
                    continue
                if seed not in (rel["source_article_id"], rel["target_article_id"]):
                    continue
                other_id = rel["target_article_id"] if rel["source_article_id"] == seed else rel["source_article_id"]
                out.append(_result(seed, rel["relation_type"], rel["source_article_id"],
                                   rel["target_article_id"], rel, articles[other_id], "json_fallback"))
        out.sort(key=lambda r: (ids.index(r["anchor_article_id"]), not r["verified"],
                                -(r["confidence"] or 0), r["article_id"]))
        return out[:limit]

    return _with_fallback(neo, js)


def get_references(article_id: str) -> list[dict]:
    """Retourne les références juridiques SORTANTES d'un article (articles qu'il cite / vise)."""
    def neo():
        rows = run_query(Q.OUTGOING_REFERENCES, {"article_id": article_id, "types": list(Q.RELATION_TYPES)})
        return [_result(article_id, r["relation_type"], article_id, r["target"]["article_id"],
                        r["rel"], r["target"], "neo4j") for r in rows]

    def js():
        return [r for r in retrieve_related([article_id], limit=1000) if r["direction"] == "out"]

    return _with_fallback(neo, js)


def get_subgraph(article_ids: list[str]) -> dict:
    """Sous-graphe (nœuds + arêtes) autour des articles, pour la visualisation."""
    nodes: dict[str, dict] = {}
    edges: dict[tuple, dict] = {}
    for aid in article_ids:
        art = get_article(aid)
        if art:
            nodes[aid] = {"id": aid, "label": f"Art. {art['article_number']}", "seed": True}
    for r in retrieve_related(article_ids, limit=500):
        nodes.setdefault(r["article_id"], {"id": r["article_id"], "label": f"Art. {r['article_number']}",
                                           "seed": False})
        key = (r["source_article_id"], r["target_article_id"], r["relation_type"])
        edges.setdefault(key, {"source": key[0], "target": key[1], "type": key[2],
                               "validation_status": r["validation_status"],
                               "source_method": r["source_method"], "evidence_text": r["evidence_text"]})
    return {"nodes": list(nodes.values()), "edges": list(edges.values())}
