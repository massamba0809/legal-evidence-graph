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
# Garde-fou hors corpus (terme inconnu du corpus + un seul terme commun) : n'a de sens que sur un corpus
# assez grand pour qu'un mot absent soit significatif.
OOV_GUARD_MIN_ARTICLES = int(os.getenv("OOV_GUARD_MIN_ARTICLES", "100"))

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


# --------------------------------------------------------------------------- #
# Garde-fous (services/guardrails.py)
# --------------------------------------------------------------------------- #
# Llama Guard 4 : URL d'un endpoint chat compatible OpenAI (ex. https://<pod>/v1). Vide = désactivé.
LLAMA_GUARD_URL = os.getenv("LLAMA_GUARD_URL", "")
LLAMA_GUARD_MODEL = os.getenv("LLAMA_GUARD_MODEL", "meta-llama/Llama-Guard-4-12B")
# Prompt Guard 2 : URL du classifieur. Vide = désactivé (sauf PROMPT_GUARD_API=local).
PROMPT_GUARD_URL = os.getenv("PROMPT_GUARD_URL", "")
PROMPT_GUARD_MODEL = os.getenv("PROMPT_GUARD_MODEL", "meta-llama/Llama-Prompt-Guard-2-86M")
PROMPT_GUARD_API = os.getenv("PROMPT_GUARD_API", "vllm").lower()  # vllm | tei | local
PROMPT_GUARD_THRESHOLD = float(os.getenv("PROMPT_GUARD_THRESHOLD", "0.5"))
GUARD_API_KEY = os.getenv("GUARD_API_KEY", "") or LLM_API_KEY
GUARD_TIMEOUT = float(os.getenv("GUARD_TIMEOUT", "20"))
# Catégories Llama Guard tolérées. S6 = « conseil spécialisé » (juridique) : c'est l'objet même de l'outil,
# qui ne donne que de l'information sourcée avec avertissement. Les autres catégories bloquent.
GUARD_TOLERATED_CATEGORIES = [c.strip().upper() for c in os.getenv("GUARD_TOLERATED_CATEGORIES", "S6").split(",")
                              if c.strip()]


# Score Prompt Guard à partir duquel une question est « suspecte » (risque LOW) sans être bloquée.
PROMPT_GUARD_LOW_THRESHOLD = float(os.getenv("PROMPT_GUARD_LOW_THRESHOLD", "0.2"))

# Classifieur d'intention de sécurité (services/security) : "llm" (modèle LLM_* par défaut) ou "off".
# Sans lui, la génération LLM est désactivée par précaution (mode restreint : extraits exacts).
SECURITY_JUDGE = os.getenv("SECURITY_JUDGE", "llm").lower()
SECURITY_JUDGE_MODEL = os.getenv("SECURITY_JUDGE_MODEL", "") or LLM_MODEL
SECURITY_DOC_CHARS = int(os.getenv("SECURITY_DOC_CHARS", "1500"))  # texte de chaque document analysé
SECURITY_AUDIT_FILE = Path(os.getenv("SECURITY_AUDIT_FILE", ROOT_DIR / "data" / "security" / "audit.jsonl"))


def llama_guard_configured() -> bool:
    return bool(LLAMA_GUARD_URL)


def prompt_guard_configured() -> bool:
    return bool(PROMPT_GUARD_URL) or PROMPT_GUARD_API == "local"


# Questions de démonstration (affichées dans l'UI si le corpus les couvre, préchauffées par scripts/warmup.py)
DEMO_QUESTIONS = [
    # Vérifiées sur le corpus réel avec scripts/warmup.py (citations vérifiées, relations dans le graphe)
    "Quelle est la durée légale du travail ?",
    "Le travail des enfants est-il autorisé ?",
    "Quelle est la durée maximale de la période d'essai ?",
    "Combien de jours de congé maternité ?",
    "Dans quels cas un préavis peut-il ne pas être exigé ?",
    # Corpus de démonstration (affichée seulement si le corpus la couvre)
    "Quelles sont les conditions de licenciement ?",
]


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
