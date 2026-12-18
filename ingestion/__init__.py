"""Ingestion des PDF juridiques : extraction -> articles -> références -> JSON -> Neo4j.

    from ingestion import ingest_document
"""
from ingestion.document_loader import ingest_document, load_sources

__all__ = ["ingest_document", "load_sources"]
