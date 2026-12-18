#!/usr/bin/env bash
# Lance la présentation : compile l'interface puis démarre l'API qui la sert.
#   ./start.sh            -> interface web-ui (Adama)  : http://localhost:8000
#   UI=web ./start.sh     -> interface web/ (secours)  : http://localhost:8000
set -euo pipefail
cd "$(dirname "$0")"
PORT="${PORT:-8000}"
UI="${UI:-web-ui}"

case "$UI" in
  web-ui) DIR=web-ui; APP=api.main:app ;;
  web)    DIR=web;    APP=api.server:app ;;
  *) echo "UI inconnue : $UI (web-ui ou web)"; exit 1 ;;
esac

if [ ! -d .venv ]; then
  echo "→ Création de l'environnement Python"; python3 -m venv .venv
  .venv/bin/pip install -q -r requirements.txt
fi
if [ ! -d "$DIR/node_modules" ]; then
  echo "→ Installation des dépendances de $DIR"; (cd "$DIR" && npm ci --silent)
fi
echo "→ Compilation de l'interface $DIR"; (cd "$DIR" && npm run build --silent >/dev/null)
echo "→ Legal Evidence Graph ($DIR) : http://localhost:$PORT"
exec .venv/bin/uvicorn "$APP" --host 127.0.0.1 --port "$PORT"
