# Prompt prêt à copier dans Claude

```text
Tu es un concepteur de présentations de hackathon et un spécialiste de la communication technique en IA/RAG. Crée un PowerPoint professionnel en français pour IndabaX Sénégal 2026 à partir du dossier `docs/PRESENTATION_BRIEF.md` et du plan `docs/PLAN_POWERPOINT.md` fournis en pièces jointes.

## Contexte et public

Projet : LEGAL EVIDENCE GRAPH, prototype d’assistant d’information juridique traçable, orienté droit du travail sénégalais.
Public : jury de hackathon IA, profils techniques et non techniques.
Objectif : présenter le problème, le prototype réellement développé, son pipeline, ses garde-fous, une démonstration honnête et ses prochaines étapes.
Format impératif : **7 diapositives maximum**, en français, pour environ 5 à 7 minutes. Respecte le plan en 7 slides ci-dessous. Ne crée pas de slide de titre ou d’annexe supplémentaire.

## Règle de vérité obligatoire

Le dépôt audité après les commits `542594c` et `17edb92` ne contient aucun texte juridique officiel dans `data/processed/`. Il contient huit articles D1–D8 et quatre relations explicitement fictifs, réservés à la démonstration. Le code d’adaptation Neo4j existe, mais aucun module Neo4j, schéma, fichier Cypher ou base de données n’est présent dans ce dépôt. Il n’y a pas d’extracteur PDF/PyMuPDF, d’index FAISS, de capture d’écran versionnée, de benchmark, ni de preuve que Muse Glimmer 30B ait été configuré ou appelé.

La version courante sépare la récupération/assemblage des preuves et la génération de réponse : l’interface affiche les preuves et le graphe avant de lancer la génération LLM. Le script `scripts/warmup.py` peut vérifier l’API et le modèle, lancer les questions de démonstration, préchauffer le cache et produire des verdicts techniques. Aucun résultat de warmup n’est fourni. Le verdict `PRÊT` n’est pas une validation juridique, une mesure de qualité ou une garantie d’exactitude.

Ne transforme aucun élément prévu, suggéré ou conditionnel en fonctionnalité livrée. N’invente aucune donnée, statistique, gain, citation de loi, validité juridique, sortie de modèle, résultat d’essai ou capture. Les références aux lois 2026, à la CCNI et à la loi 97-17 sont mentionnées par l’équipe mais ne sont pas présentes comme documents du dépôt ; n’affirme pas leur statut ou leur applicabilité. Toute slide montrant D5/D4 doit afficher lisiblement « Données fictives de démonstration — aucune valeur juridique ».

## Direction artistique

- Style sobre, professionnel, moderne et lisible en salle.
- Palette suggérée : bleu nuit `#0F1F3D`, or doux `#C9A227`, fond ivoire/blanc cassé.
- Une idée centrale par slide ; peu de texte, corps lisible et marges généreuses.
- Privilégier schémas vectoriels, cartes et flux simples. Ne fabrique ni capture d’écran ni fausse interface.
- Utiliser seulement les captures réelles jointes. Si aucune n’est fournie, laisser un cadre « Capture à insérer ».
- N’ajouter aucun logo institutionnel sans fichier autorisé.

## Plan obligatoire des 7 diapositives

1. **Couverture — LEGAL EVIDENCE GRAPH.** Sous-titre : « Assistant juridique intelligent et traçable pour le droit du travail sénégalais ». IndabaX Sénégal 2026, zone équipe à compléter et accroche « NO EVIDENCE, NO ANSWER ». Ne pas inventer de noms.

2. **Le problème et notre réponse.** Présenter l’accès aux textes et versions, le suivi des exceptions/liens et la difficulté de contrôler les réponses d’IA. Puis montrer : question → recherche → relations disponibles → dossier de preuves → réponse sourcée. Ne pas inventer de statistiques.

3. **Corpus et périmètre réel.** Montrer clairement : présent dans le dépôt = 8 articles fictifs D1–D8 et 4 relations fictives ; absent = textes officiels dans `data/processed/`. Les sources DGTSS, Archives nationales et OIT/NATLEX sont des pistes, pas des sources intégrées. Les lois 2026, CCNI et loi 97-17 sont citées par l’équipe mais pas fournies dans le dépôt. Utiliser un badge DÉMO bien visible.

4. **Architecture réellement livrée.** Schéma en deux phases : JSON/JSONL → BM25 (embeddings/RRF optionnels) → adaptateur de relations → Evidence Pack → preuves/graphe affichés → LLM compatible OpenAI ou extraits exacts → validation des citations. L’interface montre les preuves avant de lancer la réponse LLM. Mentionner `scripts/warmup.py` comme outil de préparation du cache. Mettre en pointillé « à intégrer » pour PDF/extraction/segmentation et Neo4j/Cypher. Ne pas présenter PyMuPDF, FAISS, Neo4j réel ou Muse Glimmer opérationnel comme livrés.

5. **Graphe et garde-fous.** Montrer les types reconnus (`REFERENCES`, `EXCEPTS`, `COMPLEMENTS`, `AMENDS`, `REPEALS`) et un mini-graphe fictif D5 — EXCEPTS → D4, clairement étiqueté démo. Expliquer : aucun article retrouvé → aucun appel LLM ; citations comparées au texte source ; sans LLM ou sans citation vérifiable → extraits exacts. Distinguer preuves incapables de répondre des réserves sur le statut d’un texte, qui sont des limites. Préciser qu’aucun graphe Neo4j n’est livré et que le contrôle d’une citation ne valide pas l’interprétation ni l’actualité juridique.

6. **Démonstration.** Question : « Dans quels cas un préavis peut-il ne pas être exigé ? » Résultat attendu dans la fixture de test : article fictif D5 relié à D4 par EXCEPTS ; mode extraits si le LLM n’est pas configuré. Montrer que les preuves et le graphe apparaissent avant la réponse IA. Réserver la capture réelle de l’application ; sinon laisser un cadre « Capture à insérer ». Mentionner que le warmup peut vérifier l’API, remplir le cache et classer les questions, mais n’afficher aucun verdict ou nombre sans sortie réelle. `PRÊT` est un statut technique, pas une validation juridique.

7. **Valeur, limites et conclusion.** Résumer l’apport visé : rendre inspectable le lien entre question, preuve, relation et réponse. Comparaison avec le RAG classique uniquement conceptuelle, sans prétendre à une supériorité mesurée. Indiquer les limites : corpus fictif, pas d’ingestion PDF ni de Neo4j implémenté, aucune mesure d’évaluation. Feuille de route courte : textes officiels versionnés → graphe vérifié → évaluation avec revue juridique. Conclure par « NO EVIDENCE, NO ANSWER » et l’ambition d’une assistance plus transparente adaptée au Sénégal.

## Schémas et images

- Architecture : composants présents en trait plein, à intégrer en pointillé.
- Mini-graphe D5–D4, explicitement fictif.
- Petit flux de garde-fous : preuves suffisantes ? réponse/extraits ou refus.
- Capture réelle de l’application seulement si elle est jointe ; aucune capture n’est versionnée dans le dépôt.

## Sortie attendue

Produis un PowerPoint éditable (.pptx) de **7 diapositives maximum**, avec notes orateur concises si possible. Fournis un PDF d’aperçu si l’outil le permet. Toute information inconnue (équipe, logos, capture, fournisseur/modèle réel, résultat de warmup) reste un emplacement à compléter ; ne l’invente pas. N’ajoute aucune diapositive annexe.
```
