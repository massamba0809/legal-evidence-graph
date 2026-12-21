#!/usr/bin/env bash
# Mixage final : voix off + fond musical sous la voix, image copiée sans réencodage.
#
#   bash artifacts/video/mixage.sh
#
# Musique : « Inspired », Kevin MacLeod (incompetech.com), licence Creative Commons BY 4.0
# (https://creativecommons.org/licenses/by/4.0/). Le fichier est téléchargé s'il est absent.
# La musique est atténuée automatiquement quand la voix parle (sidechain), avec fondus d'entrée et de sortie.
set -euo pipefail
cd "$(dirname "$0")"

SRC=legal-evidence-graph-indabax-sans-voix.mp4   # vidéo d'origine (image de référence)
VOICE=voix-off.wav
MUSIC=musique/Inspired.mp3
OUT=legal-evidence-graph-indabax.mp4

mkdir -p musique
[ -f "$MUSIC" ] || curl -sL -o "$MUSIC" https://incompetech.com/music/royalty-free/mp3-royaltyfree/Inspired.mp3

DUR=$(ffprobe -v error -show_entries format=duration -of csv=p=0 "$SRC")
FADE_OUT=$(python3 -c "print(round($DUR - 4.5, 3))")
TMP=$(mktemp --suffix=.mp4)

ffmpeg -v error -y -i "$SRC" -i "$VOICE" -i "$MUSIC" -filter_complex "
  [1:a]aresample=48000,pan=stereo|c0=c0|c1=c0,asplit=2[voix][cle];
  [2:a]atrim=0:${DUR},asetpts=PTS-STARTPTS,aresample=48000,aformat=channel_layouts=stereo,
       volume=-15dB,afade=t=in:st=0:d=2,afade=t=out:st=${FADE_OUT}:d=4.5[fond];
  [fond][cle]sidechaincompress=threshold=0.02:ratio=8:attack=25:release=450:makeup=1[fond_duck];
  [voix][fond_duck]amix=inputs=2:normalize=0:duration=first,volume=-3dB,alimiter=limit=0.84:level=false[mix]" \
  -map 0:v:0 -map "[mix]" -c:v copy -c:a aac -b:a 192k -ar 48000 -ac 2 -t "$DUR" -movflags +faststart "$TMP"

mv "$TMP" "$OUT"
echo "Vidéo : $OUT ($(ffprobe -v error -show_entries format=duration -of csv=p=0 "$OUT") s)"
