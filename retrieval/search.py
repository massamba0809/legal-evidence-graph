"""Recherche lexicale BM25 sur les articles juridiques (français).

Contrat d'article (ne pas modifier) :
    document_id, article_id, article_number, content, pdf_page,
    source_url, document_title, document_type, status
"""
from __future__ import annotations

import json
import logging
import re
import unicodedata
from functools import lru_cache
from pathlib import Path

from rank_bm25 import BM25Okapi

from config import settings

log = logging.getLogger(__name__)

REQUIRED_FIELDS = (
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

# Mots vides français (forme sans accents, après normalisation)
STOPWORDS = set(
    """
    a au aux avec ce ces cet cette dans de des du elle en et eux il ils je la le les leur leurs
    lui ma mais me meme mes moi mon ne nos notre nous on ou par pas pour qu que qui sa se ses son
    sur ta te tes toi ton tu un une vos votre vous c d j l m n s t y est sont etre ete avoir ont
    a as ai avait sera seront peut peuvent doit doivent quel quelle quels quelles quoi comment
    dont lorsque lors si sans sous entre tout tous toute toutes autre autres cas fait faire
    ainsi aussi plus moins tres bien selon cela ceci celui celle ceux celles leur quand
    article articles alinea code loi present presente dispositions disposition
    """.split()
)

_SUFFIXES = (
    "issements", "issement", "ements", "ement", "ations", "ation", "itions", "ition",
    "euses", "euse", "eurs", "eur", "ives", "ive", "ifs", "if", "ees", "ee", "es", "er",
    "e", "s", "x",
)


def normalize(text: str) -> str:
    """Minuscules, suppression des accents et de la ponctuation."""
    text = unicodedata.normalize("NFKD", text or "")
    text = "".join(c for c in text if not unicodedata.combining(c))
    text = text.lower().replace("’", "'")
    return re.sub(r"[^a-z0-9]+", " ", text).strip()


def _stem(token: str) -> str:
    for suf in _SUFFIXES:
        if token.endswith(suf) and len(token) - len(suf) >= 4:
            return token[: -len(suf)]
    return token


def tokenize(text: str) -> list[str]:
    return [
        _stem(t)
        for t in normalize(text).split()
        if t not in STOPWORDS and (len(t) > 2 or t.isdigit())
    ]


# --------------------------------------------------------------------------- #
# Chargement du corpus
# --------------------------------------------------------------------------- #
def _read_file(path: Path) -> list[dict]:
    if path.suffix == ".jsonl":
        return [json.loads(line) for line in path.read_text("utf-8").splitlines() if line.strip()]
    data = json.loads(path.read_text("utf-8"))
    if isinstance(data, dict):
        data = data.get("articles", [])
    return data if isinstance(data, list) else []


def load_articles_from_dir(directory: Path) -> list[dict]:
    """Charge tous les articles .json / .jsonl d'un dossier (sans les modifier)."""
    articles: dict[str, dict] = {}
    if not directory.exists():
        return []
    for path in sorted(directory.rglob("*")):
        if path.suffix not in (".json", ".jsonl") or "relation" in path.name:
            continue
        try:
            records = _read_file(path)
        except (json.JSONDecodeError, OSError) as exc:
            log.warning("Fichier ignoré %s : %s", path, exc)
            continue
        for rec in records:
            if not isinstance(rec, dict) or not rec.get("article_id") or not rec.get("content"):
                continue
            missing = [f for f in REQUIRED_FIELDS if f not in rec]
            if missing:
                log.warning("Article %s : champs manquants %s", rec.get("article_id"), missing)
            articles.setdefault(rec["article_id"], rec)
    return list(articles.values())


@lru_cache(maxsize=1)
def load_corpus() -> tuple[tuple[dict, ...], str]:
    """Retourne (articles, source) avec source ∈ {"processed", "demo", "empty"}."""
    if settings.DATA_MODE in ("auto", "processed"):
        arts = load_articles_from_dir(settings.PROCESSED_DIR)
        if arts or settings.DATA_MODE == "processed":
            return tuple(arts), "processed" if arts else "empty"
    arts = load_articles_from_dir(settings.DEMO_DIR)
    return tuple(arts), "demo" if arts else "empty"


def load_articles() -> list[dict]:
    return list(load_corpus()[0])


# --------------------------------------------------------------------------- #
# BM25
# --------------------------------------------------------------------------- #
_INDEX_CACHE: dict[int, tuple[BM25Okapi, list[list[str]]]] = {}


def _index(articles: list[dict]) -> tuple[BM25Okapi, list[list[str]]]:
    key = hash(tuple(a.get("article_id") for a in articles))
    if key not in _INDEX_CACHE:
        docs = [
            tokenize(f"{a.get('content', '')} {a.get('article_title', '')}") or ["_vide_"]
            for a in articles
        ]
        _INDEX_CACHE.clear()
        _INDEX_CACHE[key] = (BM25Okapi(docs), docs)
    return _INDEX_CACHE[key]


def search_articles(question: str, articles: list[dict], top_k: int = 5) -> list[dict]:
    """Classe les articles par BM25 et retourne les plus pertinents.

    Chaque résultat est une copie de l'article original enrichie de :
      - bm25_score : score lexical brut (PAS une probabilité de vérité juridique)
      - matched_terms : termes de la question présents dans l'article
    Les articles sans aucun terme commun ou sous le seuil sont écartés.
    """
    q_tokens = tokenize(question)
    if not q_tokens or not articles:
        return []

    # Requête par numéro d'article explicite (« article 12 », « art. L.56 »)
    explicit = {
        m.upper() for m in re.findall(r"\bart(?:icle)?\.?\s*([a-z]?\.?\s?\d+)", question.lower())
    }

    bm25, docs = _index(articles)
    scores = bm25.get_scores(q_tokens)
    q_set = set(q_tokens)

    scored = []
    for art, doc, score in zip(articles, docs, scores):
        matched = sorted(q_set.intersection(doc))
        num = str(art.get("article_number", "")).upper().replace(" ", "")
        if explicit and num in {e.replace(" ", "") for e in explicit}:
            score += 10.0
            matched.append(f"article {num}")
        if not matched:
            continue
        scored.append((float(score), matched, art))

    if not scored:
        return []
    scored.sort(key=lambda x: x[0], reverse=True)
    best = scored[0][0]
    cutoff = max(settings.BM25_MIN_SCORE, best * settings.BM25_RELATIVE_CUTOFF)

    results = []
    for score, matched, art in scored[:top_k]:
        if score < cutoff:
            break
        results.append({**art, "bm25_score": round(score, 3), "matched_terms": matched})
    return results
