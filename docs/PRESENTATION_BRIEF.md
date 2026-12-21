# Dossier de présentation — Legal Evidence Graph

## Objet et périmètre de l’audit

Ce dossier décrit l’état du dépôt audité pour préparer une présentation de hackathon. Il s’appuie sur les fichiers présents dans le dépôt (`README.md`, code Python, données, configuration et tests). Il ne certifie pas la validité juridique des références évoquées par l’équipe et ne transforme pas les éléments prévus en fonctions livrées.

**État du dépôt audité après les commits `542594c` et `17edb92` :** application Streamlit et pipeline de recherche/provenance implémentés ; corpus juridique officiel absent ; intégration Neo4j prévue par adaptateur, mais module de graphe externe absent du dépôt. Les seules données chargées par défaut sont des données explicitement fictives de démonstration. L’interface affiche désormais les preuves et relations avant de lancer la génération de réponse, et un script de préchauffage du cache est disponible.

## Présentation générale

**LEGAL EVIDENCE GRAPH** est un prototype d’assistant d’information juridique orienté droit du travail sénégalais. Il illustre un parcours de question-réponse fondé sur des articles retrouvés, leurs métadonnées et leurs relations. L’interface rend visibles les preuves, les citations, les limites et une trace des étapes.

Principe produit : **NO EVIDENCE, NO ANSWER.** Si aucun article n’est retrouvé, le générateur ne sollicite pas le LLM et renvoie un refus explicite. Sans LLM configuré, le prototype peut afficher les extraits exacts des articles retrouvés sans les interpréter.

## Problématique et objectifs

Le projet vise à rendre une recherche juridique plus explicable qu’une réponse générée sans sources visibles : retrouver des dispositions, explorer des liens entre articles, rassembler un dossier de preuves et montrer les fondements proposés ainsi que les avertissements.

Dans le dépôt actuel, ces objectifs sont implémentés au niveau du pipeline applicatif sur un contrat de données JSON/JSONL. L’import des textes PDF et l’alimentation réelle du graphe ne sont pas fournis ici.

## État fonctionnel vérifié dans le code

| État | Éléments |
|---|---|
| Implémenté dans ce dépôt | Chargement de fichiers JSON/JSONL suivant un schéma d’articles ; sélection automatique du corpus préparé s’il contient des articles, sinon du corpus de démonstration ; recherche BM25 en français ; recherche hybride optionnelle avec embeddings et fusion RRF ; assemblage et dédoublonnage des preuves ; adaptation des résultats d’un éventuel module `graph/` ; relations de démonstration séparées du corpus réel ; génération via API compatible OpenAI si configurée ; validation littérale des citations ; mode extraits sans LLM ; refus sans preuve suffisante ; interface Streamlit, graphe Plotly et trace d’exécution ; pipeline scindé en récupération des preuves puis génération ; affichage des preuves et du graphe avant la réponse potentiellement lente ; script `scripts/warmup.py` pour vérifier la disponibilité du LLM, lancer des questions et préchauffer le cache. |
| Partiel / conditionnel | Recherche sémantique : le code existe, mais nécessite un backend d’API configuré ou les dépendances/modèle locaux optionnels. Neo4j : l’adaptateur importe `retrieve_related` et/ou `get_references` depuis un module externe candidat ; aucun de ces modules n’est présent dans le dépôt audité. Génération LLM : client compatible OpenAI présent, mais clés/modèle et disponibilité réseau doivent être configurés dans l’environnement. |
| Absent du dépôt | Extraction PDF avec PyMuPDF ; segmentation automatique en articles ; pipeline ETL ou script d’ingestion ; authentification/connexion Neo4j et modèle de graphe ; schéma ou requêtes Cypher ; relations `CONTAINS` implémentées ; index FAISS ; corpus légal réel ; Docker/Docker Compose ; captures d’écran versionnées ; rapport de résultats d’évaluation. |

### Technologies réellement présentes

- Python ; Streamlit pour l’application web.
- `rank-bm25` pour le classement lexical, avec normalisation des accents, mots vides français et racinisation légère maison.
- Plotly pour visualiser les relations affichées ; la disposition est construite en Python.
- NumPy et client `openai` pour les embeddings distants ou la génération via API compatible OpenAI.
- `sentence-transformers` est une dépendance **optionnelle** du fichier `requirements-embeddings.txt`, pas une dépendance de base.
- `pytest` et `streamlit.testing` dans les dépendances/tests.
- `scripts/warmup.py` utilise `argparse` et `ThreadPoolExecutor` pour vérifier l’API et traiter plusieurs questions en parallèle ; le cache LLM est écrit de façon atomique et protégé contre les écritures concurrentes.
- Aucun package PyMuPDF, Neo4j driver, FAISS ou PyVis déclaré dans les dépendances du dépôt.

## Corpus documentaire réellement présent

Le répertoire `data/processed/` ne contient qu’un `.gitkeep` : aucun article juridique réel n’est livré dans le dépôt audité. Les huit articles de `data/demo/demo_articles.json` sont balisés comme fictifs, ont des identifiants `D1` à `D8`, des URL `demo://` et un avertissement qui interdit de les utiliser comme sources juridiques. Ils abordent des thèmes tels que les obligations de l’employeur, le licenciement, le préavis et les congés, mais **ne reproduisent pas le Code du travail sénégalais**.

Le fichier `data/demo/demo_relations.json` contient quatre relations de démonstration :

- `D3 REFERENCES D4` ;
- `D5 EXCEPTS D4` ;
- `D7 COMPLEMENTS D6` ;
- `D8 COMPLEMENTS D4`.

Ces relations sont elles aussi signalées comme fictives. Elles ne sont utilisées qu’avec le corpus de démonstration. Si un corpus réel est chargé sans module de graphe, le code n’invente pas de relations pour le remplacer.

### Références mentionnées par l’équipe, mais absentes du corpus

Les références suivantes figurent dans le brief transmis à l’assistant, pas dans les données du dépôt :

- Loi n° 2026-18 du 3 septembre 2026, présentée comme Code du travail ;
- Loi n° 2026-19 du 3 septembre 2026, présentée comme Code de la sécurité sociale ;
- Convention collective nationale interprofessionnelle (CCNI), référence annoncée au JO n° 7414 du 10 avril 2021 ;
- ancien Code du travail, loi n° 97-17 du 1er décembre 1997.

Le dépôt ne contient ni les PDF, ni des extractions de ces textes, ni leurs métadonnées. Il ne permet donc pas d’établir leur présence, leur exploitation, leur version ou leur applicabilité actuelle. Les sites DGTSS (lois et conventions), Archives nationales et OIT/NATLEX sont des sources envisagées dans le brief, mais aucune ingestion ni référence à ces sites n’est configurée dans le code ou les données présents.

## Architecture réellement implémentée

```text
Question saisie dans Streamlit
        ↓
Chargement des articles JSON/JSONL
(data/processed si renseigné, sinon data/demo)
        ↓
Recherche BM25 ─────────────── Embeddings optionnels (API ou local)
        │                                  ↓
        └────────────────────── Fusion RRF si backend disponible
                           ↓
Adaptateur de graphe : import d’un module externe éventuel
  └─ à défaut : relations fictives uniquement sur le corpus demo
                           ↓
Evidence Pack : articles retrouvés/liés, texte original, pages, sources,
               statuts, relations, avertissements et suffisance
                           ↓
Phase 1 : preuves, relations et trace de recherche affichées dans Streamlit
                           ↓
Phase 2 : générateur API OpenAI-compatible, sinon extraits exacts
          Aucun article retrouvé → aucun appel LLM / refus
                           ↓
Validation des citations contre le texte fourni
                           ↓
Streamlit complète réponse, trace et limites
```

**À ne pas dessiner comme déjà livré :** une flèche PDF → PyMuPDF → segmentation ; une base Neo4j réellement alimentée ; ou un modèle Muse Glimmer opérationnel. Ces composants ne sont pas embarqués/configurés dans le dépôt. Le code générique accepte un endpoint compatible OpenAI ; le nom « Muse Glimmer » n’apparaît que comme commentaire de délai dans la configuration. Il n’y a dans le dépôt ni preuve d’une clé configurée, ni identifiant de modèle effectif, ni résultat d’un appel au modèle.

## Fonctionnement détaillé

1. `retrieval/search.py` charge les articles du mode choisi (`auto`, `processed` ou `demo`) avec les métadonnées attendues : identifiants document/article, numéro, contenu, page PDF, URL source, titre, type et statut.
2. La recherche BM25 normalise les accents et la ponctuation, retire des mots vides, applique une racinisation légère, filtre les résultats sans terme commun et applique des seuils configurables. Les scores expriment une proximité lexicale, pas une validité juridique.
3. `retrieval/hybrid.py` peut fusionner les rangs BM25 et sémantiques (RRF). Les articles trouvés seulement par similarité sont soumis à un seuil plus strict. Sans embeddings disponibles, le parcours retombe sur BM25.
4. `services/graph_adapter.py` tente de charger les fonctions `retrieve_related`/`get_references` d’un module Python externe. Il normalise plusieurs formes de sortie et marque les liens non vérifiés. Si ce module manque, il prend les relations fictives uniquement pour le corpus demo.
5. `services/evidence_builder.py` conserve le contenu original, dédoublonne les articles, distingue les articles retrouvés des articles liés, construit les extraits et avertissements, puis estime la suffisance selon `MIN_EVIDENCE`.
6. `generation/answer_generator.py` n’appelle le LLM que si les preuves sont suffisantes et la configuration présente. Les citations du LLM doivent être des sous-chaînes du texte source (espaces normalisés). Si aucune citation n’est vérifiable, le texte généré est remplacé par le mode extraits. Sans preuve retrouvée, la sortie est le refus « NO EVIDENCE, NO ANSWER ». Le prompt distingue désormais l’insuffisance des preuves (le sujet ne peut pas être répondu) d’une réserve sur le statut ou l’applicabilité d’un texte, qui doit être signalée dans les limites. Une insuffisance déclarée par le modèle est aussi remontée comme signal au script de warmup.
7. `services/pipeline.py` sépare maintenant `run_retrieval` (chargement, recherche, relations, preuves) et `run_generation` (LLM, extraits ou refus). `run_pipeline` conserve l’orchestration complète pour les usages non interactifs.
8. `app.py` affiche les preuves, le graphe et la trace de recherche avant de commencer la génération ; l’emplacement de réponse et la trace indiquent ensuite que la génération est en cours. Les questions d’exemple proviennent de `settings.DEMO_QUESTIONS` et ne sont proposées que si le corpus les couvre.
9. `scripts/warmup.py` prend les questions configurées, des arguments directs ou un fichier texte ; vérifie l’accès à l’API et la présence du modèle ; exécute les questions en parallèle (deux workers par défaut) ; puis attribue un verdict `PRÊT`, `À REVOIR`, `REFUS`, `DÉGRADÉ` ou `ERREUR`. Il préchauffe le cache en appelant le pipeline et renvoie un code de sortie non nul si toutes les questions ne sont pas prêtes.

Le préchauffage est un outil de préparation, pas une validation juridique ni un résultat d’évaluation. Il faut le relancer après tout changement de corpus, relations ou prompt. Le cache est fondé sur le modèle, le prompt, la question et les preuves exactes ; le code utilise un verrou et un remplacement atomique lors de l’écriture. La concurrence de l’outil ne constitue pas une mesure de débit ou de latence.

## Graphe de connaissances : portée actuelle

Les types de relations reconnus par l’adaptateur et stylés par la visualisation sont `REFERENCES`, `EXCEPTS`, `COMPLEMENTS`, `AMENDS` et `REPEALS`. Le dépôt ne déclare pas de nœuds `Document`, `Article` ou `Thème` dans Neo4j, ne crée pas de graphe et ne contient pas de requête Cypher. `CONTAINS` n’est pas dans les relations prises en charge. Ces noms peuvent être présentés comme **modèle cible à réaliser**, jamais comme un graphe Neo4j déployé.

Dans l’application actuelle, le graphe Plotly peut visualiser les quatre relations du jeu fictif ou les relations remontées par un adaptateur externe fourni ultérieurement. La source des relations est indiquée dans l’interface.

## Résultats et démonstration disponibles

Le dépôt inclut huit tests de fumée dans `tests/test_smoke.py`. Ils décrivent les comportements attendus sur le corpus fictif : question sur l’absence de préavis donnant le résultat D5 ; lien `EXCEPTS` entre D5 et D4 ; conservation du texte et des métadonnées ; refus sur une question hors corpus ; mode extraits sans LLM ; rejet de citations inventées dans un test où l’appel modèle est simulé ; démarrage UI via `AppTest` ; garde-fou de la recherche sémantique. Les derniers commits ne livrent pas de rapport d’exécution des tests. **Aucun rapport de tests ni de préchauffage n’est versionné ; cet audit documentaire n’a pas lancé ces commandes.** Ne pas annoncer un taux de réussite ni un nombre de questions prêtes.

Exemple de démonstration fidèle au code de test :

> Question : « Dans quels cas un préavis peut-il ne pas être exigé ? »
>
> Résultat attendu dans la fixture : extrait fictif de l’article D5, relié à D4 par `EXCEPTS` ; avertissement visible indiquant que corpus et relation sont de démonstration ; sortie en mode extraits si aucun LLM n’est configuré.

Ce scénario démontre le parcours technique et les garde-fous, pas une réponse juridique valide. Le texte D5 est explicitement fictif.

### Captures et éléments visuels

Aucun fichier image, PDF, vidéo ou capture de l’application n’est présent dans le dépôt. L’interface elle-même est disponible via `streamlit run app.py` (environnement Python et dépendances installés). La version courante peut montrer les preuves et le graphe pendant que le LLM prépare la réponse. Pour le PowerPoint, récupérer une capture réelle de l’écran de démonstration montrant le bandeau « Corpus de démonstration », les preuves, le lien D5–D4 et, si possible, l’état de réponse en cours ou la réponse en mode extraits. Conserver les libellés « DÉMO — non officiel » dans l’image.

## Limites et risques de présentation

- Pas de documents officiels intégrés : le prototype ne peut pas répondre aujourd’hui de façon probante à une question de droit réel à partir de ce dépôt seul.
- Pas d’extraction PDF ni de segmentation automatique ; les données doivent déjà être structurées en JSON/JSONL.
- Pas de Neo4j, de Cypher, de schéma ou de vérification juridique des liens dans le dépôt.
- Les relations de démonstration sont fabriquées pour illustrer l’interface et ne sont pas des relations de droit établies.
- L’appel LLM dépend d’une configuration externe ; Muse Glimmer n’est pas démontré comme opérationnel ici.
- Les citations sont contrôlées comme sous-chaînes, mais cette vérification ne prouve ni l’exactitude de l’interprétation, ni l’actualité ou l’applicabilité du texte.
- Pas de mesures de qualité, latence, couverture, précision/rappel ou évaluation par juriste disponibles.
- Le script de warmup affiche des durées et des verdicts opérationnels par question, mais aucun résultat de warmup n’est versionné ; ces verdicts automatiques ne sont pas une validation juridique.
- Aucune capture d’écran existante dans le dépôt.

## Perspectives raisonnables

1. Acquérir les textes auprès de sources officielles, consigner la provenance, la date/version et les conditions d’usage.
2. Créer une ingestion documentée : extraction PDF, contrôle OCR si nécessaire, segmentation par article, pages et validation d’échantillons.
3. Définir et implémenter le schéma Neo4j et les requêtes Cypher ; tracer la source et le statut de validation de chaque relation.
4. Brancher l’adaptateur à cette implémentation et vérifier le comportement sur corpus réel.
5. Choisir les embeddings selon les ressources disponibles et comparer BM25 seul à la recherche hybride.
6. Évaluer le retrieval et les réponses avec un jeu de questions annoté, une revue juridique et des mesures reproductibles.
7. Traiter explicitement les versions, modifications et abrogations avant de revendiquer une applicabilité actuelle.

## Différenciation à mettre en avant

La valeur démontrable du MVP se situe dans l’assemblage : recherche lexicale (et sémantique optionnelle), récupération de relations, dossier de preuves avec provenance, distinction entre lien vérifié et non vérifié, citation contrôlée contre le texte et réponse de secours sans LLM. La comparaison avec un RAG classique doit rester conceptuelle : le dépôt ne comprend pas de benchmark comparatif.

## Informations à demander à l’équipe avant le PowerPoint final

- Nom de l’équipe, membres, rôles et éventuel mentor/partenaire à afficher.
- Confirmation des documents réellement acquis, versions exactes, URLs de téléchargement et autorisations ; fournir les fichiers source et leur extraction si disponibles hors dépôt.
- Confirmation de l’existence d’un dépôt `graph/` séparé ou d’un Neo4j réellement accessible ; fournir le schéma, les requêtes et une capture si oui.
- Configuration réelle du fournisseur/modèle LLM, notamment si Muse Glimmer 30B a effectivement été appelé ; fournir une réponse/capture reproductible et préciser le mode de déploiement.
- État d’exécution des huit tests et résultats CI ou locaux ; ne fournir que des sorties vérifiables.
- Sortie récente de `python scripts/warmup.py` après configuration réelle du LLM ; distinguer les verdicts techniques de toute validation juridique.
- Capture d’écran actuelle de la démo et scénario exact à utiliser devant le jury.
- Durée du pitch, langue, contraintes visuelles IndabaX et éventuel logo autorisé.
- Toute mesure évaluée par l’équipe, avec protocole et taille du jeu d’essai ; sinon ne pas afficher de chiffres.
