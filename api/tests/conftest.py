"""Configuration commune des tests de l'API web-ui.

tests/test_smoke.py bascule `config.settings` en mode démonstration dès son import : si les deux suites sont
lancées ensemble (python -m pytest depuis la racine), cet état global est partagé. La fixture ci-dessous
rétablit, pour chaque test de l'API, un moteur déterministe et hors ligne : corpus réel détecté
automatiquement, module graph/ détecté automatiquement, ni LLM, ni embeddings, ni garde-fous distants.
"""
import sys
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parents[2]
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))


@pytest.fixture(autouse=True)
def offline_engine(monkeypatch, tmp_path):
    from config import settings
    from retrieval import search

    # load_corpus() est mis en cache pour tout le processus (lru_cache) : on le vide avant le test, et après
    # pour que les suites suivantes rechargent leur propre corpus (démonstration pour tests/).
    search.load_corpus.cache_clear()
    for name, value in {
        "DATA_MODE": "auto",
        "GRAPH_MODULE": "",
        "LLM_API_KEY": "",
        "LLM_CACHE": False,
        "EMBEDDING_BACKEND": "none",
        "LLAMA_GUARD_URL": "",
        "PROMPT_GUARD_URL": "",
        "PROMPT_GUARD_API": "vllm",
        "SECURITY_AUDIT_FILE": tmp_path / "audit.jsonl",  # jamais le vrai journal de sécurité
    }.items():
        monkeypatch.setattr(settings, name, value)
    yield
    search.load_corpus.cache_clear()
