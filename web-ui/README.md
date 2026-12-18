# Legal Evidence Graph — interface web (`web-ui/`)

Interface publique de recherche en droit du travail sénégalais, pour les agents du ministère du Travail
(mode expert) et pour la population (mode simple). Principe : **pas de preuve, pas de réponse**.

Ce dossier et `api/main.py` sont des ajouts : aucun fichier existant du dépôt n'est modifié. L'interface
Streamlit (`streamlit run app.py`) et l'ancienne API (`api/server.py` + `web/`) fonctionnent toujours.

## Lancer le front et l'API ensemble

Prérequis : Python 3.11+ avec les dépendances du dépôt, Node 20+.

```bash
# 1. API (depuis la racine du dépôt)
pip install -r requirements.txt
cp .env.example .env               # facultatif : LLM, Neo4j, garde-fous
uvicorn api.main:app --reload      # http://127.0.0.1:8000  (documentation : /api/docs)

# 2. Interface (autre terminal)
cd web-ui
npm install
npm run dev                        # http://localhost:5173  (/api est relayé vers :8000)
```

Production : `npm run build` produit `web-ui/dist/`, servi directement par `uvicorn api.main:app`
sur la même adresse (compression gzip activée, sauf flux SSE et PDF).

Sans service Python : `npm run dev:offline` rejoue des réponses **réelles** enregistrées (`src/mocks/`).
Ce mode hors ligne est signalé en permanence à l'écran ; il est aussi activable dans les réglages.

| Commande | Rôle |
|---|---|
| `npm run dev` / `npm run dev:offline` | développement (API réelle / réponses enregistrées) |
| `npm run build` | vérification TypeScript puis compilation dans `dist/` |
| `npm test` | tests Vitest (Testing Library, IndexedDB simulée) |
| `npm run test:e2e` | parcours principal Playwright (desktop 1440 px, mobile 360 px), avec le Chrome installé |
| `python -m pytest api/tests -q` (racine) | API : routes HTTP et équivalence flux SSE / `run_pipeline` (`pip install -r api/requirements-dev.txt` pour les tests HTTP) |

## API (`api/main.py`)

| Méthode | Route | Rôle |
|---|---|---|
| GET | `/api/health` | corpus (articles, documents, source), Neo4j (`check_neo4j_connection`), LLM, garde-fous |
| POST | `/api/ask` | `{question}` → résultat complet de `run_pipeline` |
| POST | `/api/ask/stream` | même traitement en Server-Sent Events : `step_start`/`step_end` pour `guard_input`, `search`, `graph`, `evidence`, `generation`, `guard_output`, puis `evidence` (preuves avant la réponse) et `result` |
| GET | `/api/articles/{id}` | `graph.get_article` |
| GET | `/api/documents/{id}` | `graph.get_document` (statut, abrogation) |
| GET | `/api/subgraph?ids=a,b` | `graph.get_subgraph`, nœuds complétés par leur document |
| GET | `/api/documents/{id}/pdf` | PDF source (`file_name` de `data/processed/<id>.json`), requêtes Range |

`api/streaming.py` reprend l'orchestration de `run_pipeline` avec les mêmes fonctions publiques ;
`api/tests/test_stream.py` vérifie que l'événement `result` est identique à `run_pipeline` (durées exclues).
CORS limité au serveur de développement (`WEB_UI_ORIGINS` pour en ajouter). Aucun secret dans le code.

## Ce que fait l'interface

- **Réponse structurée** : bandeau de garde-fous, réponse, base juridique (une carte par citation : document,
  article, intitulé, page, extrait exact en serif, badges, « Voir dans le texte » à la bonne page),
  dispositions liées par le graphe (chemin « art. 166 → renvoie à → art. 149 » et phrase justificative),
  construction (étapes de la trace), limites. Copie avec références, impression / PDF, signalement.
- **Garde-fous** (`GuardrailAlert`, page `/design`) : critique (aucune preuve, question ou réponse bloquée,
  texte possiblement abrogé, citations écartées, données de démonstration), attention (statut à vérifier,
  OCR, liens à vérifier, pas de synthèse, graphe en secours, contrôle en panne), information.
  Sans preuve : aucun texte qui ressemble à une réponse.
- **Suivi en direct** des étapes (SSE), preuves affichées avant la réponse ; guide animé (10 états).
- **Historique local** (IndexedDB) : groupes par date, recherche plein texte, renommer, épingler,
  supprimer, tout effacer ; avertissement si une réponse rouverte date de plus de 30 jours.
- **Saisie vocale** fr-FR (Web Speech API), anneaux au rythme du volume, relecture avant envoi.
- **Sous-graphe** React Flow et **visionneuse PDF** (react-pdf), chargés à la demande.
- Modes simple / expert, thème clair / sombre, taille du texte, animations réduites.

## Qualité mesurée (18/12/2026, sur ce poste)

- Lighthouse mobile (4G lente simulée), accueil : performance 96–97, accessibilité 100, bonnes pratiques 100.
- JavaScript chargé à l'ouverture sur mobile : environ 160 Ko gzip (cible < 200 Ko).
- axe-core (WCAG 2.1 A/AA) : aucune violation sur accueil, réponse, refus et `/design`, en clair et en sombre,
  à 360 et 1440 px.
- Vitest : 29 tests ; Playwright : 6 tests (desktop et mobile) ; API : 18 tests (avec les 20 tests existants).

Captures d'écran : [`docs/screenshots/`](docs/screenshots/) (mobile 360 px, tablette 768 px, desktop 1440 px).
Crédits photos : [`public/images/CREDITS.md`](public/images/CREDITS.md). Limites : [`LIMITES.md`](LIMITES.md).

## Arborescence

```
src/
  types/api.ts        contrat de données (figé sur des réponses réelles)
  i18n/fr.ts          toutes les chaînes (ajout du wolof prévu)
  lib/                client API et SSE, mode hors ligne, alertes, historique (Dexie), Markdown sûr
  store/              réglages (Zustand, persistés), recherche en cours, fenêtres partagées
  components/         ui (shadcn/Radix), guardrails, answer, graph, pdf, avatar, mic, layout, splash
  pages/              accueil, conversation, /design, /credits
  mocks/              réponses réelles enregistrées (couverte, avec relations, hors corpus)
e2e/                  Playwright
```
