"""Préchauffe le cache des réponses avant la démo et vérifie chaque question.

    python scripts/warmup.py                      # questions de démo (config/settings.py)
    python scripts/warmup.py "Question 1" "Q2"    # questions précises
    python scripts/warmup.py -f questions.txt     # une question par ligne
    python scripts/warmup.py --workers 4          # appels LLM en parallèle

À relancer après tout changement de corpus, de relations ou de prompt : le cache est indexé
sur les preuves exactes, une réponse obsolète n'est donc jamais resservie.
Code de sortie 1 si une question n'est pas prête pour la démo.
"""
from __future__ import annotations

import argparse
import sys
import time
from concurrent.futures import ThreadPoolExecutor, as_completed
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from config import settings  # noqa: E402
from services.pipeline import run_pipeline  # noqa: E402


def check_llm() -> str | None:
    """Retourne None si l'API répond, sinon un message d'erreur."""
    if not settings.llm_configured():
        return "LLM non configuré (LLM_API_KEY / LLM_MODEL dans .env)"
    try:
        from openai import OpenAI

        models = OpenAI(api_key=settings.LLM_API_KEY, base_url=settings.LLM_BASE_URL, timeout=20).models.list()
        ids = [m.id for m in models.data]
        if settings.LLM_MODEL not in ids:
            return f"modèle « {settings.LLM_MODEL} » absent de l'API (disponibles : {', '.join(ids)})"
    except Exception as exc:
        return f"API injoignable : {exc.__class__.__name__}: {str(exc)[:120]}"
    return None


def verdict(out: dict) -> tuple[str, str]:
    r, pack = out["result"], out["evidence_pack"]
    mode = r["generation_mode"]
    if mode == "blocked":
        return "BLOQUÉ", "garde-fou : " + r["answer"].replace("**", "")[:160]
    if mode == "no_evidence":
        return "REFUS", "aucune preuve dans le corpus : NE PAS montrer comme cas couvert"
    if mode == "fallback":
        return "DÉGRADÉ", "LLM indisponible : extraits seulement"
    if r.get("model_says_insufficient"):
        return "À REVOIR", ("le modèle juge les preuves insuffisantes — article pertinent non retrouvé ? "
                            f"Réponse : « {r['answer'][:140]}… »")
    if r.get("rejected_citations"):
        return "À REVOIR", f"{len(r['rejected_citations'])} citation(s) rejetée(s)"
    nums = ", ".join(sorted({str(c["article_number"]) for c in r["citations"]}))
    rels = len(pack["graph_relations"])
    return "PRÊT", f"cite {nums} · {rels} relation(s) dans le graphe"


def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("questions", nargs="*")
    ap.add_argument("-f", "--file", type=Path)
    ap.add_argument("--workers", type=int, default=2)
    args = ap.parse_args()

    questions = list(args.questions)
    if args.file:
        questions += [ln.strip() for ln in args.file.read_text("utf-8").splitlines() if ln.strip()]
    questions = questions or settings.DEMO_QUESTIONS

    from retrieval.search import load_corpus

    corpus, source = load_corpus()
    print(f"Corpus : {source} ({len(corpus)} articles)" + ("  ⚠️ DÉMONSTRATION" if source == "demo" else ""))
    err = check_llm()
    print(f"LLM    : {'OK — ' + settings.LLM_MODEL if not err else '⚠️ ' + err}")
    print(f"Cache  : {'activé' if settings.LLM_CACHE else 'DÉSACTIVÉ (LLM_CACHE=0) — rien ne sera mémorisé'}")
    print(f"\n{len(questions)} question(s), {args.workers} en parallèle…\n")

    t0 = time.time()
    results: dict[str, tuple[dict | None, float, str | None]] = {}
    with ThreadPoolExecutor(max_workers=max(1, args.workers)) as pool:
        futures = {pool.submit(run_pipeline, q): (q, time.time()) for q in questions}
        for fut in as_completed(futures):
            q, start = futures[fut]
            try:
                out, exc = fut.result(), None
            except Exception as e:  # ne pas interrompre les autres questions
                out, exc = None, f"{e.__class__.__name__}: {e}"
            results[q] = (out, time.time() - start, exc)
            label = "ERREUR" if exc else verdict(out)[0]
            print(f"  [{len(results)}/{len(questions)}] {label:<8} {time.time() - start:5.1f}s  {q}", flush=True)

    icons = {"PRÊT": "✅", "À REVOIR": "⚠️ ", "DÉGRADÉ": "⚠️ ", "REFUS": "⛔", "BLOQUÉ": "🛡️", "ERREUR": "❌"}
    print("\n" + "=" * 78)
    ready = 0
    for q in questions:  # ordre d'origine
        out, dt, exc = results[q]
        label, detail = ("ERREUR", exc) if exc else verdict(out)
        cached = " (cache)" if out and out["result"].get("cached") else ""
        ready += label == "PRÊT"
        print(f"{icons[label]} {label:<8} {q}\n             {detail}{cached}")
    print("=" * 78)
    print(f"{ready}/{len(questions)} prête(s) pour la démo — {time.time() - t0:.0f}s au total.")
    if source == "demo":
        print("Rappel : corpus de DÉMONSTRATION. Relancer ce script une fois data/processed/ rempli.")
    return 0 if ready == len(questions) else 1


if __name__ == "__main__":
    sys.exit(main())
