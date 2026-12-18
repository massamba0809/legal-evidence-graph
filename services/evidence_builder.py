"""Construction du dossier de preuves (Evidence Pack).

Règles :
  - le contenu juridique original n'est JAMAIS modifié (copie intégrale de `content`) ;
  - un article lié via une relation non vérifiée reste marqué comme tel et ne compte pas
    dans la suffisance des preuves ;
  - le score BM25 est un score de pertinence lexicale, pas un indice de validité juridique.
"""
from __future__ import annotations

from config import settings

ARTICLE_FIELDS = (
    "document_id",
    "article_id",
    "article_number",
    "content",
    "pdf_page",
    "source_url",
    "document_title",
    "document_type",
    "status",
)


def _excerpt(content: str, limit: int) -> str:
    """Extrait = préfixe exact du texte original (aucune reformulation)."""
    if len(content) <= limit:
        return content
    cut = content[:limit]
    return cut[: cut.rfind(" ")] if " " in cut else cut


def _evidence_item(article: dict, origin: str) -> dict:
    item = {k: article.get(k) for k in ARTICLE_FIELDS}
    content = article.get("content") or ""
    item["excerpt"] = _excerpt(content, settings.EXCERPT_CHARS)
    item["excerpt_truncated"] = len(item["excerpt"]) < len(content)
    item["origin"] = origin  # "retrieved" | "related"
    item["bm25_score"] = article.get("bm25_score")
    item["matched_terms"] = article.get("matched_terms", [])
    item["semantic_score"] = article.get("semantic_score")
    item["retrieval_method"] = article.get("retrieval_method", "bm25") if origin == "retrieved" else None
    item["source_verified"] = str(article.get("status", "")).lower() == "verified"
    item["is_demo"] = str(article.get("status", "")).lower() == "demo" or article.get("document_type") == "demo"
    item["is_repealed"] = str(article.get("status", "")).lower() in ("possibly_repealed", "repealed")
    item["repealed_by"] = article.get("repealed_by")
    item["source_quality"] = article.get("source_quality")
    item["relations"] = []
    return item


def build_evidence(question: str, retrieved_articles: list[dict], related_articles: list[dict]) -> dict:
    evidence: dict[str, dict] = {}
    for art in retrieved_articles:
        aid = art.get("article_id")
        if aid and aid not in evidence:
            evidence[aid] = _evidence_item(art, "retrieved")

    relations: dict[tuple, dict] = {}
    for art in related_articles:
        rel = art.get("relation") or {}
        aid = art.get("article_id")
        if rel.get("source_article_id") and rel.get("target_article_id"):
            key = (rel["source_article_id"], rel["target_article_id"], rel.get("relation_type"))
            relations.setdefault(key, {**rel, "verified": rel.get("status") == "verified"})
        if aid and aid not in evidence and art.get("content"):
            item = _evidence_item(art, "related")
            item["linked_via"] = rel.get("relation_type")
            item["link_verified"] = rel.get("status") == "verified"
            evidence[aid] = item

    # Rattacher les relations aux articles et compléter les numéros d'articles
    num_by_id = {aid: e.get("article_number") for aid, e in evidence.items()}
    graph_relations = []
    for rel in relations.values():
        rel["source_number"] = num_by_id.get(rel["source_article_id"])
        rel["target_number"] = num_by_id.get(rel["target_article_id"])
        rel["both_in_evidence"] = rel["source_article_id"] in evidence and rel["target_article_id"] in evidence
        graph_relations.append(rel)
        for end in (rel["source_article_id"], rel["target_article_id"]):
            if end in evidence:
                evidence[end]["relations"].append(
                    {k: rel[k] for k in ("source_article_id", "target_article_id", "relation_type", "status")}
                )

    items = list(evidence.values())
    retrieved = [e for e in items if e["origin"] == "retrieved"]
    sufficient = len(retrieved) >= settings.MIN_EVIDENCE

    warnings = []
    if not retrieved:
        warnings.append("Aucun article pertinent n'a été retrouvé dans le corpus pour cette question.")
    if any(e["is_demo"] for e in items):
        warnings.append("Les preuves proviennent du CORPUS DE DÉMONSTRATION : textes fictifs, sans valeur juridique.")
    repealed: dict[str, list[str]] = {}
    for it in items:
        if it["is_repealed"]:
            repealed.setdefault(f"{it['document_id']}|{it.get('repealed_by') or '?'}", []).append(str(it["article_number"]))
    for key, nums in repealed.items():
        doc, by = key.split("|")
        warnings.append(
            f"Articles {', '.join(dict.fromkeys(nums))} : issus de {doc}, POSSIBLEMENT ABROGÉ"
            + (f" par {by}" if by != "?" else "")
            + ". Ils ne doivent pas être présentés comme le droit en vigueur."
        )
    unverified: dict[str, list[str]] = {}
    for it in items:
        if not it["source_verified"] and not it["is_demo"] and not it["is_repealed"]:
            unverified.setdefault(it["document_id"], []).append(str(it["article_number"]))
    for doc, nums in unverified.items():
        warnings.append(f"Statut non vérifié ({doc}, articles {', '.join(dict.fromkeys(nums))}) : version et applicabilité "
                        "actuelle à contrôler au Journal officiel.")
    ocr = sorted({it["document_id"] for it in items if it.get("source_quality") == "ocr"})
    if ocr:
        warnings.append(f"Texte issu d'une reconnaissance optique (OCR) pour {', '.join(ocr)} : "
                        "des erreurs de lecture sont possibles, comparer avec le PDF.")
    if any(not r["verified"] for r in graph_relations):
        warnings.append("Certaines relations entre articles sont non vérifiées (extraction automatique ou démonstration).")

    if any(e.get("retrieval_method") == "semantic" for e in items):
        warnings.append("Certains articles ont été retrouvés uniquement par similarité sémantique, sans terme "
                        "commun avec la question : vérifiez leur pertinence.")

    return {
        "question": question,
        "evidence": items,
        "graph_relations": graph_relations,
        "evidence_count": len(items),
        "retrieved_count": len(retrieved),
        "related_count": len(items) - len(retrieved),
        "sufficient_evidence": sufficient,
        "warnings": warnings,
    }
