"""Import des documents, articles et relations dans Neo4j (idempotent : MERGE + contraintes)."""
from __future__ import annotations

import logging
from collections import defaultdict
from datetime import datetime, timezone

from graph import queries as Q
from graph.neo4j_client import run_query

log = logging.getLogger(__name__)

# Propriétés stockées sur les nœuds (types simples uniquement : Neo4j refuse les maps imbriquées).
DOCUMENT_PROPS = ("document_id", "title", "document_type", "number", "source_url", "publication_date",
                  "effective_date", "status", "publisher", "retrieved_at", "file_name", "file_sha256",
                  "version_note", "quality_notes", "repealed_by")
ARTICLE_PROPS = ("article_id", "article_number", "content", "pdf_page", "pdf_page_end", "document_id",
                 "status", "section", "article_title", "text_title", "heading_note", "extraction_warnings", "source_url",
                 "document_title", "document_type", "effective_date", "source_quality", "repealed_by")
RELATION_PROPS = ("source_method", "confidence", "validation_status", "evidence_text",
                  "evidence_article_id", "evidence_page", "raw_citation", "source_quality")


def create_constraints() -> None:
    for stmt in Q.CONSTRAINTS:
        run_query(stmt, write=True)


def _document_node(meta: dict) -> dict:
    node = {k: meta.get(k) for k in DOCUMENT_PROPS if meta.get(k) is not None}
    if isinstance(node.get("quality_notes"), list):
        node["quality_notes"] = [str(x) for x in node["quality_notes"]]
    return node


def build_graph(meta: dict, articles: list[dict], batch_size: int = 500) -> dict:
    """Crée/Met à jour Document, Article, CONTAINS et les relations détectées.
    Les relations dont une extrémité est absente du graphe sont ignorées (MATCH)."""
    create_constraints()
    doc_id = meta["document_id"]
    run_query(Q.UPSERT_DOCUMENT, {"doc": _document_node(meta)}, write=True)

    nodes = [{k: a.get(k) for k in ARTICLE_PROPS if a.get(k) is not None} for a in articles]
    for i in range(0, len(nodes), batch_size):
        run_query(Q.UPSERT_ARTICLES, {"document_id": doc_id, "articles": nodes[i:i + batch_size]}, write=True)

    # Ré-ingestion : on repart des relations réellement présentes dans l'extraction courante.
    run_query(Q.DELETE_DOCUMENT_RELATIONS, {"document_id": doc_id, "types": list(Q.RELATION_TYPES)}, write=True)

    detected_at = datetime.now(timezone.utc).isoformat(timespec="seconds")
    by_type: dict[str, list[dict]] = defaultdict(list)
    for art in articles:
        for ref in art.get("references", []):
            rtype = ref.get("relation_type")
            if rtype not in Q.UPSERT_RELATIONS:
                log.warning("Type de relation ignoré : %s", rtype)
                continue
            props = {k: ref.get(k) for k in RELATION_PROPS if ref.get(k) is not None}
            props["detected_at"] = detected_at
            by_type[rtype].append({"source_article_id": ref["source_article_id"],
                                   "target_article_id": ref["target_article_id"], "props": props})

    counts = {}
    for rtype, rels in by_type.items():
        for i in range(0, len(rels), batch_size):
            run_query(Q.UPSERT_RELATIONS[rtype], {"relations": rels[i:i + batch_size]}, write=True)
        counts[rtype] = len(rels)
    return {"document_id": doc_id, "articles": len(nodes), "relations": counts}


def apply_document_relations(relations: list[dict], repealed: dict[str, dict]) -> None:
    """(:Document)-[:REPEALS]->(:Document) + statut du document abrogé et de ses articles."""
    run_query(Q.DELETE_DOCUMENT_REPEALS, write=True)
    rels = [{"source": r["source_document_id"], "target": r["target_document_id"],
             "props": {k: r.get(k) for k in RELATION_PROPS + ("source_quality",) if r.get(k) is not None}}
            for r in relations]
    if rels:
        run_query(Q.UPSERT_DOCUMENT_REPEALS, {"relations": rels}, write=True)
    for doc_id, info in repealed.items():
        run_query(Q.MARK_REPEALED, {"document_id": doc_id, "status": info["status"], "by": info["by"]},
                  write=True)


def graph_stats() -> dict:
    stats = run_query(Q.STATS)[0]
    stats["by_type"] = run_query(Q.RELATION_COUNTS)
    return stats
