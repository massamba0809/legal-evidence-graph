"""Connexion Neo4j (driver unique, paresseux). L'import du module ne nécessite pas Neo4j démarré."""
from __future__ import annotations

import logging
import threading
import time

from config import settings

log = logging.getLogger(__name__)

_driver = None
_lock = threading.Lock()
# Coupe-circuit : après un échec de connexion, Neo4j n'est plus sollicité pendant RETRY_AFTER s
# (évite d'attendre les délais de connexion à chaque appel quand la base est arrêtée).
RETRY_AFTER = 30.0
_down_until = 0.0


class Neo4jUnavailable(RuntimeError):
    """Neo4j injoignable, identifiants invalides ou driver absent."""


def get_driver():
    global _driver
    if _driver is not None:
        return _driver
    with _lock:
        if _driver is None:
            try:
                from neo4j import GraphDatabase
            except ImportError as exc:
                raise Neo4jUnavailable("Paquet 'neo4j' non installé (pip install neo4j)") from exc
            _driver = GraphDatabase.driver(
                settings.NEO4J_URI,
                auth=(settings.NEO4J_USER, settings.NEO4J_PASSWORD),
                connection_timeout=settings.NEO4J_TIMEOUT,
                max_transaction_retry_time=2.0,
            )
    return _driver


def close_driver() -> None:
    global _driver
    with _lock:
        if _driver is not None:
            _driver.close()
            _driver = None


def run_query(query: str, parameters: dict | None = None, write: bool = False) -> list[dict]:
    """Exécute une requête paramétrée et retourne les enregistrements sous forme de dicts.
    Lève Neo4jUnavailable si la base est injoignable."""
    global _down_until
    try:
        from neo4j.exceptions import AuthError, ServiceUnavailable, SessionExpired
    except ImportError as exc:
        raise Neo4jUnavailable("Paquet 'neo4j' non installé") from exc
    if time.monotonic() < _down_until:
        raise Neo4jUnavailable(f"Neo4j indisponible ({settings.NEO4J_URI}) : échec récent, nouvel essai plus tard")
    try:
        driver = get_driver()
        with driver.session(database=settings.NEO4J_DATABASE) as session:
            def work(tx):
                return [r.data() for r in tx.run(query, parameters or {})]
            return session.execute_write(work) if write else session.execute_read(work)
    except (ServiceUnavailable, SessionExpired, AuthError, OSError) as exc:
        _down_until = time.monotonic() + RETRY_AFTER
        raise Neo4jUnavailable(f"Neo4j indisponible ({settings.NEO4J_URI}) : {exc}") from exc


def check_neo4j_connection() -> bool:
    """Vérifie que Neo4j est accessible. Ne lève jamais d'exception."""
    global _down_until
    try:
        get_driver().verify_connectivity()
        _down_until = 0.0
        return True
    except Exception as exc:  # noqa: BLE001 — diagnostic uniquement
        _down_until = time.monotonic() + RETRY_AFTER
        log.warning("Neo4j inaccessible (%s) : %s", settings.NEO4J_URI, exc)
        return False
