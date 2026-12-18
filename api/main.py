"""API FastAPI de l'interface web-ui de Legal Evidence Graph.

Couche mince au-dessus du moteur existant (services/, retrieval/, graph/, generation/) : elle l'importe
sans le modifier. L'API historique (api/server.py) et l'application Streamlit (app.py) restent inchangées.

    uvicorn api.main:app --reload        # depuis la racine du dépôt -> http://127.0.0.1:8000
    cd web-ui && npm run dev             # -> http://localhost:5173 (les appels /api sont relayés vers :8000)

Si web-ui/dist existe (npm run build), l'interface compilée est aussi servie par cette API, à la racine.
Configuration : .env lu par config/settings.py ; origines CORS autorisées : WEB_UI_ORIGINS (liste séparée
par des virgules, par défaut le serveur de développement Vite).
"""
from __future__ import annotations

import inspect
import json
import os
import re
import time
from pathlib import Path

from fastapi import FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
from fastapi.middleware.gzip import GZipMiddleware
from fastapi.responses import FileResponse, StreamingResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field

from api.streaming import stream_pipeline
from config import settings
from graph import Neo4jUnavailable, check_neo4j_connection, get_article, get_document, get_subgraph
from retrieval.search import load_corpus
from services.pipeline import public_view, run_pipeline
from services.security import SecurityIntentClassifier

ROOT = Path(__file__).resolve().parent.parent
WEB_DIST = ROOT / "web-ui" / "dist"
ID_PATTERN = re.compile(r"^[A-Za-z0-9][A-Za-z0-9_.\-]{0,159}$")
MAX_SUBGRAPH_SEEDS = 40
MAX_SUBGRAPH_NODES = 120
NEO4J_CHECK_TTL = 30.0  # s : la vérification Neo4j peut prendre plusieurs secondes quand la base est arrêtée

app = FastAPI(
    title="Legal Evidence Graph — API de l'interface web",
    version="1.0.0",
    docs_url="/api/docs",
    openapi_url="/api/openapi.json",
)

_origins = [o.strip() for o in os.getenv("WEB_UI_ORIGINS", "http://localhost:5173,http://127.0.0.1:5173").split(",")
            if o.strip()]
app.add_middleware(
    CORSMiddleware,
    allow_origins=_origins,
    allow_methods=["GET", "POST"],
    allow_headers=["Content-Type", "Range"],
    expose_headers=["Accept-Ranges", "Content-Range", "Content-Length"],
)

# Compression des réponses (interface compilée, JSON) pour les réseaux mobiles. Activée seulement si Starlette
# sait exclure des types : le flux SSE (text/event-stream) ne doit jamais être retenu, et le PDF reste servi
# tel quel pour les requêtes Range.
try:
    from starlette.middleware.gzip import DEFAULT_EXCLUDED_CONTENT_TYPES as _GZIP_EXCLUDED
except ImportError:  # Starlette ancien : pas de compression
    _GZIP_EXCLUDED = None
if _GZIP_EXCLUDED is not None and "exclude_content_types" in inspect.signature(GZipMiddleware.__init__).parameters:
    app.add_middleware(GZipMiddleware, minimum_size=1024,
                       exclude_content_types=(*_GZIP_EXCLUDED, "text/event-stream", "application/pdf"))


class Question(BaseModel):
    question: str = Field(min_length=3, max_length=1000, description="Question en langage courant")


def _valid_id(value: str, kind: str) -> str:
    if not ID_PATTERN.match(value or ""):
        raise HTTPException(400, f"Identifiant de {kind} invalide.")
    return value


# --------------------------------------------------------------------------- #
# État du service
# --------------------------------------------------------------------------- #
_neo4j_state: dict = {"checked_at": 0.0, "available": None}


def _neo4j_available() -> bool:
    now = time.monotonic()
    if _neo4j_state["available"] is None or now - _neo4j_state["checked_at"] > NEO4J_CHECK_TTL:
        _neo4j_state.update(checked_at=now, available=check_neo4j_connection())
    return bool(_neo4j_state["available"])


@app.get("/api/health")
def health() -> dict:
    """État du corpus, de Neo4j (ou du secours JSON), du LLM et de la protection (sans détail des mécanismes)."""
    corpus, source = load_corpus()
    documents = {a.get("document_id") for a in corpus if a.get("document_id")}
    return {
        "status": "ok",
        "corpus": {"source": source, "article_count": len(corpus), "document_count": len(documents)},
        "neo4j": {"available": _neo4j_available(), "fallback_json": settings.GRAPH_FALLBACK_JSON},
        "llm": {"configured": settings.llm_configured(), "model": settings.LLM_MODEL or None},
        "protection": "active" if SecurityIntentClassifier.configured() else "restricted",
    }


# --------------------------------------------------------------------------- #
# Questions
# --------------------------------------------------------------------------- #
@app.post("/api/ask")
def ask(body: Question) -> dict:
    """Résultat de services.pipeline.run_pipeline, sans les données internes de sécurité."""
    return public_view(run_pipeline(body.question.strip()))


@app.post("/api/ask/stream")
def ask_stream(body: Question) -> StreamingResponse:
    """Même traitement, étape par étape, en Server-Sent Events (voir api/streaming.py)."""
    return StreamingResponse(
        stream_pipeline(body.question.strip()),
        media_type="text/event-stream",
        headers={"Cache-Control": "no-cache", "X-Accel-Buffering": "no"},
    )


# --------------------------------------------------------------------------- #
# Graphe : articles, documents, sous-graphe
# --------------------------------------------------------------------------- #
@app.get("/api/articles/{article_id}")
def article(article_id: str) -> dict:
    try:
        found = get_article(_valid_id(article_id, "article"))
    except Neo4jUnavailable as exc:
        raise HTTPException(503, "Graphe indisponible (Neo4j arrêté et secours JSON désactivé).") from exc
    if not found:
        raise HTTPException(404, "Article introuvable dans le corpus.")
    return found


@app.get("/api/documents/{document_id}")
def document(document_id: str) -> dict:
    """Métadonnées du document et relations entre documents (ex. REPEALS : texte possiblement abrogé)."""
    try:
        found = get_document(_valid_id(document_id, "document"))
    except Neo4jUnavailable as exc:
        raise HTTPException(503, "Graphe indisponible (Neo4j arrêté et secours JSON désactivé).") from exc
    if not found:
        raise HTTPException(404, "Document introuvable dans le corpus.")
    return {**found, "pdf_available": _pdf_path(document_id) is not None}


@app.get("/api/subgraph")
def subgraph(ids: str = Query(min_length=1, max_length=8000, description="article_id séparés par des virgules")) -> dict:
    """graph.get_subgraph, nœuds complétés par le document et le statut de chaque article."""
    seeds = [s for s in dict.fromkeys(x.strip() for x in ids.split(",")) if s]
    if not seeds or len(seeds) > MAX_SUBGRAPH_SEEDS:
        raise HTTPException(400, f"Entre 1 et {MAX_SUBGRAPH_SEEDS} identifiants d'articles attendus.")
    for s in seeds:
        _valid_id(s, "article")
    try:
        data = get_subgraph(seeds)
        nodes = []
        for node in data["nodes"][:MAX_SUBGRAPH_NODES]:
            art = get_article(node["id"]) or {}
            nodes.append({**node, **{k: art.get(k) for k in ("article_number", "article_title", "document_id",
                                                             "document_title", "status", "pdf_page",
                                                             "source_quality")}})
    except Neo4jUnavailable as exc:
        raise HTTPException(503, "Graphe indisponible (Neo4j arrêté et secours JSON désactivé).") from exc
    kept = {n["id"] for n in nodes}
    edges = [e for e in data["edges"] if e["source"] in kept and e["target"] in kept]
    return {"nodes": nodes, "edges": edges}


# --------------------------------------------------------------------------- #
# PDF source
# --------------------------------------------------------------------------- #
_pdf_names: dict[str, tuple[float, str | None]] = {}


def _pdf_path(document_id: str) -> Path | None:
    """Chemin du PDF source (champ document.file_name de data/processed/<id>.json), confiné à data/documents/."""
    if not ID_PATTERN.match(document_id or "") or document_id.startswith("_"):
        return None
    meta_file = Path(settings.PROCESSED_DIR) / f"{document_id}.json"
    if not meta_file.is_file():
        return None
    mtime = meta_file.stat().st_mtime
    cached = _pdf_names.get(document_id)
    if cached is None or cached[0] != mtime:
        try:
            doc = json.loads(meta_file.read_text("utf-8")).get("document") or {}
            name = doc.get("file_name") if isinstance(doc, dict) else None
        except (OSError, json.JSONDecodeError, AttributeError):
            name = None
        _pdf_names[document_id] = cached = (mtime, name)
    if not cached[1]:
        return None
    base = Path(settings.DOCUMENTS_DIR).resolve()
    path = (base / cached[1]).resolve()
    if base not in path.parents or path.suffix.lower() != ".pdf" or not path.is_file():
        return None
    return path


@app.get("/api/documents/{document_id}/pdf")
def document_pdf(document_id: str) -> FileResponse:
    """PDF source, servi avec prise en charge des requêtes Range (chargement page par page)."""
    path = _pdf_path(_valid_id(document_id, "document"))
    if path is None:
        raise HTTPException(404, "PDF source introuvable pour ce document.")
    return FileResponse(path, media_type="application/pdf", filename=path.name, content_disposition_type="inline",
                        headers={"Cache-Control": "public, max-age=86400"})


# --------------------------------------------------------------------------- #
# Interface compilée (web-ui/dist), si présente
# --------------------------------------------------------------------------- #
if (WEB_DIST / "index.html").is_file():
    if (WEB_DIST / "assets").is_dir():
        app.mount("/assets", StaticFiles(directory=WEB_DIST / "assets"), name="web-ui-assets")

    @app.get("/{path:path}", include_in_schema=False)
    def web_ui(path: str) -> FileResponse:
        if path.startswith("api/"):
            raise HTTPException(404, "Route d'API inconnue.")
        dist = WEB_DIST.resolve()
        target = (dist / path).resolve()
        if path and dist in target.parents and target.is_file():
            return FileResponse(target)
        # La page d'accueil est toujours revérifiée : jamais d'ancienne interface servie depuis le cache.
        return FileResponse(dist / "index.html", headers={"Cache-Control": "no-cache"})
