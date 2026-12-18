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
LLM_TIMEOUT = float(os.getenv("LLM_TIMEOUT", "180"))  # Muse Glimmer (raisonnement) : 35-95 s/réponse
# Cache disque des réponses LLM (clé = modèle + prompt + question + preuves exactes)
LLM_CACHE = os.getenv("LLM_CACHE", "1") == "1"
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

# Recherche hybride (optionnelle) — auto | api | local | none
EMBEDDING_BACKEND = os.getenv("EMBEDDING_BACKEND", "auto").lower()
EMBEDDING_API_KEY = os.getenv("EMBEDDING_API_KEY", "") or LLM_API_KEY
EMBEDDING_BASE_URL = os.getenv("EMBEDDING_BASE_URL", "") or LLM_BASE_URL
EMBEDDING_MODEL = os.getenv("EMBEDDING_MODEL", "")  # modèle d'embeddings de l'API
LOCAL_EMBEDDING_MODEL = os.getenv(
    "LOCAL_EMBEDDING_MODEL", "sentence-transformers/paraphrase-multilingual-MiniLM-L12-v2"
)
SEMANTIC_MIN_SIM = float(os.getenv("SEMANTIC_MIN_SIM", "0.35"))
# Seuil plus strict pour un article trouvé SANS aucun terme commun avec la question.
SEMANTIC_ONLY_MIN_SIM = float(os.getenv("SEMANTIC_ONLY_MIN_SIM", "0.55"))
RRF_K = int(os.getenv("RRF_K", "60"))
CACHE_DIR = Path(os.getenv("CACHE_DIR", ROOT_DIR / "data" / "cache"))


def llm_configured() -> bool:
    return bool(LLM_API_KEY and LLM_MODEL)


# Questions de démonstration (affichées dans l'UI si le corpus les couvre, préchauffées par scripts/warmup.py)
DEMO_QUESTIONS = [
    "Quelles sont les obligations d'un employeur ?",
    "Quelles sont les conditions de licenciement ?",
    "Dans quels cas un préavis peut-il ne pas être exigé ?",
    "Quels articles encadrent les congés ?",
]
