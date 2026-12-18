"""Embeddings optionnels pour la recherche hybride.

Backends (EMBEDDING_BACKEND) :
  - api   : endpoint /embeddings compatible OpenAI (EMBEDDING_MODEL requis)
  - local : sentence-transformers (pip install -r requirements-embeddings.txt)
  - none  : désactivé
  - auto  : api si configurée, sinon local si installé, sinon désactivé

Les vecteurs du corpus sont mis en cache sur disque (data/cache/), indexés par
le hash du contenu : un article modifié est automatiquement ré-encodé.
"""
from __future__ import annotations

import hashlib
import importlib.util
import json
import logging
import re
import threading

import numpy as np

from config import settings

log = logging.getLogger(__name__)


class Embedder:
    name = "none"

    def encode(self, texts: list[str]) -> np.ndarray:  # pragma: no cover - interface
        raise NotImplementedError


class ApiEmbedder(Embedder):
    def __init__(self):
        from openai import OpenAI

        self.client = OpenAI(api_key=settings.EMBEDDING_API_KEY, base_url=settings.EMBEDDING_BASE_URL,
                             timeout=settings.LLM_TIMEOUT)
        self.name = f"api:{settings.EMBEDDING_MODEL}"

    def encode(self, texts: list[str]) -> np.ndarray:
        out = []
        for i in range(0, len(texts), 64):
            resp = self.client.embeddings.create(model=settings.EMBEDDING_MODEL, input=texts[i:i + 64])
            out.extend(d.embedding for d in resp.data)
        return _normalize(np.asarray(out, dtype=np.float32))


class LocalEmbedder(Embedder):
    def __init__(self):
        from sentence_transformers import SentenceTransformer

        self.model = SentenceTransformer(settings.LOCAL_EMBEDDING_MODEL)
        self.name = f"local:{settings.LOCAL_EMBEDDING_MODEL}"

    def encode(self, texts: list[str]) -> np.ndarray:
        return _normalize(np.asarray(self.model.encode(texts, batch_size=32, show_progress_bar=False),
                                     dtype=np.float32))


def _normalize(m: np.ndarray) -> np.ndarray:
    n = np.linalg.norm(m, axis=1, keepdims=True)
    return m / np.where(n == 0, 1, n)


_lock = threading.Lock()
_embedder: Embedder | None = None
_embedder_error: str | None = None
_resolved = False


def get_embedder() -> tuple[Embedder | None, str]:
    """Retourne (embedder ou None, message d'état). Ne lève jamais d'exception."""
    global _embedder, _embedder_error, _resolved
    with _lock:
        if _resolved:
            return _embedder, (_embedder.name if _embedder else _embedder_error or "désactivé")
        _resolved = True
        backend = settings.EMBEDDING_BACKEND
        if backend == "auto":
            if settings.EMBEDDING_MODEL and settings.EMBEDDING_API_KEY:
                backend = "api"
            elif importlib.util.find_spec("sentence_transformers"):
                backend = "local"
            else:
                backend = "none"
        try:
            if backend == "api":
                _embedder = ApiEmbedder()
            elif backend == "local":
                _embedder = LocalEmbedder()
            else:
                _embedder_error = "embeddings désactivés (aucun backend configuré)"
        except Exception as exc:
            _embedder_error = f"embeddings indisponibles ({backend} : {exc.__class__.__name__})"
            log.warning(_embedder_error)
        return _embedder, (_embedder.name if _embedder else _embedder_error)


def reset_embedder() -> None:
    global _embedder, _embedder_error, _resolved
    with _lock:
        _embedder, _embedder_error, _resolved = None, None, False


# --------------------------------------------------------------------------- #
# Cache des vecteurs du corpus
# --------------------------------------------------------------------------- #
_mem_cache: dict[str, dict[str, list[float]]] = {}


def _article_text(a: dict) -> str:
    return f"Article {a.get('article_number', '')}. {a.get('content', '')}"


def _key(a: dict) -> str:
    return hashlib.sha1(f"{a.get('article_id')}|{_article_text(a)}".encode()).hexdigest()


def _cache_path(name: str):
    safe = re.sub(r"[^A-Za-z0-9_.-]+", "_", name)
    return settings.CACHE_DIR / f"embeddings_{safe}.json"


def corpus_matrix(embedder: Embedder, articles: list[dict]) -> np.ndarray:
    cache = _mem_cache.get(embedder.name)
    if cache is None:
        path = _cache_path(embedder.name)
        try:
            cache = json.loads(path.read_text("utf-8")) if path.exists() else {}
        except (OSError, json.JSONDecodeError):
            cache = {}
        _mem_cache[embedder.name] = cache

    keys = [_key(a) for a in articles]
    missing = [(k, a) for k, a in zip(keys, articles) if k not in cache]
    if missing:
        vecs = embedder.encode([_article_text(a) for _, a in missing])
        for (k, _), v in zip(missing, vecs):
            cache[k] = [round(float(x), 6) for x in v]
        try:
            settings.CACHE_DIR.mkdir(parents=True, exist_ok=True)
            _cache_path(embedder.name).write_text(json.dumps(cache), "utf-8")
        except OSError as exc:
            log.warning("Cache d'embeddings non écrit : %s", exc)
    return np.asarray([cache[k] for k in keys], dtype=np.float32)
