# LEGAL EVIDENCE GRAPH

> Explorez les preuves. Comprenez les relations. Vérifiez les fondements juridiques.

Assistant d'information juridique en droit du travail sénégalais. Le parcours est le suivant : question → recherche BM25 → relations Neo4j → dossier de preuves → réponse IA vérifiée → citations → graphe. **No evidence, no answer.**

## Lancer

### Interface de présentation (React), recommandée

```bash
./start.sh        # installe si besoin, compile React, démarre l'API → http://localhost:8000
```

Prérequis : Python 3.11+ et Node 20+. Copier `.env.example` en `.env` et renseigner `LLM_API_KEY`, `LLM_BASE_URL` et `LLM_MODEL`.

En développement, avec rechargement à chaud :

```bash
.venv/bin/uvicorn api.server:app --port 8000 --reload   # terminal 1
cd web && npm run dev                                   # terminal 2 → http://localhost:5173
```

### Interface Streamlit (secours)

```bash
streamlit run app.py
```

### Tests

```bash
python -m pytest -q          # pipeline Python
cd web && npm test           # interface React (jsdom, réponses réelles de l'API en fixtures)
```

## Avant la démo : préchauffer le cache

Le modèle (Muse Glimmer, avec raisonnement) met de 35 s à 1 min 30 par réponse. Les réponses sont mises en cache, indexées sur la question et les preuves exactes.

```bash
python scripts/warmup.py                    # questions de démo (config/settings.py → DEMO_QUESTIONS)
python scripts/warmup.py "Autre question ?" # ou des questions précises, ou -f fichier.txt
```

Le script vérifie l'API, puis classe chaque question : ✅ PRÊT · ⚠️ À REVOIR (le modèle juge les preuves insuffisantes, ou citation rejetée) · ⛔ REFUS (hors corpus) · DÉGRADÉ (LLM indisponible). **Il faut le relancer après tout changement de corpus.**

## Architecture

| Module | Rôle |
|---|---|
| `retrieval/search.py` | Normalisation FR (accents, mots vides, racinisation légère), BM25, seuils anti-bruit, chargement de `data/processed/` |
| `retrieval/hybrid.py`, `retrieval/embeddings.py` | Recherche hybride optionnelle : BM25 + embeddings (API ou local), fusion RRF, garde-fou contre les articles trouvés uniquement par similarité |
| `services/graph_adapter.py` | **Interface avec `graph/` (coéquipier)** : importe `retrieve_related` / `get_references`, normalise, tolère l'indisponibilité de Neo4j |
| `services/evidence_builder.py` | Fusion, dédoublonnage, texte original intact, statut vérifié ou non, suffisance des preuves |
| `generation/answer_generator.py` | LLM compatible OpenAI, citations confrontées mot pour mot au texte source, fallback sans LLM, refus sans preuves |
| `services/pipeline.py` | Orchestration et trace d'exécution |
| `api/server.py` | API FastAPI : `/api/status`, `/api/retrieve` (rapide), `/api/answer` (LLM), `/api/export` ; sert aussi `web/dist` |
| `web/` | Interface React + Framer Motion : preuves et graphe affichés avant la réponse IA, graphe SVG animé, export |
| `ui/` + `app.py` | Interface Streamlit (secours) et graphe Plotly |

## Données

- `data/processed/*.json|*.jsonl` : corpus réel (liste d'articles, ou `{"articles": [...]}`), au contrat défini dans `retrieval/search.py`. Il est utilisé automatiquement dès qu'il n'est pas vide.
- `data/demo/` : **corpus et relations FICTIFS** servant à tester l'application sans données réelles. Ils sont signalés partout dans l'UI comme données de démonstration, et les relations de démo ne sont jamais mélangées à un corpus réel.

## Intégration Neo4j (pour `graph/`)

L'adaptateur cherche `retrieve_related` / `get_references` dans `GRAPH_MODULE`, sinon dans `graph.queries`, `graph.neo4j_queries`, `graph.retrieval`, `graph.graph_queries` et enfin `graph`. Chaque élément retourné doit idéalement contenir :

```python
{
  "source_article_id": "...", "target_article_id": "...",
  "relation_type": "REFERENCES|EXCEPTS|COMPLEMENTS|AMENDS|REPEALS",
  "verified": False,                 # True uniquement si la relation a été validée
  # optionnel : champs de l'article lié (content, pdf_page, ...) ; sinon ils sont complétés depuis le corpus
}
```

Les variantes `type`, `source`/`target`, `from_id`/`to_id` et `{"article": {...}, "relation": {...}}` sont aussi acceptées. Toute exception (Neo4j arrêté, par exemple) est captée : l'application continue sans relations sur le corpus réel.

## Garde-fous IA : Prompt Guard 2 et Llama Guard 4

`services/guardrails.py`, configuré dans `.env` (voir `.env.example`) :

| Étape | Contrôle | Effet si positif |
|---|---|---|
| Entrée, avant toute recherche | **Prompt Guard 2 86M** : injection ou jailbreak (seuil `PROMPT_GUARD_THRESHOLD`) | requête bloquée, corpus non interrogé, LLM non appelé |
| Entrée, en parallèle | **Llama Guard 4** : catégories S1-S14 sur la question | requête bloquée (sauf catégories tolérées) |
| Sortie, après génération | **Llama Guard 4** sur le couple question / réponse | réponse retenue ; preuves toujours consultables |

- **S6 « conseil spécialisé » est tolérée par défaut** (`GUARD_TOLERATED_CATEGORIES=S6`) : c'est l'objet même de l'outil, qui ne fournit que de l'information sourcée avec avertissement. Le verdict reste visible dans la trace et les limites.
- **Déploiement attendu** : Llama Guard 4 derrière un endpoint chat compatible OpenAI (`vllm serve meta-llama/Llama-Guard-4-12B`) ; Prompt Guard 2 derrière `vllm serve meta-llama/Llama-Prompt-Guard-2-86M --task classify` (`PROMPT_GUARD_API=vllm`), ou TEI (`tei`), ou en local avec transformers (`local`).
- **Garde-fou non configuré** : il est ignoré et la trace l'indique. **En panne** : `GUARD_FAIL_MODE=open` continue avec un avertissement visible ; `closed` bloque la requête.

## Garde-fous du pipeline

- Aucune clé API dans le code : tout passe par les variables d'environnement.
- Une citation du LLM absente du texte source est rejetée et signalée. Une réponse IA sans aucune citation vérifiable bascule en mode extraits.
- Sans article retrouvé, aucune réponse n'est générée (le LLM n'est même pas appelé).
- Le score BM25 et le nombre de preuves ne sont jamais présentés comme des indicateurs de validité juridique.

## Recherche hybride (optionnelle)

BM25 reste la base. Si des embeddings sont disponibles, les résultats sont fusionnés par RRF (Reciprocal Rank Fusion) :

- **API** : renseigner `EMBEDDING_MODEL` (la clé et l'URL reprennent `LLM_*`), sans rien installer ;
- **local** : `pip install -r requirements-embeddings.txt` (modèle multilingue MiniLM, ~1 Go, téléchargé au premier lancement) ;
- sinon, BM25 seul, sans erreur.

Un article trouvé uniquement par similarité, sans aucun terme commun avec la question, doit dépasser `SEMANTIC_ONLY_MIN_SIM`, et l'UI le signale. Les vecteurs du corpus sont mis en cache dans `data/cache/`.

## Limites connues

- La racinisation est volontairement simple.
- La disposition du graphe est en cercles concentriques, ce qui suffit pour les petits dossiers de preuves.
