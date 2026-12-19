# Crédits — vidéo de démonstration « Legal Evidence Graph » (1 minute)

Fichier : `Legal_Evidence_Graph_demo.mp4` (60 s, 1920 × 1080, 30 i/s, H.264) · vignette : `poster.jpg`.
Équipe : Massamba FALL SENE, Adama SECK, Samba Moussa DIOUF, Harouna MBAYE.
Hackathon Meta × Deep Learning IndabaX Sénégal 2026 (18 décembre 2026).

## Photographie

| Plan | Photo | Auteur | Source et licence |
|---|---|---|---|
| Le problème (5–15 s) | `web-ui/public/images/atelier-1920.webp` — atelier de sérigraphie, Dakar | Hello Massamba | [Unsplash](https://unsplash.com/photos/a-man-standing-next-to-a-machine-making-something-OV1lz3D5QMM) — [Licence Unsplash](https://unsplash.com/license) |

Le crédit est affiché à l'écran pendant tout le plan (« Photo : Hello Massamba / Unsplash »). La licence a été
vérifiée le 18 décembre 2026 (voir `web-ui/public/images/CREDITS.md`). La photo illustre le monde du travail ;
la personne visible n'est associée à aucune situation juridique.

La page d'accueil filmée de l'application contient aussi sa propre photo (`port-dakar`, Amaury Michaux / Pexels,
[Licence Pexels](https://www.pexels.com/license/)), dont le crédit est affiché par l'application.

## Musique et voix

Aucune musique et aucune voix. La vidéo se comprend sans le son : tout le message passe par les textes à l'écran.
Le fichier contient une piste audio AAC silencieuse, pour la compatibilité des lecteurs.

## Polices

Charte de la présentation : Calibri. Calibri n'étant pas installée sur la machine de montage (Linux), le rendu
utilise **Carlito** (Google, SIL Open Font License 1.1), dont les métriques sont identiques à celles de Calibri.

## Images de l'application

Toutes les séquences de produit sont de vraies captures de l'interface `web-ui`, servie par `npm run dev` et
l'API `api/main.py`, filmées le 18 décembre 2026 avec Playwright (`recordVideo`), avec de vrais clics, une
frappe au clavier lettre par lettre et un défilement doux. Les textes, halos et zooms sont ajoutés au montage,
par-dessus l'image. Aucune réponse n'est simulée. Le pictogramme du titre est l'icône de l'application
(`web-ui/public/favicon.svg`), pas un emblème officiel.

## Rejouer la vidéo

```bash
python -m uvicorn api.main:app --port 8000        # à la racine du dépôt
cd web-ui && npm run dev                           # http://localhost:5173
node docs/presentation/video/capture.mjs http://127.0.0.1:5173    # captures → raw/
node docs/presentation/video/montage.mjs                          # montage → mp4, poster, timeline.json
```
