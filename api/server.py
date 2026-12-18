"""API HTTP pour le frontend React. Réutilise le pipeline Python sans le dupliquer.

Lancer :  uvicorn api.server:app --port 8000
Si web/dist existe (npm run build), l'interface React est servie sur la même adresse.
"""
from __future__ import annotations

from pathlib import Path

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, PlainTextResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field

from config import settings
from retrieval.embeddings import get_embedder
from retrieval.search import load_corpus, search_articles
from services.export import build_markdown, export_filename
from services.graph_adapter import RELATION_TYPES
from services.security import SecurityIntentClassifier
from services.pipeline import public_view, run_generation, run_retrieval

app = FastAPI(title="Legal Evidence Graph API", version="1.0")
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://127.0.0.1:5173"],
    allow_methods=["*"],
    allow_headers=["*"],
)


class QuestionIn(BaseModel):
    question: str = Field(min_length=3, max_length=1000)


@app.get("/api/status")
def status() -> dict:
    corpus, source = load_corpus()
    embedder, emb_status = get_embedder()
    covered = [q for q in settings.DEMO_QUESTIONS if search_articles(q, list(corpus), settings.TOP_K)]
    return {
        "corpus_source": source,
        "article_count": len(corpus),
        "llm_configured": settings.llm_configured(),
        "llm_model": settings.LLM_MODEL or None,
        "search_mode": f"Hybride BM25 + {embedder.name.split('/')[-1]}" if embedder else "BM25",
        "examples": covered[:5],
        "relation_types": list(RELATION_TYPES),
        # Aucun détail des mécanismes de protection n'est exposé : seulement l'état global.
        "protection": "active" if SecurityIntentClassifier.configured() else "restricted",
    }


@app.post("/api/retrieve")
def retrieve(body: QuestionIn) -> dict:
    """Phase rapide : recherche, relations, dossier de preuves (< 1 s)."""
    return public_view(run_retrieval(body.question.strip()))


@app.post("/api/answer")
def answer(body: QuestionIn) -> dict:
    """Phase lente : refait la recherche (déterministe, < 1 s) puis génère la réponse.

    Le frontend appelle /retrieve puis /answer : les preuves s'affichent avant la réponse IA.
    """
    return public_view(run_generation(run_retrieval(body.question.strip())))


@app.post("/api/export", response_class=PlainTextResponse)
def export(out: dict) -> PlainTextResponse:
    """Dossier de preuves Markdown à partir du résultat complet renvoyé par /answer."""
    if not out.get("result") or not out.get("evidence_pack"):
        raise HTTPException(400, "Résultat complet (/api/answer) attendu.")
    return PlainTextResponse(
        build_markdown(out),
        media_type="text/markdown; charset=utf-8",
        headers={"Content-Disposition": f'attachment; filename="{export_filename(out["question"])}"'},
    )


# --------------------------------------------------------------------------- #
# Interface React compilée (web/dist), si présente
# --------------------------------------------------------------------------- #
DIST = Path(__file__).resolve().parent.parent / "web" / "dist"
if DIST.exists():
    app.mount("/assets", StaticFiles(directory=DIST / "assets"), name="assets")

    @app.get("/{path:path}", include_in_schema=False)
    def spa(path: str) -> FileResponse:
        target = DIST / path
        if path and target.is_file() and DIST in target.resolve().parents:
            return FileResponse(target)
        # La page d'accueil est toujours revérifiée : jamais d'ancienne interface servie depuis le cache.
        return FileResponse(DIST / "index.html", headers={"Cache-Control": "no-cache"})
