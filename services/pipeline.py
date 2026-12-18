"""Orchestration de bout en bout avec trace d'exécution.

Deux phases, pour que l'UI affiche les preuves avant la réponse IA (lente) :
  - run_retrieval  : corpus -> BM25/hybride -> relations -> dossier de preuves (< 1 s)
  - run_generation : réponse (LLM, fallback ou refus) à partir du seul dossier de preuves
run_pipeline enchaîne les deux.
"""
from __future__ import annotations

import time

from config import settings
from generation.answer_generator import blocked_result, generate_answer
from retrieval.hybrid import hybrid_search
from retrieval.search import load_corpus, unknown_terms
from services.evidence_builder import build_evidence
from services.graph_adapter import get_related_articles
from services.guardrails import guard_input, guard_output, is_blocked, summarize


def _step(trace: list, name: str, detail: str, t0: float, status: str = "ok") -> None:
    trace.append({"step": name, "detail": detail, "ms": round((time.perf_counter() - t0) * 1000), "status": status})


def _guard_status(verdicts: list[dict]) -> str:
    if is_blocked(verdicts):
        return "error"
    return "ok" if all(v["status"] == "pass" for v in verdicts) else "warning"


def run_retrieval(question: str, top_k: int | None = None) -> dict:
    trace: list[dict] = []

    t = time.perf_counter()
    verdicts = guard_input(question)
    _step(trace, "Garde-fous d'entrée", summarize(verdicts), t, _guard_status(verdicts))
    if is_blocked(verdicts):
        pack = build_evidence(question, [], [])
        pack["unknown_terms"] = []
        return {"question": question, "corpus_source": load_corpus()[1], "graph_source": "none",
                "search_info": {"method": "none", "message": "Non exécutée (requête bloquée).", "embedder": None},
                "evidence_pack": pack, "result": blocked_result(verdicts, "input"), "trace": trace,
                "guardrails": {"input": verdicts, "output": None}}

    t = time.perf_counter()
    corpus, source = load_corpus()
    corpus = list(corpus)
    _step(trace, "Recherche documentaire", f"{len(corpus)} articles chargés (source : {source}).", t,
          "ok" if corpus else "error")

    t = time.perf_counter()
    retrieved, sinfo = hybrid_search(question, corpus, top_k or settings.TOP_K)
    _step(trace, "Classement BM25" + (" + sémantique" if sinfo["method"] == "hybrid" else ""),
          f"{sinfo['message']} {len(retrieved)} article(s) retenu(s) : "
          + (", ".join(f"Art. {a['article_number']} ({a['retrieval_method']})" for a in retrieved) or "aucun"),
          t, "ok" if retrieved else "warning")

    t = time.perf_counter()
    related, gstatus = get_related_articles([a["article_id"] for a in retrieved], corpus, source)
    _step(trace, "Récupération des relations", gstatus.message, t, "ok" if gstatus.available else "warning")

    t = time.perf_counter()
    pack = build_evidence(question, retrieved, related)
    pack["unknown_terms"] = unknown_terms(question, corpus) if len(corpus) >= settings.OOV_GUARD_MIN_ARTICLES else []
    for v in verdicts:
        if v["status"] == "error":
            pack["warnings"].insert(0, f"{v['detector']} {v['detail']} : la question a été traitée sans ce contrôle "
                                       "(GUARD_FAIL_MODE=open).")
    if pack["unknown_terms"]:
        pack["warnings"].insert(0, "Termes absents de tout le corpus : « " + " », « ".join(pack["unknown_terms"])
                                + " ». Reformulez avec le vocabulaire juridique si besoin (ex. « employeur »).")
    _step(trace, "Construction des preuves",
          f"{pack['evidence_count']} preuve(s) ({pack['retrieved_count']} retrouvée(s), "
          f"{pack['related_count']} liée(s)), {len(pack['graph_relations'])} relation(s). "
          f"Preuves suffisantes : {'oui' if pack['sufficient_evidence'] else 'non'}.",
          t, "ok" if pack["sufficient_evidence"] else "warning")

    return {"question": question, "corpus_source": source, "graph_source": gstatus.source, "search_info": sinfo,
            "evidence_pack": pack, "result": None, "trace": trace,
            "guardrails": {"input": verdicts, "output": None}}


def run_generation(out: dict) -> dict:
    """Complète `out` (issu de run_retrieval) avec la réponse et les étapes de trace correspondantes."""
    if out.get("result") is not None:  # requête déjà bloquée à l'entrée
        return out
    t = time.perf_counter()
    result = generate_answer(out["question"], out["evidence_pack"])
    mode_label = {"llm": f"LLM ({result.get('model')}{', réponse en cache' if result.get('cached') else ''})",
                  "fallback": "mode dégradé (extraits)",
                  "no_evidence": "refus — NO EVIDENCE, NO ANSWER",
                  "blocked": "bloquée"}[result["generation_mode"]]
    _step(out["trace"], "Génération de la réponse",
          f"Mode : {mode_label}. {len(result['citations'])} citation(s) vérifiée(s).",
          t, "ok" if result["generation_mode"] == "llm" else "warning")

    # Garde-fou de sortie : seul un texte produit par le modèle est jugé.
    t = time.perf_counter()
    if result["generation_mode"] == "llm":
        verdict = guard_output(out["question"], f"{result['answer']}\n\n{result.get('explanation', '')}".strip())
        out.setdefault("guardrails", {})["output"] = verdict
        _step(out["trace"], "Garde-fou de sortie", f"{verdict['detector']} : {verdict['detail']}", t,
              _guard_status([verdict]))
        if verdict["status"] == "blocked":
            result = blocked_result([verdict], "output", out["evidence_pack"])
        elif verdict["status"] == "tolerated":
            result["limitations"].insert(0, f"Llama Guard 4 : {verdict['detail']}.")
    else:
        _step(out["trace"], "Garde-fou de sortie", "Non applicable : aucun texte généré par le modèle.", t, "ok")
    out["result"] = result
    return out


def run_pipeline(question: str, top_k: int | None = None) -> dict:
    return run_generation(run_retrieval(question, top_k))
