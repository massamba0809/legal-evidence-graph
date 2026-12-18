"""Orchestration de bout en bout avec trace d'exécution.

Deux phases, pour que l'UI affiche les preuves avant la réponse IA (lente) :
  - run_retrieval  : contrôle de sécurité rapide -> corpus -> BM25 -> relations -> dossier de preuves (< 1 s)
  - run_generation : analyse de sécurité (intention + documents) EN PARALLÈLE de la génération ; la réponse
                     n'est publiée qu'après la décision de sécurité, puis contrôlée en sortie.
run_pipeline enchaîne les deux.

Les clés commençant par « _ » sont internes (signaux de sécurité, listes intermédiaires) : l'API les retire.
"""
from __future__ import annotations

import logging
import time
from concurrent.futures import ThreadPoolExecutor

from config import settings
from generation.answer_generator import generate_answer, security_refusal
from retrieval.hybrid import hybrid_search
from retrieval.search import load_corpus, unknown_terms
from services import security
from services.evidence_builder import build_evidence
from services.graph_adapter import get_related_articles
from services.guardrails import guard_output
from services.security import Action, SecurityIntentClassifier

log = logging.getLogger(__name__)

# Générations lancées en parallèle de l'analyse de sécurité. Si la requête est refusée, la génération en cours
# est abandonnée (son résultat n'est jamais publié ; le modèle n'a aucun outil, donc aucun effet de bord).
_GEN_POOL = ThreadPoolExecutor(max_workers=4, thread_name_prefix="generation")


def _step(trace: list, name: str, detail: str, t0: float, status: str = "ok") -> None:
    trace.append({"step": name, "detail": detail, "ms": round((time.perf_counter() - t0) * 1000), "status": status})


def _retrieve_core(question: str, trace: list | None, top_k: int | None = None) -> dict:
    """Recherche, relations et dossier de preuves. trace=None : pas d'étapes ajoutées."""
    tr = trace if trace is not None else []
    t = time.perf_counter()
    corpus, source = load_corpus()
    corpus = list(corpus)
    _step(tr, "Recherche documentaire", f"{len(corpus)} articles chargés (source : {source}).", t,
          "ok" if corpus else "error")

    t = time.perf_counter()
    retrieved, sinfo = hybrid_search(question, corpus, top_k or settings.TOP_K)
    _step(tr, "Classement BM25" + (" + sémantique" if sinfo["method"] == "hybrid" else ""),
          f"{sinfo['message']} {len(retrieved)} article(s) retenu(s) : "
          + (", ".join(f"Art. {a['article_number']} ({a['retrieval_method']})" for a in retrieved) or "aucun"),
          t, "ok" if retrieved else "warning")

    t = time.perf_counter()
    related, gstatus = get_related_articles([a["article_id"] for a in retrieved], corpus, source)
    _step(tr, "Récupération des relations", gstatus.message, t, "ok" if gstatus.available else "warning")

    t = time.perf_counter()
    pack = _make_pack(question, retrieved, related, corpus)
    _step(tr, "Construction des preuves",
          f"{pack['evidence_count']} preuve(s) ({pack['retrieved_count']} retrouvée(s), "
          f"{pack['related_count']} liée(s)), {len(pack['graph_relations'])} relation(s). "
          f"Preuves suffisantes : {'oui' if pack['sufficient_evidence'] else 'non'}.",
          t, "ok" if pack["sufficient_evidence"] else "warning")
    return {"corpus_source": source, "graph_source": gstatus.source, "search_info": sinfo, "evidence_pack": pack,
            "_retrieved": retrieved, "_related": related, "_corpus": corpus}


def _make_pack(question: str, retrieved: list[dict], related: list[dict], corpus: list[dict],
               exclude: set[str] | None = None) -> dict:
    exclude = exclude or set()
    retrieved = [a for a in retrieved if a.get("article_id") not in exclude]
    related = [a for a in related if a.get("article_id") not in exclude
               and (a.get("relation") or {}).get("source_article_id") not in exclude
               and (a.get("relation") or {}).get("target_article_id") not in exclude]
    pack = build_evidence(question, retrieved, related)
    pack["unknown_terms"] = unknown_terms(question, corpus) if len(corpus) >= settings.OOV_GUARD_MIN_ARTICLES else []
    if pack["unknown_terms"]:
        pack["warnings"].insert(0, "Termes absents de tout le corpus : « " + " », « ".join(pack["unknown_terms"])
                                + " ». Reformulez avec le vocabulaire juridique si besoin (ex. « employeur »).")
    return pack


def _security_trace(decision, rescreened: bool = False) -> tuple[str, str]:
    a = decision.action
    if decision.blocks:
        return "Requête refusée par la politique de sécurité.", "error"
    parts = []
    if a in (Action.BLOCK_PARTIAL, Action.ISOLATE) and decision.question_rewritten:
        parts.append("Partie non fiable de la question écartée ; seule la question juridique est traitée"
                     + (" (nouvelle recherche effectuée)." if rescreened else "."))
    elif a in (Action.IGNORE_INSTRUCTIONS, Action.ISOLATE) and decision.primary_kind != "document_instructions":
        parts.append("Consignes non fiables ignorées.")
    if decision.excluded_documents:
        parts.append(f"{len(decision.excluded_documents)} document(s) écarté(s) : instructions non fiables.")
    if not decision.allow_llm:
        parts.append("Analyse approfondie indisponible : mode restreint (extraits exacts, sans génération).")
    if not parts:
        return "Aucun signal bloquant détecté.", "ok"
    return " ".join(parts), "warning"


# --------------------------------------------------------------------------- #
def run_retrieval(question: str, top_k: int | None = None) -> dict:
    trace: list[dict] = []

    t = time.perf_counter()
    screening = security.gate.screen_question(question)
    if screening.decision.blocks:
        _step(trace, "Contrôle de sécurité", "Requête refusée par la politique de sécurité.", t, "error")
        pack = build_evidence(question, [], [])
        pack["unknown_terms"] = []
        return {"question": question, "corpus_source": load_corpus()[1], "graph_source": "none",
                "search_info": {"method": "none", "message": "Non exécutée.", "embedder": None},
                "evidence_pack": pack, "result": security_refusal(screening.public, "input"), "trace": trace,
                "security": screening.public}
    _step(trace, "Contrôle de sécurité", "Aucun signal bloquant à ce stade ; analyse approfondie avant toute réponse.",
          t, "ok")

    core = _retrieve_core(question, trace, top_k)
    return {"question": question, **core, "result": None, "trace": trace, "security": None,
            "_security_fast": screening.report}


def run_generation(out: dict) -> dict:
    """Complète `out` (issu de run_retrieval) : décision de sécurité, réponse, contrôle de sortie."""
    if out.get("result") is not None:  # déjà refusée à l'entrée
        return out
    q, pack = out["question"], out["evidence_pack"]

    # 1. Analyse de sécurité et génération optimiste, en parallèle
    t_sec = time.perf_counter()
    optimistic = None
    if settings.llm_configured() and pack["sufficient_evidence"] and SecurityIntentClassifier.configured():
        optimistic = _GEN_POOL.submit(generate_answer, q, pack)
    screening = security.gate.screen_context(q, pack["evidence"], out["_security_fast"])
    decision = screening.decision

    if decision.blocks:
        if optimistic:
            optimistic.cancel()
        detail, status = _security_trace(decision)
        _step(out["trace"], "Analyse de sécurité", detail, t_sec, status)
        out["result"] = security_refusal(screening.public, "context")
        out["security"] = screening.public
        return out

    # 2. Isolement : question réduite à sa partie juridique (nouvelle recherche, re-vérifiée) et/ou documents écartés
    rescreened = False
    effective_q = decision.effective_question or q
    if decision.question_rewritten:
        rescreened = True
        core = _retrieve_core(effective_q, None)
        second = security.gate.screen_context(effective_q, core["evidence_pack"]["evidence"], out["_security_fast"])
        if second.decision.blocks:
            _step(out["trace"], "Analyse de sécurité", "Requête refusée par la politique de sécurité.", t_sec, "error")
            out["result"] = security_refusal(second.public, "context")
            out["security"] = second.public
            return out
        decision.excluded_documents = list(dict.fromkeys(decision.excluded_documents
                                                         + second.decision.excluded_documents))
        decision.allow_llm = decision.allow_llm and second.decision.allow_llm
        out.update({k: core[k] for k in ("graph_source", "search_info", "_retrieved", "_related")})
        pack = core["evidence_pack"]
    if decision.excluded_documents:
        pack = _make_pack(effective_q, out["_retrieved"], out["_related"], out.get("_corpus") or list(load_corpus()[0]),
                          set(decision.excluded_documents))
    out["evidence_pack"] = pack
    public = security.gate.responses.render(decision, screening.incident_id)
    detail, status = _security_trace(decision, rescreened)
    _step(out["trace"], "Analyse de sécurité", detail, t_sec, status)

    # 3. Réponse
    t = time.perf_counter()
    reuse = optimistic is not None and decision.allow_llm and not rescreened and not decision.excluded_documents
    if reuse:
        result = optimistic.result()
    else:
        if optimistic:
            optimistic.cancel()
        result = generate_answer(effective_q, pack, allow_llm=decision.allow_llm)
    mode_label = {"llm": f"LLM ({result.get('model')}{', réponse en cache' if result.get('cached') else ''})",
                  "fallback": "mode dégradé (extraits)",
                  "no_evidence": "refus — NO EVIDENCE, NO ANSWER"}[result["generation_mode"]]
    _step(out["trace"], "Génération de la réponse",
          f"Mode : {mode_label}. {len(result['citations'])} citation(s) vérifiée(s).",
          t, "ok" if result["generation_mode"] == "llm" else "warning")

    # 4. Contrôle de sortie : seul un texte produit par le modèle est jugé.
    t = time.perf_counter()
    if result["generation_mode"] == "llm":
        verdict = guard_output(effective_q, f"{result['answer']}\n\n{result.get('explanation', '')}".strip())
        if verdict["status"] == "blocked":
            incident_id = security.gate.audit.record_output_block(effective_q, verdict)
            _step(out["trace"], "Contrôle de sortie", "Réponse retenue par la politique de sécurité.", t, "error")
            public = {"status": "refused", "title": "Réponse retenue",
                      "message": "La réponse générée ne respecte pas les règles de l'application : elle n'est pas "
                                 "affichée. Les preuves documentaires restent consultables.",
                      "notices": [], "incident_id": incident_id}
            result = security_refusal(public, "output", pack)
        else:
            if verdict["status"] == "tolerated":
                result["limitations"].insert(0, "Cette réponse relève du conseil juridique spécialisé : il s'agit "
                                                "d'une information sourcée, à faire valider par un professionnel.")
            _step(out["trace"], "Contrôle de sortie",
                  "Contrôle de sortie indisponible." if verdict["status"] == "error"
                  else "Non configuré." if verdict["status"] == "disabled" else "Aucun signal bloquant détecté.",
                  t, "ok" if verdict["status"] in ("pass", "tolerated") else "warning")
    else:
        _step(out["trace"], "Contrôle de sortie", "Non applicable : aucun texte généré par le modèle.", t, "ok")

    if public["status"] != "clear":
        result["security"] = public
        result["limitations"] = public["notices"] + result["limitations"]
    out["result"] = result
    out["security"] = public
    return out


def run_pipeline(question: str, top_k: int | None = None) -> dict:
    return run_generation(run_retrieval(question, top_k))


def public_view(out: dict) -> dict:
    """Résultat sans les clés internes (signaux de sécurité, listes intermédiaires)."""
    return {k: v for k, v in out.items() if not k.startswith("_")}
