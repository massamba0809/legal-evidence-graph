# CLAUDE.md — Legal Evidence Graph

Assistant juridique expérimental et **traçable** pour le **droit du travail sénégalais**.
MVP de hackathon (3 h) : recherche documentaire + graphe de connaissances Neo4j → réponse accompagnée d'un **dossier de preuves** consultable.

Source de vérité fonctionnelle : le cahier des charges « Legal Evidence Graph – Hackathon » (18/12/2026).

## Principe directeur (non négociable)

**NO EVIDENCE, NO ANSWER.**
- Chaque affirmation de la réponse doit être reliée à un extrait identifiable (document, article, page).
- Chaque relation du graphe conserve sa provenance.
- Toute incertitude est visible. Si les preuves sont insuffisantes, le système **dit qu'il ne peut pas conclure** et n'invente aucune référence.
- Le système ne remplace pas un juriste ; il ne donne pas de conseil personnalisé et ne présuppose jamais le contenu d'une règle.
- Une relation proposée par un LLM n'est **jamais** un fait juridique : statut `a_verifier` tant qu'elle n'est pas validée, et non utilisée comme preuve confirmée.

## Stack

| Composant | Choix | Priorité |
|---|---|---|
| Langage | Python (FastAPI seulement si nécessaire) | Essentiel |
| Graphe | Neo4j (driver `neo4j`) | Essentiel |
| Extraction PDF | PyMuPDF (`fitz`) | Essentiel |
| Interface | Streamlit | Essentiel |
| Recherche lexicale | BM25 (`rank_bm25`) ou index plein texte Neo4j | Essentiel |
| Recherche vectorielle | FAISS + embeddings | Option si temps |
| LLM | Muse Glimmer 30B si accès opérationnel, sinon modèle accessible ou mode démo | Souhaité |
| Sécurité LLM | Llama Guard 4 | Option |
| Visualisation | PyVis (dans Streamlit) / Neo4j Browser | Souhaité |

**Règle** : ne jamais bloquer le MVP sur un service externe. Tout appel LLM doit avoir un **fallback** (mode démonstration contrôlé : réponse construite de façon déterministe à partir du dossier de preuves).

Secrets (URI/identifiants Neo4j, clés API) dans `.env` (déjà ignoré par git) — jamais en dur dans le code.

## Flux d'exécution

1. **Streamlit** — saisie de la question, affichage réponse + preuves + sous-graphe.
2. **Orchestration Python** — coordonne recherche, graphe, génération.
3. **Recherche initiale** — BM25 sur les articles (FAISS optionnel).
4. **Graph retrieval Neo4j** — parcours **borné** (profondeur 1–2, nombre limité) des relations autour des articles candidats.
5. **Evidence assembly** — dossier de preuves : texte exact, n° d'article, document, page PDF, statut de la relation, chemin relationnel.
6. **LLM** — rédige une synthèse prudente **uniquement** à partir du dossier, cite les articles, signale les lacunes.
7. **Contrôle** — chaque référence citée doit exister dans le corpus et chaque extrait doit correspondre au texte extrait ; sinon retrait/avertissement.

## Modèle de graphe Neo4j

Nœuds (contraintes d'unicité sur `document_id` et `article_id`) :
- `(:Document {document_id, title, document_type, number, source_url, publication_date, effective_date, status, publisher, retrieved_at, file_name, version_note})`
- `(:Article {article_id, article_number, content, pdf_page, pdf_page_end, document_id, status, section, heading_note, extraction_warnings})`

Relations :
- `(:Document)-[:CONTAINS]->(:Article)`
- `(:Article)-[:REFERENCES|EXCEPTS|COMPLEMENTS|AMENDS|REPEALS]->(:Article)` — créées seulement si l'article cible existe dans le corpus.

**Provenance obligatoire** sur toute relation entre articles :
`source_method` (`regex` | `regex_range` | `regex_relative` | `rule_cue` | `regex_cross_document` | `nlp` | `llm`), `confidence`, `validation_status` (`verified` | `to_verify`), `evidence_text` (sous-chaîne exacte du texte), `evidence_article_id`, `evidence_page`, `raw_citation`.
`verified` = citation littérale + cible existante, **pas** une validation juridique. Tout ce qui est déduit (relatif, indice textuel, LLM) reste `to_verify`.

## Pipeline de traitement

1. **Collecte** — PDF dans `data/raw/`, provenance dans `data/sources.json` (titre, type, numéro, date, éditeur, URL, date de récupération, version/statut, fichier, limites de qualité).
2. **Extraction** — PyMuPDF page par page, en conservant le numéro de page PDF.
3. **Segmentation** — découpage en articles (regex sur `Article L.xx`, `Art. xx`, etc.) sans perdre le contexte (document, titre/chapitre si disponible). Sortie : `data/processed/articles.json`.
4. **Références** — d'abord regex pour les références explicites (`article L.xx`, `articles xx à yy`, `présent code`…) → `detection_method = regle`. LLM/NLP seulement pour proposer des relations complexes → `a_verifier`.
5. **Import Neo4j** — `MERGE` idempotent ; contraintes d'unicité sur `Document.id` et `Article.id`.
6. **Indexation** — BM25 obligatoire ; vectoriel si prêt.
7. **Récupération → Assemblage → Génération → Contrôle** (voir flux ci-dessus).

## Corpus

- Minimum : un Code du travail sénégalais officiel exploitable (PDF textuel, pas scanné).
- Objectif : + une convention collective et 1–2 textes complémentaires si statut vérifié.
- Sources : DGTSS (lois, conventions collectives), Archives du Sénégal (JO), OIT NATLEX (recoupement uniquement, ne remplace pas la source officielle).
- **Ne jamais mélanger les versions.** Un texte ancien n'est pas présenté comme droit en vigueur ; toujours afficher date/version/statut.

## Structure du dépôt

```
app.py, ui/                 # Streamlit (membre 2)
retrieval/search.py         # BM25 (membre 2)
services/                   # graph_adapter, evidence_builder, pipeline (membre 2)
generation/                 # génération LLM + fallback (membre 2)
ingestion/                  # PDF -> articles JSON (membre 1) : pdf_extractor, article_parser, document_loader
graph/                      # Neo4j (membre 1) : neo4j_client, graph_builder, graph_retriever, queries
scripts/ingest_documents.py # CLI d'ingestion
config/settings.py          # configuration partagée (variables d'environnement)
data/documents/             # PDF (sous-dossiers DOCUMENT JURIDIQUE/…) + sources.json (provenance)
data/processed/             # <document_id>.json = {document, report, articles}
data/demo/                  # corpus FICTIF de démonstration (jamais mélangé au réel)
docs/INGESTION_GRAPH.md     # contrat JSON, API graph, limites du parser
```

**Contrat d'article** (partagé, ne pas renommer) : `document_id, article_id, article_number, content, pdf_page, source_url, document_title, document_type, effective_date, status, references`.
IDs : document `CODE_TRAVAIL_1997`, article `CODE_TRAVAIL_1997_ARTICLE_L043`. Ne pas modifier les fichiers de l'autre membre sans accord.

## Commandes

```bash
pip install -r requirements.txt
python -m scripts.ingest_documents [--no-neo4j] [--stats]   # ingestion
streamlit run app.py                                         # démo
python -m pytest -q                                          # tests de fumée
```

## Critères d'acceptation

- [ ] ≥ 1 document juridique importé avec provenance enregistrée
- [ ] Articles extraits avec numéro **et** page PDF
- [ ] Neo4j contient les nœuds `Document` et `Article`
- [ ] ≥ 1 relation entre articles issue d'une référence vérifiable
- [ ] Une question déclenche une recherche documentaire
- [ ] Le parcours du graphe enrichit le dossier avec une disposition liée
- [ ] La réponse affiche références et extraits présents dans le corpus
- [ ] Le système indique qu'il ne peut pas conclure si les preuves sont insuffisantes

Tests de référence :
- **A – Question couverte** : réponse présente dans le document ; vérifier article + page.
- **B – Relation** : nécessite un article cité/relié ; vérifier que le graphe le retrouve.
- **C – Hors corpus** : signaler l'absence de preuves, aucune référence inventée.

Question de démo : « Quelles dispositions du corpus encadrent la rupture du contrat de travail et quelles autres dispositions doivent être consultées ? »

Démo comparative recommandée : RAG classique (BM25 seul) vs Legal Evidence Graph (BM25 + parcours graphe), **même corpus, même question** ; ne rien affirmer sur la supériorité du graphe sans l'avoir constaté.

## Priorités et jalons (planning 180 min)

Ordre de priorité : **extraction → Neo4j → retrieval → preuves → génération → UI**. FAISS et fonctions secondaires en dernier.
- À 90 min, si extraction/Neo4j bloquent : réduire à `CONTAINS` + `REFERENCES` explicites.
- À 140 min : gel des fonctionnalités, stabilisation du parcours de démo.

## Hors périmètre

Couverture exhaustive du droit sénégalais, conseil juridique personnalisé, décision automatisée, mobile, authentification, multi-utilisateurs, déploiement production, extraction parfaite des relations, historique complet des versions, voix.

## Conventions de code

- Code et identifiants en anglais ou français cohérents par module ; textes UI et réponses en **français**.
- Fonctions simples, testables, sans état global caché ; imports Neo4j idempotents.
- Ne jamais modifier le texte juridique extrait (hormis normalisation d'espaces) : l'extrait affiché doit correspondre au texte source.
