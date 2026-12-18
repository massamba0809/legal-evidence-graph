"""Recherche lexicale BM25 sur les articles juridiques (français).

Contrat d'article (ne pas modifier) :
    document_id, article_id, article_number, content, pdf_page,
    source_url, document_title, document_type, status
"""
from __future__ import annotations

import json
import logging
import re
import threading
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
    combien pourquoi quoi puis dois faut est-ce existe
    encadre encadrent encadrer regit regissent regir prevoit prevoient prevoir concerne concernent traite traitent
    parle parlent disent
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
# Index par corpus : (bm25, documents tokenisés, vocabulaire). Protégé par un verrou : l'API sert plusieurs
# requêtes en parallèle (threads), un index ne doit jamais être lu pendant qu'il est remplacé.
_INDEX_CACHE: dict[int, tuple[BM25Okapi, list[list[str]], frozenset[str]]] = {}
_INDEX_LOCK = threading.Lock()
_INDEX_MAX = 4

# Statuts d'un texte qui n'est peut-être plus en vigueur (cf. ingestion : abrogation détectée).
REPEALED_STATUSES = ("possibly_repealed", "repealed")
# Préférence de classement pour le droit en vigueur : le score affiché reste le score BM25 brut.
REPEALED_RANK_FACTOR = 0.8


def _corpus_key(articles: list[dict]) -> int:
    return hash(tuple((a.get("article_id"), len(a.get("content") or "")) for a in articles))


def _build(articles: list[dict]) -> tuple[BM25Okapi, list[list[str]], frozenset[str]]:
    key = _corpus_key(articles)
    with _INDEX_LOCK:
        entry = _INDEX_CACHE.get(key)
        if entry is None:
            docs = [
                tokenize(f"{a.get('content', '')} {a.get('article_title', '')}") or ["_vide_"]
                for a in articles
            ]
            entry = (BM25Okapi(docs), docs, frozenset(t for d in docs for t in d))
            if len(_INDEX_CACHE) >= _INDEX_MAX:
                _INDEX_CACHE.pop(next(iter(_INDEX_CACHE)))
            _INDEX_CACHE[key] = entry
    return entry


def _index(articles: list[dict]) -> tuple[BM25Okapi, list[list[str]]]:
    bm25, docs, _ = _build(articles)
    return bm25, docs


def unknown_terms(question: str, articles: list[dict]) -> list[str]:
    """Termes de la question absents de TOUT le corpus (signe d'un sujet hors corpus ou d'un mot familier)."""
    if not articles:
        return []
    vocab = _build(articles)[2]
    return sorted({t for t in tokenize(question) if t not in vocab})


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

    def rank(item):  # le droit en vigueur passe devant un texte possiblement abrogé
        score, _, art = item
        return score * (REPEALED_RANK_FACTOR if art.get("status") in REPEALED_STATUSES else 1.0)

    scored.sort(key=rank, reverse=True)

    # Garde-fou hors corpus : un terme de la question n'existe nulle part dans le corpus ET le meilleur
    # article ne partage qu'un seul terme avec elle (« taux de TVA » -> seul « taux » correspond).
    unknown = unknown_terms(question, articles) if len(articles) >= settings.OOV_GUARD_MIN_ARTICLES else []
    if unknown and len({t for t in scored[0][1] if not t.startswith("article ")}) <= 1:
        return []

    best = scored[0][0]
    cutoff = max(settings.BM25_MIN_SCORE, best * settings.BM25_RELATIVE_CUTOFF)

    results = []
    for score, matched, art in scored[:top_k]:
        if score < cutoff:
            break
        results.append({**art, "bm25_score": round(score, 3), "matched_terms": matched})
    return results
