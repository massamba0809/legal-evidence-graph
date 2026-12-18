# Ingestion & graphe Neo4j — guide d'intégration

Modules : `ingestion/` (PDF → articles JSON) et `graph/` (Neo4j). Règle : **NO EVIDENCE, NO RELATION**.

## 1. Lancer

```bash
pip install -r requirements.txt          # ajoute neo4j et pymupdf
# Neo4j 5.x démarré (Desktop, Docker ou zip : bin\neo4j.bat console), puis renseigner .env (voir §5)
# Les PDF sont cherchés dans tous les sous-dossiers de data/documents/ ; doublons (même SHA-256) ignorés.
python -m scripts.ingest_documents            # PDF de data/documents/ -> data/processed/ + Neo4j
python -m scripts.ingest_documents --no-neo4j # JSON uniquement
python -m scripts.ingest_documents --stats    # état du graphe
```

Ajouter un PDF : le déposer dans `data/documents/` et ajouter son entrée de provenance dans `data/documents/sources.json` (champs inconnus = `null`, jamais inventés). La ré-ingestion est idempotente (`MERGE` + contraintes d'unicité, relations du document recréées).

## 2. Corpus actuel (`data/documents/DOCUMENT JURIDIQUE/`)

| document_id | Texte | Source | Articles | Relations |
|---|---|---|---|---|
| `CODE_TRAVAIL_2026` | Loi n° 2026-19 portant Code du Travail (signée le 3 sept. 2026) | scan + **OCR** | 462 / 462 | 139 |
| `CODE_TRAVAIL_1997` | Code du travail, loi 97-17 (compilation JURISCONSULT) — **possiblement abrogé** | texte | 289 | 137 |
| `CODE_SECURITE_SOCIALE_2026` | Loi n° 2026-19 portant Code de la Sécurité sociale (JO n° 7932) | texte | 326 | 72 |
| `CCN_SECURITE_PRIVEE_2019` | Convention collective nationale Sécurité privée (JO n° 7276) | texte | 68 | 11 (7 → Code 1997) |
| `JO_6347_2007_DECRETS_SST` | JO n° 6347 : 10 décrets du 15 nov. 2006, santé-sécurité au travail | scan ancien + **OCR moyen** | 253 | 21 |
| `DECRET_2026_2668_DGCAF` | Décret 2026-2668, administration foncière (**hors droit du travail**) | scan + OCR | 28 | 2 |

Neo4j : 6 documents, 1 426 articles, 1 426 CONTAINS, 382 relations entre articles + 1 relation `REPEALS` entre documents. Provenance : `data/documents/sources.json`.

**Abrogation** : l'article 462 du Code 2026 (« La présente loi abroge la loi n° 97-17 du 1er décembre 1997 portant Code du Travail ») crée `(:Document CODE_TRAVAIL_2026)-[:REPEALS]->(:Document CODE_TRAVAIL_1997)`. Comme la source est un OCR, la relation est `to_verify`, et le document de 1997 et ses articles ont `status: "possibly_repealed"` et `repealed_by: "CODE_TRAVAIL_2026"`. Il faut l'afficher : un article de 1997 ne doit pas être présenté comme le droit en vigueur.

⚠️ **Conflit de numéro** : le scan porte « Loi n° 2026-19 portant Code du Travail », et le JO n° 7932 publie une « Loi n° 2026-19 portant Code de la Sécurité sociale », avec les mêmes dates. L'un des deux numéros est erroné ; à vérifier au JO.

**Statut `status` d'un article** : `to_verify` (défaut, jamais validé juridiquement), `possibly_repealed` / `repealed` (texte abrogé). `source_quality` : `text` ou `ocr`. Toute relation issue d'un document OCR est `to_verify`.

**Références entre documents** : « article L.70 du Code du Travail » est relié à la version du code **applicable à la date du texte qui cite** (la plus récente non postérieure). La convention de 2019 et les décrets de 2006 pointent donc vers le Code de 1997, jamais vers celui de 2026.

Une sortie par document : `data/processed/<document_id>.json` = `{"document", "report", "articles"}`, lue telle quelle par `retrieval/search.py`. Les relations entre documents sont dans `data/processed/_document_relations.json`, que `retrieval/` ignore. Le cache OCR est dans `data/ocr_cache/`, hors git ; il évite de refaire les 7 min d'OCR.

## 3. Format JSON réel d'un article

```json
{
  "document_id": "CODE_TRAVAIL_1997",
  "article_id": "CODE_TRAVAIL_1997_ARTICLE_L043",
  "article_number": "L.43",
  "content": "Les deux premiers alinéas de l'article L 42 ne s'appliquent pas aux travailleurs engagés par des entreprises relevant d'un secteur d'activité ... La liste de ces secteurs d'activité est fixée par arrêté.",
  "pdf_page": 12,
  "source_url": null,
  "document_title": "Code du travail du Sénégal",
  "document_type": "code",
  "effective_date": null,
  "status": "to_verify",
  "references": [
    {
      "source_article_id": "CODE_TRAVAIL_1997_ARTICLE_L043",
      "target_article_id": "CODE_TRAVAIL_1997_ARTICLE_L042",
      "target_article_number": "L.42",
      "relation_type": "REFERENCES",
      "source_method": "regex",
      "confidence": 1.0,
      "validation_status": "verified",
      "evidence_text": "Les deux premiers alinéas de l'article L 42 ne s'appliquent pas aux travailleurs ...",
      "evidence_article_id": "CODE_TRAVAIL_1997_ARTICLE_L043",
      "evidence_page": 12,
      "raw_citation": "article L 42 "
    },
    { "relation_type": "EXCEPTS", "source_method": "rule_cue", "confidence": 0.6, "validation_status": "to_verify", "...": "..." }
  ],
  "pdf_page_end": 12,
  "section": "TITRE III : DU CONTRAT DE TRAVAIL > CHAPITRE III : DU CONTRAT DE TRAVAIL A DUREE DETERMINEE",
  "heading_note": null,
  "extraction_warnings": []
}
```

Les champs du contrat sont inchangés. Ajouts facultatifs : `article_title` (intitulé imprimé, ex. « Indemnité de licenciement » ; le texte reste aussi au début de `content`), `pdf_page_end`, `section` (chemin TITRE > CHAPITRE > SECTION), `text_title` (acte, si un JO en contient plusieurs), `heading_note` (ex. `"(Loi 2015-04 du 12 Février 2015)"`), `extraction_warnings`.
`article_id` = `<document_id>_[T<n>_]ARTICLE_<préfixe><numéro sur 3 chiffres>[_BIS]` (`T<n>` = n-ième texte d'un même PDF), stable d'une ingestion à l'autre.
`article_number` n'est unique **que dans un document** : afficher aussi `document_title` (« Art. 34 » existe dans la convention et dans le Code de la sécurité sociale).

Méthodes (`source_method`) : `regex` (1.0, verified), `regex_range` (0.95, verified), `regex_relative` (0.8, to_verify), `rule_cue` (0.6, to_verify), `regex_cross_document` (0.7, to_verify : « article L.70 du Code du Travail » cité par la convention, relié au code du corpus, mais la version visée n'est pas garantie).

**Sens de `validation_status`** : `verified` = la citation figure littéralement dans le texte (`evidence_text` est une sous-chaîne exacte de `content`) et l'article cible existe dans le corpus. Ce n'est **pas** une validation juridique. `to_verify` = relation déduite (article « précédent », indice textuel de dérogation) : ne pas la présenter comme preuve confirmée.

## 4. Fonctions publiques

```python
from graph import retrieve_related, get_references, get_article, get_subgraph, check_neo4j_connection
from ingestion import ingest_document
```

| Fonction | Retour |
|---|---|
| `ingest_document(pdf_path, metadata, to_neo4j=True) -> dict` | Rapport `{status: ok/partial/error, extraction, references, output_file, neo4j}`. Ne lève pas d'exception ; `partial` = JSON produit mais Neo4j injoignable. |
| `get_article(article_id) -> dict \| None` | Champs de l'article + `document` (métadonnées) + `backend`. |
| `retrieve_related(article_ids, include_to_verify=True, relation_types=None, limit=100) -> list[dict]` | Articles à 1 saut, relations **sortantes et entrantes**. Relations `verified` d'abord. |
| `get_references(article_id) -> list[dict]` | Relations **sortantes** uniquement (même format). |
| `get_subgraph(article_ids) -> {"nodes", "edges"}` | Pour la visualisation. |
| `get_document(document_id) -> dict \| None` | Métadonnées + `relations` entre documents (ex. REPEALS entrante pour le Code 1997). |
| `check_neo4j_connection() -> bool` | Ne lève jamais. |

Champs de chaque résultat de `retrieve_related` / `get_references` :
`article_id, article_number, article_title, content, pdf_page, pdf_page_end, document_id, document_title, source_url, section, text_title, status, repealed_by, source_quality` (article lié) ;
`relation_type, source_method, confidence, validation_status, verified, evidence_text, evidence_article_id, evidence_page, raw_citation` (relation) ;
`anchor_article_id` (article de départ), `direction` (`out` : l'ancre cite l'article ; `in` : l'article cite l'ancre), `source_article_id`, `target_article_id`, `backend` (`neo4j` | `json_fallback`).

Exemple réel, `retrieve_related(["CODE_TRAVAIL_1997_ARTICLE_L042"])` (extraits) :

| direction | relation | article lié | statut | méthode |
|---|---|---|---|---|
| in | REFERENCES | L.43 (p. 12) | verified | regex |
| in | REFERENCES | L.47 (p. 12) | verified | regex |
| out | REFERENCES | L.70 | verified | regex |
| in | EXCEPTS | L.43 | to_verify | rule_cue |

`services/graph_adapter.py` détecte ces fonctions automatiquement dans le package `graph` (vérifié : le pipeline Streamlit enrichit le dossier de preuves).

**Secours sans Neo4j** : si Neo4j est injoignable et `GRAPH_FALLBACK_JSON=true`, les mêmes relations sont lues depuis `data/processed/` avec `backend: "json_fallback"`. Après un échec, Neo4j n'est pas relancé pendant 30 s, pour éviter d'attendre les délais de connexion à chaque appel.

## 5. Variables d'environnement

| Variable | Défaut |
|---|---|
| `NEO4J_URI` | `bolt://localhost:7687` |
| `NEO4J_USER` | `neo4j` |
| `NEO4J_PASSWORD` | (vide) |
| `NEO4J_DATABASE` | `neo4j` |
| `NEO4J_TIMEOUT` | `5` (secondes) |
| `GRAPH_FALLBACK_JSON` | `true` |
| `TESSDATA_PREFIX` | dossier `tessdata` de Tesseract contenant `fra.traineddata` (OCR) ; l'exécutable est cherché dans le dossier parent, ou `TESSERACT_CMD` |
| `OCR_LANG` | `fra` |
| `DOCUMENTS_DIR`, `SOURCES_FILE`, `PROCESSED_DIR` | `data/documents`, `data/documents/sources.json`, `data/processed` |

## 6. Limites du parser

- Les titres d'articles sont détectés en début de ligne (`Article L.1.`, `ARTICLE 1er`, `Article premier`, `Art. 12. -`, `Article 56 bis`, annotation entre parenthèses). Un titre noyé au milieu d'une ligne n'est pas détecté.
- Les intitulés TITRE / CHAPITRE / SECTION sont reconnus s'ils sont en majuscules. Leur texte n'entre pas dans `content`.
- Recollage des lignes : saut de ligne après une ponctuation finale, espace sinon. Les alinéas ne se terminant pas par une ponctuation sont fusionnés.
- Dans un document numéroté « L.x », un numéro nu (« article 3 ») n'est **pas** relié, car il cite souvent un autre texte (6 cas écartés). Les références à un autre document du corpus ne sont pas encore reliées.
- Une citation par alinéa (« alinéa 2 de l'article L.35 ») est reliée à l'article entier.
- Les intervalles (« L.57 à L.59 ») sont développés jusqu'à 30 articles (`regex_range`, confiance 0.95).
- Le typage EXCEPTS / COMPLEMENTS / AMENDS / REPEALS repose sur un indice collé à la citation (« par dérogation », « ne s'appliquent pas », « sous réserve de ») : `to_verify`, confiance 0.6. AMENDS/REPEALS vers des textes hors corpus (ex. L.287 abroge la loi 61-34) ne sont pas créés.
- PDF scannés : OCR avec Tesseract en ligne de commande (300 dpi, `fra`, analyse de mise en page qui gère les deux colonnes). Sans Tesseract : erreur explicite, les autres documents continuent. Titres d'articles tolérés malgré l'OCR : « Articie », « Articië », « Art 4 — », « Art. 2, - », « Art. 7 = ». Un chiffre mal lu n'est **jamais corrigé** : saut > 20 signalé « numéro suspect » (JO 2007 : Art. 144, 135…). JO 2007 : 23 numéros manquants.
- Deux colonnes (Journal officiel) : blocs remis dans l'ordre gauche puis droite. En-têtes et pieds répétés retirés. Les mots coupés en fin de ligne sont recollés (« Tra-vail » → « Travail »), sauf préfixes composés (sous-, non-, au-…).
- Sommaire / table des matières : écarté s'il forme une suite d'au moins 3 « articles » sans texte rédigé.
- Fin de texte : annexes, « Fait à …, le », partie non officielle (annonces) ne sont pas rattachées au dernier article. Les annexes (grilles, classifications) ne sont donc pas extraites.
- Références vers un autre document : seulement « … du Code du travail » / « … du Code de la sécurité sociale », vers un code du corpus **non postérieur** au texte qui cite. « Et suivants » : seul le premier article est relié.
- Un JO qui contient plusieurs textes est découpé quand la numérotation repart à 1 ; l'intitulé de l'acte n'est pas toujours détecté.
