"""Configuration centralisée — tout passe par des variables d'environnement.

Aucune clé API ne doit être écrite dans le code. Copier `.env.example` en `.env`.
"""
from __future__ import annotations

import os
from pathlib import Path

try:  # python-dotenv est optionnel
    from dotenv import load_dotenv

    load_dotenv()
except ImportError:  # pragma: no cover
    pass

ROOT_DIR = Path(__file__).resolve().parent.parent
PROCESSED_DIR = Path(os.getenv("PROCESSED_DIR", ROOT_DIR / "data" / "processed"))
DEMO_DIR = ROOT_DIR / "data" / "demo"

# auto : data/processed si non vide, sinon corpus de démonstration
# processed : uniquement data/processed
# demo : uniquement le corpus de démonstration
DATA_MODE = os.getenv("DATA_MODE", "auto").lower()

# LLM (API compatible OpenAI)
LLM_API_KEY = os.getenv("LLM_API_KEY", "")
LLM_BASE_URL = os.getenv("LLM_BASE_URL", "") or None
LLM_MODEL = os.getenv("LLM_MODEL", "")
LLM_TIMEOUT = float(os.getenv("LLM_TIMEOUT", "45"))
LLM_TEMPERATURE = float(os.getenv("LLM_TEMPERATURE", "0.1"))

# Module Python du coéquipier exposant retrieve_related / get_references.
# Vide = détection automatique parmi GRAPH_MODULE_CANDIDATES.
GRAPH_MODULE = os.getenv("GRAPH_MODULE", "")
GRAPH_MODULE_CANDIDATES = [
    "graph.queries",
    "graph.neo4j_queries",
    "graph.retrieval",
    "graph.graph_queries",
    "graph",
]

# Recherche
TOP_K = int(os.getenv("TOP_K", "5"))
BM25_MIN_SCORE = float(os.getenv("BM25_MIN_SCORE", "0.5"))
# Un résultat doit atteindre au moins cette fraction du meilleur score.
BM25_RELATIVE_CUTOFF = float(os.getenv("BM25_RELATIVE_CUTOFF", "0.25"))
# Nombre minimal d'articles retrouvés directement pour considérer les preuves suffisantes.
MIN_EVIDENCE = int(os.getenv("MIN_EVIDENCE", "1"))
EXCERPT_CHARS = int(os.getenv("EXCERPT_CHARS", "600"))


def llm_configured() -> bool:
    return bool(LLM_API_KEY and LLM_MODEL)


# --------------------------------------------------------------------------- #
# Ingestion & graphe Neo4j (modules ingestion/ et graph/)
# --------------------------------------------------------------------------- #
DOCUMENTS_DIR = Path(os.getenv("DOCUMENTS_DIR", ROOT_DIR / "data" / "documents"))
SOURCES_FILE = Path(os.getenv("SOURCES_FILE", DOCUMENTS_DIR / "sources.json"))

NEO4J_URI = os.getenv("NEO4J_URI", "bolt://localhost:7687")
NEO4J_USER = os.getenv("NEO4J_USER", "neo4j")
NEO4J_PASSWORD = os.getenv("NEO4J_PASSWORD", "")
NEO4J_DATABASE = os.getenv("NEO4J_DATABASE", "neo4j")
NEO4J_TIMEOUT = float(os.getenv("NEO4J_TIMEOUT", "5"))

# Si Neo4j est injoignable, graph.retrieve_related lit les relations déjà extraites
# dans data/processed/ (mêmes relations déterministes, marquées backend="json_fallback").
GRAPH_FALLBACK_JSON = os.getenv("GRAPH_FALLBACK_JSON", "true").lower() in ("1", "true", "yes")
