# Limites connues — interface web-ui

## Fonctionnelles

- **Avatar** : SVG animé avec framer-motion (Rive non utilisé : pas d'éditeur Rive dans l'environnement de
  développement). Personnage A retenu le 18/12/2026 ; dessin volontairement simple, à faire reprendre par
  un illustrateur si besoin.
- **Saisie vocale** : dépend de la Web Speech API (Chrome, Edge ; Safari partiellement). Sous Firefox, le
  bouton est désactivé avec une explication. Dans Chrome, la reconnaissance passe par un service en ligne
  de Google : à signaler aux usagers. Non testée avec une vraie voix dans l'environnement de développement.
- **Synthèse par LLM** : non configurée sur le poste de développement ; les tests et captures montrent le
  mode « extraits exacts ». Le rendu du mode LLM (Markdown, citations vérifiées, citations écartées) est
  couvert par les tests unitaires, pas par une réponse réelle de modèle.
- **Neo4j** : arrêté pendant le développement ; l'interface a été vérifiée avec le secours JSON
  (« Graphe en mode secours »). Le chemin Neo4j est celui du moteur existant, non exercé ici.
- **Mode hors ligne** : seules les trois questions enregistrées sont disponibles ; PDF non consultable.
- **Signalement** : rien n'est envoyé ; copie dans le presse-papiers, ou e-mail préparé si `VITE_REPORT_EMAIL`
  est défini.
- **Sources officielles** (écran de refus) : seul NATLEX a un lien vérifié ; le site du Journal officiel
  n'a pas pu être joint depuis le poste de développement et reste sans lien (`src/config/sources.ts`).
- **Libellés courts des documents** (`src/config/documents.ts`) : écrits pour le corpus actuel ; un nouveau
  document s'affiche avec son titre complet tant qu'il n'est pas ajouté à cette table.
- **Photos** : quatre photos sous licence libre (Unsplash, Pexels). Le lieu de la photo « bureau » n'est
  pas confirmé par sa page source. Aucune photo n'illustre un litige ou une carte « licenciement ».

## Techniques

- Le flux `/api/ask/stream` réimplémente l'orchestration de `services/pipeline.py` : toute évolution du
  pipeline doit être reportée dans `api/streaming.py` (le test d'équivalence la détecte).
- `load_corpus()` du moteur est mis en cache pour tout le processus : relancer l'API après une
  ré-ingestion de `data/processed/`.
- La compression gzip de l'API n'est activée que si Starlette sait exclure des types de contenu
  (Starlette récent) ; sinon les fichiers sont servis sans compression.
- Sur grand écran, l'historique (IndexedDB) et le panneau droit se chargent juste après le premier
  affichage (environ 50 Ko gzip de plus que sur mobile).
- Lighthouse et axe-core ont été mesurés sur `vite preview`, en local, pas sur un serveur de production.
- `npm run test:e2e` utilise le Chrome installé sur la machine (`channel: 'chrome'`).
