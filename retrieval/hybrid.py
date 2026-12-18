"""Recherche hybride : BM25 (obligatoire) + similarité sémantique (optionnelle), fusion RRF.

- Sans embeddings disponibles, le résultat est exactement celui de BM25.
- Un article trouvé UNIQUEMENT par similarité sémantique doit dépasser un seuil plus strict
  (SEMANTIC_ONLY_MIN_SIM) : la recherche sémantique ne doit pas faire « répondre » à une
  question hors corpus.
- Les scores restent des indicateurs de proximité, jamais de validité juridique.
"""
from __future__ import annotations

import logging

import numpy as np

from config import settings
from retrieval.embeddings import corpus_matrix, get_embedder
from retrieval.search import search_articles

log = logging.getLogger(__name__)


def hybrid_search(question: str, articles: list[dict], top_k: int = 5) -> tuple[list[dict], dict]:
    """Retourne (résultats, info) ; info = {"method", "embedder", "message"}."""
    pool = max(top_k * 2, 10)
    bm25 = search_articles(question, articles, pool)

    embedder, status = get_embedder()
    if embedder is None or not articles or not question.strip():
        for r in bm25:
            r["retrieval_method"] = "bm25"
        return bm25[:top_k], {"method": "bm25", "embedder": None, "message": f"BM25 seul — {status}."}

    try:
        matrix = corpus_matrix(embedder, articles)
        q = embedder.encode([question])[0]
        sims = matrix @ q
    except Exception as exc:
        log.warning("Recherche sémantique indisponible : %s", exc)
        for r in bm25:
            r["retrieval_method"] = "bm25"
        return bm25[:top_k], {"method": "bm25", "embedder": embedder.name,
                              "message": f"BM25 seul — erreur embeddings ({exc.__class__.__name__})."}

    order = np.argsort(-sims)[:pool]
    sem_rank = {articles[i]["article_id"]: (rank, float(sims[i])) for rank, i in enumerate(order)
                if sims[i] >= settings.SEMANTIC_MIN_SIM}
    bm25_rank = {r["article_id"]: rank for rank, r in enumerate(bm25)}
    by_id = {a["article_id"]: a for a in articles}
    bm25_by_id = {r["article_id"]: r for r in bm25}
    sim_by_id = {a["article_id"]: float(s) for a, s in zip(articles, sims)}

    fused = []
    for aid in set(bm25_rank) | set(sem_rank):
        in_bm25, in_sem = aid in bm25_rank, aid in sem_rank
        if not in_bm25 and sem_rank[aid][1] < settings.SEMANTIC_ONLY_MIN_SIM:
            continue  # sémantique seule et pas assez proche : écarté
        score = 0.0
        if in_bm25:
            score += 1 / (settings.RRF_K + bm25_rank[aid] + 1)
        if in_sem:
            score += 1 / (settings.RRF_K + sem_rank[aid][0] + 1)
        base = bm25_by_id.get(aid) or {**by_id[aid], "bm25_score": None, "matched_terms": []}
        fused.append({
            **base,
            "semantic_score": round(sim_by_id[aid], 3),
            "hybrid_score": round(score * 100, 3),
            "retrieval_method": "bm25+semantic" if in_bm25 and in_sem else ("bm25" if in_bm25 else "semantic"),
        })
    fused.sort(key=lambda r: r["hybrid_score"], reverse=True)
    n_sem_only = sum(r["retrieval_method"] == "semantic" for r in fused[:top_k])
    return fused[:top_k], {
        "method": "hybrid",
        "embedder": embedder.name,
        "message": f"Hybride BM25 + {embedder.name} (fusion RRF) — {n_sem_only} article(s) trouvé(s) "
                   "uniquement par similarité sémantique.",
    }
