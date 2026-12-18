"""Graphe de connaissances Neo4j — API publique pour le reste de l'application.

    from graph import retrieve_related, get_references, get_article, check_neo4j_connection

(services/graph_adapter.py détecte automatiquement retrieve_related / get_references ici.)
"""
from graph.graph_retriever import get_article, get_document, get_references, get_subgraph, retrieve_related
from graph.neo4j_client import Neo4jUnavailable, check_neo4j_connection

__all__ = ["get_article", "get_document", "get_references", "get_subgraph", "retrieve_related",
           "check_neo4j_connection", "Neo4jUnavailable"]
