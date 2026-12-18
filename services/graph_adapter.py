"""Interface d'intégration avec le module graph/ (Neo4j) du coéquipier.

On n'implémente PAS Neo4j ici : on importe ses fonctions
    retrieve_related(article_ids: list[str]) -> list[dict]
    get_references(article_id: str) -> list[dict]
et on normalise leurs sorties au format attendu par services.evidence_builder :

    {
      ...champs de l'article lié (contrat d'article)...,
      "relation": {
        "source_article_id": str,
        "target_article_id": str,
        "relation_type": "REFERENCES" | "EXCEPTS" | "COMPLEMENTS" | "AMENDS" | "REPEALS" | ...,
        "status": "verified" | "to_verify" | "demo",
        "origin": "neo4j" | "demo"
      }
    }

Si le module est absent ou si Neo4j est indisponible, l'application continue :
  - corpus de démonstration  -> relations de démonstration (data/demo/demo_relations.json)
  - corpus réel              -> aucune relation (jamais de relations fictives sur un vrai corpus)
"""
from __future__ import annotations

import importlib
import json
import logging
from typing import Callable

from config import settings

log = logging.getLogger(__name__)

RELATION_TYPES = ("REFERENCES", "EXCEPTS", "COMPLEMENTS", "AMENDS", "REPEALS")


class GraphStatus:
    def __init__(self, available: bool, source: str, message: str):
        self.available = available
        self.source = source  # "neo4j" | "demo" | "none"
        self.message = message


def _load_team_functions() -> tuple[Callable | None, Callable | None, str]:
    candidates = [settings.GRAPH_MODULE] if settings.GRAPH_MODULE else settings.GRAPH_MODULE_CANDIDATES
    errors = []
    for name in candidates:
        try:
            mod = importlib.import_module(name)
        except Exception as exc:  # ImportError, erreur de connexion à l'import, etc.
            errors.append(f"{name}: {exc.__class__.__name__}")
            continue
        rr = getattr(mod, "retrieve_related", None)
        gr = getattr(mod, "get_references", None)
        if rr or gr:
            return rr, gr, name
    return None, None, "; ".join(errors) or "aucun module"


# --------------------------------------------------------------------------- #
# Normalisation défensive des sorties Neo4j (format exact encore à figer)
# --------------------------------------------------------------------------- #
def _first(d: dict, *keys, default=None):
    for k in keys:
        if isinstance(d, dict) and d.get(k) not in (None, ""):
            return d[k]
    return default


def _normalize_item(item: dict, anchor_id: str | None, corpus_by_id: dict[str, dict], origin: str) -> dict | None:
    if not isinstance(item, dict):
        return None
    rel = item.get("relation") if isinstance(item.get("relation"), dict) else item
    art = item.get("article") if isinstance(item.get("article"), dict) else item

    rtype = str(_first(rel, "relation_type", "type", "rel_type", "relationship", default="RELATED")).upper()
    source = _first(rel, "source_article_id", "source_id", "from_id", "source", "from", "start")
    target = _first(rel, "target_article_id", "target_id", "to_id", "target", "to", "end")
    other = _first(art, "article_id", "id", "related_article_id")

    # Si seule l'extrémité "autre" est connue, l'ancre est l'article de départ.
    direction = str(_first(rel, "direction", default="out")).lower()
    if not source and not target and other and anchor_id:
        source, target = (other, anchor_id) if direction in ("in", "incoming") else (anchor_id, other)
    elif source and not target:
        target = anchor_id if source != anchor_id else other
    elif target and not source:
        source = anchor_id if target != anchor_id else other
    if not source or not target:
        return None

    related_id = target if source == anchor_id else source if target == anchor_id else (other or target)
    article = dict(corpus_by_id.get(related_id, {}))
    for k in ("document_id", "article_id", "article_number", "content", "pdf_page",
              "source_url", "document_title", "document_type", "status", "repealed_by", "source_quality"):
        if art.get(k) not in (None, "") and k not in article:
            article[k] = art[k]
    article.setdefault("article_id", related_id)

    verified = rel.get("verified") is True or str(
        rel.get("validation_status", rel.get("relation_status", ""))).lower() == "verified"
    rel_status = "demo" if origin == "demo" else ("verified" if verified else "to_verify")
    article["relation"] = {
        "source_article_id": source,
        "target_article_id": target,
        "relation_type": rtype,
        "status": rel_status,
        "origin": origin,
        "backend": rel.get("backend") or origin,  # neo4j | json_fallback | demo
        "source_method": rel.get("source_method"),
        "confidence": rel.get("confidence"),
        "evidence_text": rel.get("evidence_text"),
    }
    return article


# --------------------------------------------------------------------------- #
# API publique
# --------------------------------------------------------------------------- #
def get_related_articles(article_ids: list[str], corpus: list[dict], corpus_source: str) -> tuple[list[dict], GraphStatus]:
    """Retourne (articles liés normalisés, statut du graphe). Ne lève jamais d'exception."""
    corpus_by_id = {a["article_id"]: a for a in corpus}
    if not article_ids:
        return [], GraphStatus(False, "none", "Aucun article de départ.")

    rr, gr, mod_name = _load_team_functions()
    if rr or gr:
        try:
            out: list[dict] = []
            if rr:
                raw = rr(list(article_ids)) or []
                for item in raw:
                    anchor = _first(item, "anchor_article_id", "seed_article_id", "query_article_id")
                    if not anchor:
                        src = _first(item, "source_article_id", "source_id", "from_id")
                        anchor = src if src in article_ids else None
                    if not anchor and len(article_ids) == 1:
                        anchor = article_ids[0]
                    norm = _normalize_item(item, anchor, corpus_by_id, "neo4j")
                    if norm:
                        out.append(norm)
            if gr:
                for aid in article_ids:
                    for item in gr(aid) or []:
                        norm = _normalize_item(item, aid, corpus_by_id, "neo4j")
                        if norm:
                            out.append(norm)
            backends = {a["relation"]["backend"] for a in out}
            if "json_fallback" in backends and "neo4j" not in backends:
                return out, GraphStatus(True, "json_fallback",
                                        f"Neo4j injoignable — relations lues par `{mod_name}` dans data/processed/ "
                                        f"(secours JSON, mêmes relations extraites) : {len(out)} trouvée(s).")
            return out, GraphStatus(True, "neo4j", f"Relations Neo4j via `{mod_name}` ({len(out)} trouvée(s)).")
        except Exception as exc:
            log.warning("Neo4j indisponible : %s", exc)
            status_msg = f"Neo4j indisponible ({exc.__class__.__name__}) — "
    else:
        status_msg = "Module graph/ non disponible — "

    if corpus_source == "demo":
        return _demo_related(article_ids, corpus_by_id), GraphStatus(
            False, "demo", status_msg + "relations de DÉMONSTRATION utilisées."
        )
    return [], GraphStatus(False, "none", status_msg + "aucune relation affichée (pas de relations fictives sur un corpus réel).")


def _demo_related(article_ids: list[str], corpus_by_id: dict[str, dict]) -> list[dict]:
    path = settings.DEMO_DIR / "demo_relations.json"
    try:
        relations = json.loads(path.read_text("utf-8")).get("relations", [])
    except (OSError, json.JSONDecodeError):
        return []
    ids = set(article_ids)
    out = []
    for rel in relations:
        if rel["source_article_id"] in ids:
            anchor = rel["source_article_id"]
        elif rel["target_article_id"] in ids:
            anchor = rel["target_article_id"]
        else:
            continue
        norm = _normalize_item(rel, anchor, corpus_by_id, "demo")
        if norm:
            out.append(norm)
    return out
