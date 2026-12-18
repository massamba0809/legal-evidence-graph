"""Export du dossier de preuves en Markdown (question, réponse, preuves intégrales, relations, limites, trace).

Le texte des articles est reproduit tel quel : aucune reformulation.
"""
from __future__ import annotations

import re
import unicodedata
from datetime import datetime

MODE_LABEL = {
    "llm": "Réponse IA fondée sur les preuves",
    "fallback": "Mode dégradé — extraits sans interprétation (IA indisponible)",
    "no_evidence": "NO EVIDENCE, NO ANSWER — aucune réponse juridique produite",
    "blocked": "Bloquée par les garde-fous",
}
CORPUS_LABEL = {"processed": "corpus réel", "demo": "CORPUS DE DÉMONSTRATION (fictif)", "empty": "corpus vide"}
GRAPH_LABEL = {"neo4j": "Neo4j", "json_fallback": "secours JSON du module graph (Neo4j injoignable)",
               "demo": "relations de DÉMONSTRATION", "none": "aucune"}


def _quote(text: str) -> str:
    return "\n".join(f"> {line}" if line.strip() else ">" for line in (text or "").splitlines() or [""])


def _cell(x) -> str:
    return str(x if x is not None else "—").replace("|", "\\|").replace("\n", " ")


def export_filename(question: str, now: datetime | None = None) -> str:
    now = now or datetime.now()
    slug = unicodedata.normalize("NFKD", question).encode("ascii", "ignore").decode().lower()
    slug = re.sub(r"[^a-z0-9]+", "-", slug).strip("-")[:50] or "question"
    return f"dossier-preuves_{now:%Y%m%d-%H%M}_{slug}.md"


def build_markdown(out: dict, now: datetime | None = None) -> str:
    now = now or datetime.now()
    pack, result = out["evidence_pack"], out["result"]
    corpus = out.get("corpus_source", "?")
    L: list[str] = []
    add = L.append

    add("# Dossier de preuves — Legal Evidence Graph")
    add("")
    add(f"- **Question :** {out['question']}")
    add(f"- **Date :** {now:%d/%m/%Y %H:%M}")
    add(f"- **Corpus :** {CORPUS_LABEL.get(corpus, corpus)}")
    add(f"- **Mode de réponse :** {MODE_LABEL[result['generation_mode']]}"
        + (f" — modèle `{result['model']}`" if result.get("model") else "")
        + (" (réponse en cache)" if result.get("cached") else ""))
    add(f"- **Recherche :** {out.get('search_info', {}).get('message', 'BM25')}")
    add(f"- **Relations :** {GRAPH_LABEL.get(out.get('graph_source'), '—')}")
    add("")
    if corpus == "demo":
        add("> ⚠️ **Données de démonstration.** Les articles ci-dessous sont des textes fictifs rédigés pour tester "
            "l'application. Ils ne reproduisent pas le Code du travail du Sénégal et n'ont aucune valeur juridique.")
        add("")
    add("> Information juridique générale, pas un conseil juridique. Vérifiez toujours les sources officielles.")
    add("")

    # 1. Réponse ---------------------------------------------------------------
    add("## 1. Réponse")
    add("")
    add(result["answer"])
    add("")
    if result.get("explanation"):
        add("### Explication")
        add("")
        add(result["explanation"])
        add("")
    if result["generation_mode"] == "llm" and result["citations"]:
        add("### Fondements juridiques (citations vérifiées dans le texte source)")
        add("")
        for c in result["citations"]:
            add(f"- **Article {c['article_number']}** — {c['document_title']}, p. {c['pdf_page']} : « {c['quote']} »")
        add("")
    if result.get("rejected_citations"):
        add("### Citations du modèle rejetées (absentes des textes sources)")
        add("")
        for r in result["rejected_citations"]:
            add(f"- `{r.get('evidence_id')}` — {r['reason']} : « {r.get('quote', '')} »")
        add("")

    # 2. Preuves ---------------------------------------------------------------
    add(f"## 2. Preuves juridiques ({pack['evidence_count']})")
    add("")
    if not pack["evidence"]:
        add("Aucune preuve documentaire n'a été retrouvée pour cette question.")
        add("")
    for i, ev in enumerate(pack["evidence"], 1):
        add(f"### {i}. Article {ev['article_number']}")
        add("")
        if ev["origin"] == "retrieved":
            scores = [f"BM25 {ev['bm25_score']}" if ev.get("bm25_score") is not None else None,
                      f"similarité {ev['semantic_score']}" if ev.get("semantic_score") is not None else None]
            origin = f"retrouvé par la recherche ({', '.join(s for s in scores if s)})"
        else:
            origin = (f"lié via la relation {ev.get('linked_via')} "
                      f"({'vérifiée' if ev.get('link_verified') else 'non vérifiée'})")
        status = (f"POSSIBLEMENT ABROGÉ par {ev.get('repealed_by') or '?'} — ne pas présenter comme droit en vigueur"
                  if ev.get("is_repealed") else
                  "DÉMONSTRATION — non officiel" if ev["is_demo"]
                  else "vérifié" if ev["source_verified"] else f"{ev.get('status') or 'inconnu'} — à vérifier")
        add("| Champ | Valeur |")
        add("|---|---|")
        for k, v in (("Document", ev["document_title"]), ("Identifiant", ev["article_id"]),
                     ("Page PDF", ev["pdf_page"]), ("Source", ev["source_url"]),
                     ("Statut", status), ("Origine", origin),
                     ("Qualité du texte", "OCR (erreurs de lecture possibles)" if ev.get("source_quality") == "ocr"
                      else ev.get("source_quality") or "—")):
            add(f"| {k} | {_cell(v)} |")
        add("")
        add("**Texte intégral (original) :**")
        add("")
        add(_quote(ev["content"]))
        add("")

    # 3. Relations -------------------------------------------------------------
    add(f"## 3. Relations entre articles ({len(pack['graph_relations'])})")
    add("")
    if pack["graph_relations"]:
        add("| Source | Relation | Cible | Statut |")
        add("|---|---|---|---|")
        for r in pack["graph_relations"]:
            add(f"| Art. {_cell(r.get('source_number') or r['source_article_id'])} | {_cell(r['relation_type'])} "
                f"| Art. {_cell(r.get('target_number') or r['target_article_id'])} | {_cell(r.get('status'))} |")
    else:
        add("Aucune relation retrouvée.")
    add("")

    # Garde-fous ----------------------------------------------------------------
    guards = out.get("guardrails") or {}
    verdicts = list(guards.get("input") or []) + ([guards["output"]] if guards.get("output") else [])
    if verdicts:
        add("## Garde-fous")
        add("")
        add("| Contrôle | Étape | Résultat | Détail |")
        add("|---|---|---|---|")
        for v in verdicts:
            add(f"| {_cell(v['detector'])} | {'entrée' if v['stage'] == 'input' else 'sortie'} | {_cell(v['status'])} "
                f"| {_cell(v['detail'])} |")
        add("")

    # 4. Limites ---------------------------------------------------------------
    add("## 4. Limites et points à vérifier")
    add("")
    for lim in dict.fromkeys(result.get("limitations", [])):
        add(f"- {lim}")
    add("")

    # 5. Trace -----------------------------------------------------------------
    add("## 5. Trace d'exécution")
    add("")
    add("| # | Étape | Détail | Durée |")
    add("|---|---|---|---|")
    for i, s in enumerate(out["trace"], 1):
        add(f"| {i} | {_cell(s['step'])} | {_cell(s['detail'])} | {s['ms']} ms |")
    add("")
    add("---")
    add("*Généré par Legal Evidence Graph. Les scores de recherche mesurent une proximité avec la question ; "
        "ni eux ni le nombre de preuves n'indiquent la validité juridique d'une source.*")
    return "\n".join(L) + "\n"
