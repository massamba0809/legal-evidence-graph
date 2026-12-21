# Prompt Claude Code — vidéo de présentation Legal Evidence Graph

> À copier dans Claude Code depuis la racine du dépôt. La vidéo doit être créée par Claude Code à partir de l’application et des ressources locales ; l’équipe n’a pas à enregistrer les clips manuellement.

```text
Tu es monteur vidéo et motion designer spécialisé dans les démonstrations de produits numériques et les hackathons IA. Travaille dans le dépôt Legal Evidence Graph ouvert dans VS Code et livre une vidéo de présentation en français pour le jury d’IndabaX Sénégal 2026.

## Mission et autonomie

Réalise le travail jusqu’aux fichiers exportés. Ne génère pas et n’ajoute pas de voix off ni de musique : livre une vidéo silencieuse, compréhensible grâce aux sous-titres français. Ne te limite pas à un storyboard ou à des instructions pour l’équipe. La vidéo doit durer moins de 3 minutes : vise 2 min 45 à 2 min 55 pour garder une marge. Trois minutes est une limite stricte, générique et carton final compris.

N’attends pas que l’utilisateur enregistre les six clips cités dans une ancienne version de ce brief : ils ne sont pas présents dans le dépôt. Démarre l’interface disponible, pilote-la avec l’automatisation navigateur installée (Playwright si possible), et enregistre toi-même des séquences authentiques de l’application. Les captures d’écran existantes sont des plans de secours ou des inserts, pas des séquences vidéo.

N’interromps pas le travail pour demander une préférence facultative. Pour les noms manquants, utilise « L’équipe Legal Evidence Graph » ou omets les noms. Demande une intervention uniquement si un obstacle réel empêche de produire un livrable honnête et ne peut pas être résolu avec les ressources locales. N’appelle pas de service externe payant et n’envoie ni captures, ni textes juridiques, ni clés à un service tiers.

Ne modifie pas le fonctionnement de l’application, son corpus, ses paramètres `.env` ou ses règles de sécurité pour fabriquer une meilleure scène. Les scripts temporaires de capture, le montage et les livrables doivent rester dans `artifacts/video/`.

## Vérifier l’application avant de filmer

1. Inspecte `web-ui/`, `api/main.py`, `web-ui/docs/screenshots/`, `web-ui/src/mocks/health.json`, `web-ui/LIMITES.md` et `data/documents/sources.json`.
2. Utilise l’interface React `web-ui/` (lancement prévu par `./start.sh`), pas l’ancienne interface Streamlit, sauf si la version React ne peut réellement pas démarrer.
3. Réutilise un serveur local seulement après avoir vérifié qu’il s’agit de cette application. Sinon lance le projet et vérifie son statut avec l’endpoint de santé. Ne montre jamais de terminal, console, adresse contenant un secret, fichier `.env`, clé API ou identifiant personnel.
4. Enregistre le vrai navigateur à l’écran en 1920×1080, 30 i/s, avec Playwright vidéo ou un outil local déjà disponible. Interagis avec les contrôles normaux de l’interface : sélection du profil, saisie de question, ouverture d’article/PDF, navigation dans le graphe. Pas de fausse interface HTML, d’injection de texte par-dessus l’interface pour simuler une réponse, ni de clics qui n’ont pas réellement lieu.
5. Vérifie si l’application tourne en ligne ou en mode hors ligne, si le LLM est réellement configuré, si Neo4j répond et si la protection de sécurité est active. Le mode hors ligne rejoue des réponses enregistrées : il est utilisable pour montrer l’interface, mais son bandeau doit rester visible et le plan ne doit pas être raconté comme un appel live au modèle.
6. Le snapshot de santé versionné indique LLM non configuré, Neo4j indisponible avec secours JSON, protection restreinte. C’est un instantané de développement, pas nécessairement le statut courant : vérifie le serveur actif au tournage. Si le LLM n’est pas effectivement disponible, montre honnêtement les extraits exacts, sans dire qu’une réponse IA vient d’être générée. Si les garde-fous sont restreints ou indisponibles, ne prétends pas qu’une injection est bloquée et n’invente pas de scène de blocage.
7. La dictée vocale dépend de la Web Speech API de Chrome/Edge et n’a pas été testée avec une vraie voix dans l’environnement documenté. Utilise la saisie clavier pour la démonstration. Ne la présente comme opérationnelle que si tu peux la tester réellement, sans envoyer de données à un service vocal externe.

Si l’API réelle ne peut pas être lancée, tu peux tourner avec `cd web-ui && npm run dev:offline` et les réponses enregistrées dans `web-ui/src/mocks/`. L’indicateur hors ligne doit rester visible ; précise dans la vidéo ou les notes qu’il s’agit de réponses enregistrées. Ne dis pas que Neo4j ou le LLM a répondu en direct.

## Faits présents dans le dépôt

- Nom : Legal Evidence Graph. Sous-titre : « Recherche juridique en droit du travail ».
- Principe : « Pas de preuve, pas de réponse » / « No evidence, no answer ».
- L’interface propose un profil simple pour le grand public et un profil expert pour les agents du ministère du Travail.
- Le corpus traité contient 1 426 articles répartis dans 6 documents et 382 relations entre articles extraites dans les fichiers JSON. Une pièce est un décret de la DGCAF sans rapport direct avec le droit du travail : ne présente pas les six documents comme six textes de droit du travail.
- Sur ces 382 relations, les données enregistrent des statuts d’extraction `verified` ou `to_verify`. « Verified » décrit le statut technique de la relation dans le corpus ; ce n’est pas une validation par un juriste. Ne dis jamais que les 382 liens sont tous vérifiés.
- Des PDF textuels et des scans sont présents. `ingestion/pdf_extractor.py` et le registre de provenance indiquent que certains scans passent par OCR Tesseract. Le texte OCR peut contenir des erreurs et les documents signalent que certains passages doivent être relus sur le PDF.
- L’exemple d’interface préenregistré pour « Quelle est la durée légale du travail par semaine ? » retrouve notamment l’article 241, page 66, ainsi que des résultats de plusieurs documents. Le statut des documents concernés demeure à vérifier. Présente l’écran comme une recherche avec sources et réserves, pas comme un conseil juridique ni une affirmation certifiée sur le droit applicable.
- L’interface peut signaler le Code du travail de 1997 comme « possiblement abrogé » et demander vérification. La relation vers l’article 462 du document OCR 2026 est `to_verify`, le PDF 2026 n’est pas une édition du Journal officiel, son URL d’origine manque et le registre signale un conflit de numéro de loi avec le Code de la sécurité sociale. Ne tranche pas cette question dans la narration : dis seulement que l’application signale un statut à vérifier.
- La question de démonstration du graphe « Quelles dispositions encadrent la rupture du contrat de travail et quelles autres dispositions doivent être consultées ? » affiche des articles liés, dont un chemin `art. 166 → renvoie à → art. 149`. Certaines relations sont marquées à vérifier.
- Le bouton « Voir dans le texte » ouvre le document source à la page associée (l’exemple enregistré montre l’article 241 à la page 66). N’appelle pas ce PDF « officiel » : la provenance de certains documents est non officielle ou inconnue.
- La question hors corpus « Quel est le taux de TVA ? » a une fixture de réponse refusée avec l’alerte « AUCUNE PREUVE DANS LE CORPUS ».
- Le code de sécurité prend en charge la détection et le blocage gradué d’instructions malveillantes quand ses services sont configurés ; les tests couvrent ces règles. Les ressources locales documentent une protection restreinte quand le classifieur est indisponible. La démonstration d’une injection bloquée est conditionnelle à un blocage réellement observé dans l’interface au moment de filmer.

## Scénario vidéo (moins de 3 minutes)

Construis des intertitres et sous-titres français naturels, clairs et chaleureux, sans jargon. Garde cette progression, en ajustant les secondes au montage final :

| Segment indicatif | Contenu et image |
|---|---|
| 0:00–0:15 | Accroche : une réponse juridique d’IA sans preuve est difficile à contrôler. Typographie sobre et motif de liens ; aucune fausse interface. |
| 0:15–0:35 | Présenter Legal Evidence Graph et ses profils simple/expert. Filmer l’accueil réel, logo de l’application et devise. |
| 0:35–1:15 | Saisir la question sur la durée hebdomadaire du travail. Montrer le dossier d’articles et la page source AVANT la synthèse ; rapprocher l’article 241/page 66 et le badge de statut à vérifier. Ne pas affirmer que ce texte est actuellement applicable. |
| 1:15–1:38 | Cliquer « Voir dans le texte », montrer le PDF source à la page concernée, puis revenir à la réponse. Dire « document source » et « page », pas « PDF officiel ». |
| 1:38–2:03 | Montrer le graphe et les dispositions liées à la rupture, notamment le lien art. 166 → art. 149, en gardant visible qu’il existe des relations à vérifier. |
| 2:03–2:24 | Saisir la question hors corpus sur la TVA et montrer le refus « AUCUNE PREUVE DANS LE CORPUS ». N’ajouter une scène d’injection bloquée que si le contrôle est actif et si le vrai message de blocage est observé ; sinon omettre cette affirmation. |
| 2:24–2:45 | Faire apparaître les chiffres 6 documents, 1 426 articles, 382 relations détectées. Ajouter une note lisible : « Relations extraites automatiquement ; certaines restent à vérifier. Un document est hors périmètre droit du travail. » |
| 2:45–2:55 | Carton final : logo, Legal Evidence Graph, IndabaX Sénégal 2026, « L’équipe Legal Evidence Graph », « Information juridique — pas un conseil juridique ». Le carton reste lisible au moins 3 secondes. |

Durée finale absolue : 180 secondes maximum. Vise environ 170–175 secondes. Coupe les temps morts ; toute accélération de séquence est indiquée « accéléré ».

## Captures et ressources visuelles disponibles

- Captures desktop présentes dans `web-ui/docs/screenshots/desktop/` : entrée animée, accueil, recherche en cours, réponse avec alerte, base juridique, PDF page 66, graphe, refus hors corpus, design system. Captures mobile/tablette également disponibles.
- **Aucun fichier vidéo `.mp4`/`.mov` préenregistré n’est présent dans le dépôt.** Fais une capture navigateur authentique ; utilise les screenshots comme inserts seulement si nécessaire.
- Logo : `web-ui/public/favicon.svg` (pictogramme de documents reliés, pas un emblème officiel).
- Photos et licences : `web-ui/public/images/` et `web-ui/public/images/CREDITS.md`. Ce sont des photos Unsplash/Pexels ; les personnes représentées ne doivent pas être associées à un litige, une plainte ou une situation de travail. Évite-les si elles n’apportent rien au récit.
- Polices Source Sans 3 et Source Serif 4 installées comme dépendances front-end ; privilégie ces versions locales.
- Il n’y a pas de voix off ni de musique à produire. N’installe, ne télécharge et n’appelle aucun outil ou service de synthèse vocale ou de musique.

## Direction artistique et accessibilité

- Style institutionnel, moderne, humain et sobre, inspiré de l’interface réelle.
- Palette : vert profond `#0B5D3B`, ivoire `#FBF8F1`, sable `#F3ECDD`, bleu nuit `#13213C` ; rouge `#B42318` réservé aux alertes.
- Motif discret de nœuds et traits fins. Pas de violet néon, robot, cerveau lumineux, étincelles ou drapeaux/emblèmes institutionnels.
- Mouvements lents et précis : zooms doux, recadrages propres, fondus courts. Pas de flèches clignotantes.
- Sous-titres français incrustés et livrés en `.srt`, synchronisés, deux lignes maximum, contraste élevé, marges de sécurité 5 %. Les textes importants restent assez longtemps pour être lus.
- Ne dessine pas de nouvelle interface et ne modifie pas les captures pour changer leurs contenus/statuts. Le produit doit apparaître par l’application enregistrée et les captures réellement présentes.

## Règles de vérité

- N’invente aucune réponse, relation, citation de loi, mesure, source, capture, équipe ou résultat de test.
- N’utilise jamais « garanti », « certifié », « 100 % fiable », « conforme à la loi » ou « remplace un avocat ».
- Dis « possiblement abrogé » ou « statut à vérifier », jamais « abrogé » comme conclusion juridique. Ne cite pas le numéro de loi 2026-19 comme certain pour le Code du travail.
- Ne dis pas que toutes les citations sont une validation de la réponse : le contrôle logiciel vérifie la présence de la citation dans le texte (avec normalisation), pas la justesse de l’interprétation ni le statut actuel du texte.
- Ne dis pas que le LLM, Neo4j, la dictée vocale ou les protections de prompt fonctionnent en direct sans confirmation par le statut et la séquence réellement filmés.
- Masque toutes les clés, URL internes, adresses de serveur, terminaux, erreurs techniques et données personnelles.
- Termine par : « Information juridique — pas un conseil juridique ».

## Livrables à créer

Dans `artifacts/video/`, livre :

1. `legal-evidence-graph-indabax.mp4` — H.264, 1920×1080, 30 i/s, vidéo silencieuse, durée ≤ 180 s.
2. `legal-evidence-graph-indabax.srt` — sous-titres français synchronisés avec les scènes.
4. `thumbnail.png` — 1280×720, basée sur une capture réelle, sans fausse alerte ni affirmation juridique.
4. `script-et-sources.md` — textes à l’écran et minutage, sources des images et licences, scènes en mode réel ou hors ligne, éventuelles limites (ex. garde-fou non démontré).
5. Conserve les scripts nécessaires à la capture/rendu dans `artifacts/video/`, de façon à pouvoir régénérer la vidéo.

## Contrôle final

- Mesure la durée du fichier exporté et confirme qu’elle reste sous 180 secondes.
- Vérifie que le MP4 est silencieux et que l’essentiel reste compréhensible grâce aux sous-titres.
- Vérifie chaque passage de l’application contre la séquence réellement enregistrée ; vérifie que le mode hors ligne est signalé si utilisé.
- Confirme qu’aucune vidéo live ne prétend montrer une réponse LLM, une injection bloquée, une relation ou un statut qui n’a pas été observé.
- Contrôle la lisibilité, la mention juridique finale, les crédits/licences et l’absence de clés/serveurs.
- Termine en indiquant les chemins des livrables, leur durée, le mode réel/hors ligne utilisé et toute limite que l’équipe doit connaître. Ne demande pas une validation de principe avant d’avoir produit les fichiers.
```
