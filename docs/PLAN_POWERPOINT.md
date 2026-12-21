# Plan PowerPoint — Legal Evidence Graph

**Maximum : 7 diapositives.** Format conseillé : 5 à 7 minutes, en français. Garder les slides visuelles et expliciter que le prototype utilise actuellement des données fictives.

## 1 — LEGAL EVIDENCE GRAPH

- **Message principal :** un prototype d’assistant juridique traçable pour le droit du travail sénégalais.
- **Contenu :** sous-titre « Explorez les preuves. Comprenez les relations. Vérifiez les fondements juridiques. » ; IndabaX Sénégal 2026 ; zone équipe à compléter ; accroche « NO EVIDENCE, NO ANSWER ».
- **Illustration :** motif minimal document → relation → preuve.
- **À récupérer :** noms, rôles et logos autorisés. Ne pas inventer les membres.

## 2 — Le problème et notre réponse

- **Message principal :** une réponse juridique doit permettre de retrouver et contrôler ses fondements.
- **Contenu :** accès aux textes et versions ; difficulté à suivre exceptions et renvois ; réponses d’IA sans sources faciles à contrôler. Puis réponse proposée : question → recherche → relations disponibles → dossier de preuves → réponse sourcée.
- **Illustration :** problème à gauche, pipeline court à droite.
- **Prudence :** décrire un besoin, sans statistique ou promesse d’impact non mesurée.

## 3 — Corpus et périmètre réel

- **Message principal :** la transparence sur les sources est une fonction centrale ; le corpus de démonstration est fictif.
- **Contenu :** dans le dépôt : 8 articles D1–D8 et 4 relations de démo, marqués fictifs ; aucun texte officiel en `data/processed/`. Les références au Code du travail, au Code de la sécurité sociale, à la CCNI et à l’ancien Code 1997 sont absentes comme fichiers/données. DGTSS, Archives nationales et OIT/NATLEX sont des pistes, pas des sources intégrées.
- **Illustration :** deux colonnes « présent dans la démo » / « à intégrer », badge DÉMO très visible.
- **À récupérer :** inventaire et fichiers des textes officiels si l’équipe les possède hors dépôt. Ne pas affirmer leur version ou applicabilité.

## 4 — Architecture réellement livrée

- **Message principal :** le code sépare la recherche et la présentation des preuves de la génération plus lente.
- **Contenu :** JSON/JSONL → BM25 (embeddings/RRF optionnels) → adaptateur de relations → Evidence Pack → affichage des preuves et du graphe → LLM compatible OpenAI ou extraits exacts → contrôle des citations. L’interface montre les preuves avant de lancer la réponse LLM. Mentionner `scripts/warmup.py` comme outil de préparation du cache.
- **Illustration :** flux principal en trait plein ; PDF/extraction/segmentation et Neo4j/Cypher en pointillés, marqués « à intégrer ».
- **Prudence :** aucun PyMuPDF, FAISS, schéma/Cypher Neo4j ou modèle Muse Glimmer opérationnel n’est établi par le dépôt.

## 5 — Graphe et garde-fous

- **Message principal :** les relations enrichissent le dossier, et les réponses restent rattachées aux preuves disponibles.
- **Contenu :** types reconnus par le code : `REFERENCES`, `EXCEPTS`, `COMPLEMENTS`, `AMENDS`, `REPEALS`. Exemple fictif D5 — `EXCEPTS` → D4. Sans article pertinent, pas d’appel LLM ; les citations proposées sont comparées au texte ; sans LLM ou sans citation vérifiable, affichage d’extraits. Le statut incertain d’un texte va dans les limites, tandis que l’insuffisance des preuves concerne la possibilité de répondre.
- **Illustration :** petit graphe D5–D4 avec badge « relation fictive » et décision « preuves suffisantes ? ».
- **Prudence :** pas de base Neo4j ou de relation réelle livrée ; contrôle littéral d’une citation ≠ validation du droit ou de son actualité.

## 6 — Démonstration

- **Message principal :** montrer le flux de l’interface sur une question couverte par la fixture, sans faire passer le résultat pour du droit réel.
- **Contenu :** « Dans quels cas un préavis peut-il ne pas être exigé ? » → article fictif D5 et relation de démonstration vers D4. Les preuves et le graphe sont visibles avant la réponse IA. Si aucun LLM n’est configuré, l’application affiche les extraits exacts. `scripts/warmup.py` peut vérifier l’API, préchauffer le cache et classer les questions, mais aucun résultat d’exécution n’est fourni.
- **Illustration :** grande capture réelle de l’application avec bannière DÉMO, preuve D5 et relation D5–D4. Si aucune capture n’est fournie, garder un cadre « Capture à insérer ».
- **À récupérer :** capture réelle ; sortie réelle du warmup seulement si l’équipe veut montrer ses verdicts. `PRÊT` signifie prêt selon des règles techniques, pas validé juridiquement.

## 7 — Valeur, limites et conclusion

- **Message principal :** rendre visible le lien entre question, preuve, relation et réponse, puis construire la fiabilité par les sources et l’évaluation.
- **Contenu :** différenciation conceptuelle par la provenance, les liens et les citations contrôlées ; limites actuelles : corpus fictif, pas d’ingestion PDF ni Neo4j implémenté, aucune mesure d’évaluation ; prochaines étapes : intégrer/versionner des textes officiels, construire un graphe vérifié, évaluer avec questions annotées et revue juridique. Conclure par « NO EVIDENCE, NO ANSWER ».
- **Illustration :** mini-feuille de route « Sources → Graphe vérifié → Évaluation ».
- **Prudence :** aucune supériorité comparative, performance ou échéance à annoncer sans données.
- **À récupérer :** priorités d’équipe, contact éventuel.

## Règles de cohérence

- Ne jamais montrer D1–D8 ou leurs relations sans la mention « données fictives de démonstration ».
- Ne pas dire « Neo4j intégré », « PDFs ingérés », « Code du travail 2026 dans la base » ou « Muse Glimmer opérationnel » sans preuve externe vérifiable.
- Ne pas inventer de métrique, résultat de test, statut de warmup, citation juridique, nom d’équipe ou capture.
- Une capture d’interface montre le fonctionnement du prototype, pas la validité juridique de ses données.
