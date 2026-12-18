# Legal Evidence Graph — interface React

React + TypeScript + Vite + Framer Motion. Consomme l'API FastAPI (`api/server.py`).

- `npm run dev` : serveur de dev sur :5173, avec `/api` relayé vers :8000
- `npm run build` : compile `dist/`, servi par FastAPI sur :8000
- `npm test` : tests de fumée (jsdom) sur des réponses réelles de l'API (`src/__tests__/fixtures`)

Flux : `/api/retrieve` (< 1 s) affiche preuves, graphe et trace, puis `/api/answer` (30 s à 1 min 30) remplit la réponse.
