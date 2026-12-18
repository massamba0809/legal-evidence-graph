#!/usr/bin/env bash
# Lance la présentation : compile l'interface React puis démarre l'API qui la sert.
#   ./start.sh            -> http://localhost:8000
set -euo pipefail
cd "$(dirname "$0")"
PORT="${PORT:-8000}"
if [ ! -d .venv ]; then
  echo "→ Création de l'environnement Python"; python3 -m venv .venv
  .venv/bin/pip install -q -r requirements.txt
fi
if [ ! -d web/node_modules ]; then
  echo "→ Installation des dépendances web"; (cd web && npm install --silent)
fi
echo "→ Compilation de l'interface React"; (cd web && npm run build --silent >/dev/null)
echo "→ Legal Evidence Graph : http://localhost:$PORT"
exec .venv/bin/uvicorn api.server:app --host 127.0.0.1 --port "$PORT"
