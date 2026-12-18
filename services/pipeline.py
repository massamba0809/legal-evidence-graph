"""Orchestration de bout en bout avec trace d'exécution."""
from __future__ import annotations

import time

from config import settings
from generation.answer_generator import generate_answer
from retrieval.hybrid import hybrid_search
from retrieval.search import load_corpus
from services.evidence_builder import build_evidence
from services.graph_adapter import get_related_articles


def run_pipeline(question: str, top_k: int | None = None) -> dict:
    trace = []

    def step(name: str, detail: str, t0: float, status: str = "ok"):
        trace.append({"step": name, "detail": detail, "ms": round((time.perf_counter() - t0) * 1000), "status": status})

    t = time.perf_counter()
    corpus, source = load_corpus()
    corpus = list(corpus)
    step("Recherche documentaire", f"{len(corpus)} articles chargés (source : {source}).", t,
         "ok" if corpus else "error")

    t = time.perf_counter()
    retrieved, sinfo = hybrid_search(question, corpus, top_k or settings.TOP_K)
    step("Classement BM25" + (" + sémantique" if sinfo["method"] == "hybrid" else ""),
         f"{sinfo['message']} {len(retrieved)} article(s) retenu(s) : "
         + (", ".join(f"Art. {a['article_number']} ({a['retrieval_method']})" for a in retrieved) or "aucun"),
         t, "ok" if retrieved else "warning")

    t = time.perf_counter()
    related, gstatus = get_related_articles([a["article_id"] for a in retrieved], corpus, source)
    step("Récupération des relations", gstatus.message, t, "ok" if gstatus.available else "warning")

    t = time.perf_counter()
    pack = build_evidence(question, retrieved, related)
    step("Construction des preuves",
         f"{pack['evidence_count']} preuve(s) ({pack['retrieved_count']} retrouvée(s), "
         f"{pack['related_count']} liée(s)), {len(pack['graph_relations'])} relation(s). "
         f"Preuves suffisantes : {'oui' if pack['sufficient_evidence'] else 'non'}.",
         t, "ok" if pack["sufficient_evidence"] else "warning")

    t = time.perf_counter()
    result = generate_answer(question, pack)
    mode_label = {"llm": f"LLM ({result.get('model')}{', réponse en cache' if result.get('cached') else ''})", "fallback": "mode dégradé (extraits)",
                  "no_evidence": "refus — NO EVIDENCE, NO ANSWER"}[result["generation_mode"]]
    step("Génération de la réponse", f"Mode : {mode_label}. {len(result['citations'])} citation(s) vérifiée(s).",
         t, "ok" if result["generation_mode"] == "llm" else "warning")

    return {"question": question, "corpus_source": source, "graph_source": gstatus.source, "search_info": sinfo,
            "evidence_pack": pack, "result": result, "trace": trace}
