"""Ingestion de tous les PDF de data/documents/ (provenance : data/documents/sources.json).

    python -m scripts.ingest_documents                 # extraction + import Neo4j
    python -m scripts.ingest_documents --no-neo4j      # JSON seulement (data/processed/)
    python -m scripts.ingest_documents --file code-travail-senegal.pdf
    python -m scripts.ingest_documents --stats         # état du graphe
"""
from __future__ import annotations

import argparse
import hashlib
import json
import logging
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from config import settings  # noqa: E402
from graph.neo4j_client import check_neo4j_connection  # noqa: E402
from ingestion.document_loader import ingest_document, link_documents, load_sources  # noqa: E402


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--file", help="N'ingérer que ce fichier (nom dans data/documents/)")
    parser.add_argument("--no-neo4j", action="store_true", help="Ne pas importer dans Neo4j")
    parser.add_argument("--stats", action="store_true", help="Afficher l'état du graphe et quitter")
    args = parser.parse_args()
    logging.basicConfig(level=logging.WARNING, format="%(levelname)s %(name)s: %(message)s")

    neo4j_ok = False if args.no_neo4j else check_neo4j_connection()
    if not args.no_neo4j:
        print(f"Neo4j {settings.NEO4J_URI} : {'OK' if neo4j_ok else 'INACCESSIBLE (JSON seulement)'}")

    if args.stats:
        if not neo4j_ok:
            return 1
        from graph.graph_builder import graph_stats
        print(json.dumps(graph_stats(), ensure_ascii=False, indent=2))
        return 0

    sources = load_sources()
    root = Path(settings.DOCUMENTS_DIR)
    pdfs = sorted(root.rglob("*.pdf"))
    if args.file:
        pdfs = [p for p in pdfs if p.name == args.file or p.relative_to(root).as_posix() == args.file]
    if not pdfs:
        print(f"Aucun PDF dans {settings.DOCUMENTS_DIR}")
        return 1

    # Les codes d'abord : les autres textes peuvent ensuite les citer (références inter-documents).
    def order(p: Path):
        m = sources.get(p.relative_to(root).as_posix()) or sources.get(p.name) or {}
        return (m.get("document_type") != "code", p.relative_to(root).as_posix())
    pdfs.sort(key=order)

    failures = 0
    seen_hashes: dict[str, str] = {}
    summary = []
    for pdf in pdfs:
        rel = pdf.relative_to(root).as_posix()
        digest = hashlib.sha256(pdf.read_bytes()).hexdigest()
        if digest in seen_hashes:
            print(f"\n== {rel} : DOUBLON de {seen_hashes[digest]}, ignoré")
            continue
        seen_hashes[digest] = rel
        meta = sources.get(rel) or sources.get(pdf.name)
        if meta is None:
            print(f"[!] {rel} absent de sources.json : provenance inconnue, statut to_verify")
            meta = {}
        meta = {k: v for k, v in meta.items() if not k.startswith("_")}
        meta["file_name"] = rel
        meta["file_sha256"] = digest
        report = ingest_document(str(pdf), meta, to_neo4j=neo4j_ok)
        summary.append((rel, report["status"], report.get("extraction", {}).get("articles", 0),
                        report.get("references", {}).get("relations_total", 0)))
        ext, refs = report.get("extraction", {}), report.get("references", {})
        print(f"\n== {rel} -> {report['document_id']} : {report['status'].upper()}")
        if report["status"] == "error":
            failures += 1
            print(f"   erreur : {report.get('error')}")
            continue
        print(f"   pages {ext['pages']} | articles {ext['articles']} | numéros manquants {ext['missing_numbers'] or 'aucun'}"
              f" | articles avec avertissement {ext['articles_with_warnings']}")
        print(f"   relations {refs.get('relations_total', 0)} : "
              + ", ".join(f"{k}={v}" for k, v in sorted(refs.items()) if ":" in k))
        print(f"   citations externes ignorées {refs.get('external_citations_skipped', 0)}"
              f" | citations sans cible dans le corpus {refs.get('unresolved_citations', 0)}")
        print(f"   JSON : {report['output_file']}")
        if "neo4j" in report:
            print(f"   Neo4j : {report['neo4j']}")
    links = link_documents(to_neo4j=neo4j_ok)
    print(f"\nRelations entre documents : {links['relations']}")
    for doc_id, info in links["repealed"].items():
        print(f"   [!] {doc_id} : {info['status']} par {info['by']} ({info['article']})")
    print("\nRésumé :")
    for rel, status, n_art, n_rel in summary:
        print(f"  {status.upper():8} {n_art:4} articles {n_rel:4} relations  {rel}")
    return 1 if summary and failures == len(summary) else 0


if __name__ == "__main__":
    sys.exit(main())
