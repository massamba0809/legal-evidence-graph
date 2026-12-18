"""Orchestration en flux (Server-Sent Events) pour l'interface web-ui.

Reprend pas à pas `services.pipeline.run_pipeline` en appelant les MÊMES fonctions publiques du moteur,
dans le même ordre, sans les modifier : guard_input, load_corpus, hybrid_search, get_related_articles,
build_evidence, unknown_terms, generate_answer, guard_output, blocked_result.

Événements émis (format SSE : `event: <nom>` puis `data: <json>`) :
  step_start {step}                          step ∈ guard_input | search | graph | evidence | generation | guard_output
  step_end   {step, status, ms, detail, …}   données utiles à l'interface (articles retrouvés, relations…)
  evidence   {question, corpus_source, graph_source, search_info, evidence_pack}
             → les preuves sont disponibles avant la réponse (génération LLM lente)
  result     même structure que run_pipeline(question)
  error      {step, message}
Des commentaires `: keep-alive` sont envoyés pendant une génération longue.

Le test api/tests/test_api.py vérifie que `result` est identique à run_pipeline(question), durées exclues.
"""
from __future__ import annotations

import json
import logging
import time
from concurrent.futures import ThreadPoolExecutor
from concurrent.futures import TimeoutError as FuturesTimeout
from typing import Iterator

from config import settings
from generation.answer_generator import blocked_result, generate_answer
from retrieval.hybrid import hybrid_search
from retrieval.search import load_corpus, unknown_terms
from services.evidence_builder import build_evidence
from services.graph_adapter import get_related_articles
from services.guardrails import guard_input, guard_output, is_blocked, summarize

log = logging.getLogger(__name__)

KEEPALIVE_SECONDS = 10.0


def sse(event: str, data: dict) -> str:
    """Un événement SSE. Le JSON tient sur une ligne (les retours à la ligne des chaînes sont échappés)."""
    return f"event: {event}\ndata: {json.dumps(data, ensure_ascii=False, default=str)}\n\n"


# Mêmes formats de trace que services/pipeline.py (le test d'équivalence détecte toute divergence).
def _step(trace: list, name: str, detail: str, t0: float, status: str = "ok") -> dict:
    entry = {"step": name, "detail": detail, "ms": round((time.perf_counter() - t0) * 1000), "status": status}
    trace.append(entry)
    return entry


def _guard_status(verdicts: list[dict]) -> str:
    if is_blocked(verdicts):
        return "error"
    return "ok" if all(v["status"] == "pass" for v in verdicts) else "warning"


def _brief(article: dict) -> dict:
    return {k: article.get(k) for k in ("article_id", "article_number", "document_id", "document_title", "status")}


def stream_pipeline(question: str, top_k: int | None = None) -> Iterator[str]:
    """Générateur d'événements SSE. Ne lève pas d'exception : une erreur devient un événement `error`."""
    state = {"step": "guard_input"}  # étape en cours, propre à cette requête
    try:
        yield from _run(question, top_k, state)
    except Exception as exc:  # noqa: BLE001 — l'interface doit toujours recevoir un message
        log.exception("Erreur pendant le traitement en flux")
        yield sse("error", {"step": state["step"], "message": f"{exc.__class__.__name__} : {str(exc)[:300]}"})


def _run(question: str, top_k: int | None, state: dict) -> Iterator[str]:
    trace: list[dict] = []

    # 1. Garde-fous d'entrée (avant toute recherche)
    state["step"] = "guard_input"
    yield sse("step_start", {"step": "guard_input"})
    t = time.perf_counter()
    verdicts = guard_input(question)
    entry = _step(trace, "Garde-fous d'entrée", summarize(verdicts), t, _guard_status(verdicts))
    yield sse("step_end", {"step": "guard_input", **_public(entry), "verdicts": verdicts,
                           "blocked": is_blocked(verdicts)})
    if is_blocked(verdicts):
        pack = build_evidence(question, [], [])
        pack["unknown_terms"] = []
        out = {"question": question, "corpus_source": load_corpus()[1], "graph_source": "none",
               "search_info": {"method": "none", "message": "Non exécutée (requête bloquée).", "embedder": None},
               "evidence_pack": pack, "result": blocked_result(verdicts, "input"), "trace": trace,
               "guardrails": {"input": verdicts, "output": None}}
        yield sse("result", out)
        return

    # 2. Recherche : chargement du corpus puis classement BM25 (ou hybride)
    state["step"] = "search"
    yield sse("step_start", {"step": "search"})
    t = time.perf_counter()
    corpus, source = load_corpus()
    corpus = list(corpus)
    load_entry = _step(trace, "Recherche documentaire", f"{len(corpus)} articles chargés (source : {source}).", t,
                       "ok" if corpus else "error")
    t = time.perf_counter()
    retrieved, sinfo = hybrid_search(question, corpus, top_k or settings.TOP_K)
    entry = _step(trace, "Classement BM25" + (" + sémantique" if sinfo["method"] == "hybrid" else ""),
                  f"{sinfo['message']} {len(retrieved)} article(s) retenu(s) : "
                  + (", ".join(f"Art. {a['article_number']} ({a['retrieval_method']})" for a in retrieved) or "aucun"),
                  t, "ok" if retrieved else "warning")
    yield sse("step_end", {"step": "search", **_public(entry), "ms": load_entry["ms"] + entry["ms"],
                           "corpus_source": source, "article_count": len(corpus),
                           "retrieved": [_brief(a) for a in retrieved]})

    # 3. Graphe : relations à un saut autour des articles retrouvés
    state["step"] = "graph"
    yield sse("step_start", {"step": "graph"})
    t = time.perf_counter()
    related, gstatus = get_related_articles([a["article_id"] for a in retrieved], corpus, source)
    entry = _step(trace, "Récupération des relations", gstatus.message, t, "ok" if gstatus.available else "warning")
    yield sse("step_end", {"step": "graph", **_public(entry), "graph_source": gstatus.source,
                           "related": [_brief(a) for a in related]})

    # 4. Dossier de preuves
    state["step"] = "evidence"
    yield sse("step_start", {"step": "evidence"})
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
    entry = _step(trace, "Construction des preuves",
                  f"{pack['evidence_count']} preuve(s) ({pack['retrieved_count']} retrouvée(s), "
                  f"{pack['related_count']} liée(s)), {len(pack['graph_relations'])} relation(s). "
                  f"Preuves suffisantes : {'oui' if pack['sufficient_evidence'] else 'non'}.",
                  t, "ok" if pack["sufficient_evidence"] else "warning")
    out = {"question": question, "corpus_source": source, "graph_source": gstatus.source, "search_info": sinfo,
           "evidence_pack": pack, "result": None, "trace": trace,
           "guardrails": {"input": verdicts, "output": None}}
    yield sse("step_end", {"step": "evidence", **_public(entry), "evidence_count": pack["evidence_count"],
                           "sufficient_evidence": pack["sufficient_evidence"]})
    yield sse("evidence", {k: out[k] for k in ("question", "corpus_source", "graph_source", "search_info",
                                               "evidence_pack")})

    # 5. Génération (LLM, extraits exacts ou refus), dans un fil séparé pour garder la connexion vivante
    state["step"] = "generation"
    yield sse("step_start", {"step": "generation"})
    t = time.perf_counter()
    with ThreadPoolExecutor(max_workers=1) as pool:
        future = pool.submit(generate_answer, out["question"], out["evidence_pack"])
        while True:
            try:
                result = future.result(timeout=KEEPALIVE_SECONDS)
                break
            except FuturesTimeout:
                yield ": keep-alive\n\n"
    mode_label = {"llm": f"LLM ({result.get('model')}{', réponse en cache' if result.get('cached') else ''})",
                  "fallback": "mode dégradé (extraits)",
                  "no_evidence": "refus — NO EVIDENCE, NO ANSWER",
                  "blocked": "bloquée"}[result["generation_mode"]]
    entry = _step(out["trace"], "Génération de la réponse",
                  f"Mode : {mode_label}. {len(result['citations'])} citation(s) vérifiée(s).",
                  t, "ok" if result["generation_mode"] == "llm" else "warning")
    yield sse("step_end", {"step": "generation", **_public(entry), "generation_mode": result["generation_mode"]})

    # 6. Garde-fou de sortie : seul un texte produit par le modèle est jugé
    state["step"] = "guard_output"
    yield sse("step_start", {"step": "guard_output"})
    t = time.perf_counter()
    if result["generation_mode"] == "llm":
        verdict = guard_output(out["question"], f"{result['answer']}\n\n{result.get('explanation', '')}".strip())
        out.setdefault("guardrails", {})["output"] = verdict
        entry = _step(out["trace"], "Garde-fou de sortie", f"{verdict['detector']} : {verdict['detail']}", t,
                      _guard_status([verdict]))
        if verdict["status"] == "blocked":
            result = blocked_result([verdict], "output", out["evidence_pack"])
        elif verdict["status"] == "tolerated":
            result["limitations"].insert(0, f"Llama Guard 4 : {verdict['detail']}.")
        yield sse("step_end", {"step": "guard_output", **_public(entry), "verdict": verdict})
    else:
        entry = _step(out["trace"], "Garde-fou de sortie", "Non applicable : aucun texte généré par le modèle.", t,
                      "ok")
        yield sse("step_end", {"step": "guard_output", **_public(entry), "verdict": None})
    out["result"] = result
    yield sse("result", out)


def _public(entry: dict) -> dict:
    """Champs d'une étape de trace repris dans `step_end` (le nom d'étape du moteur devient `label`)."""
    return {"label": entry["step"], "status": entry["status"], "ms": entry["ms"], "detail": entry["detail"]}
