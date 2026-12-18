"""Outils de test : lecture d'un flux Server-Sent Events et comparaison sans les durées."""
from __future__ import annotations

import json
from typing import Iterable


def parse_sse(chunks: Iterable[str]) -> list[tuple[str, dict]]:
    """[(événement, données)] à partir des morceaux émis ; les commentaires (`: keep-alive`) sont ignorés."""
    events: list[tuple[str, dict]] = []
    for block in "".join(chunks).split("\n\n"):
        name, data = None, []
        for line in block.splitlines():
            if line.startswith(":"):
                continue
            if line.startswith("event:"):
                name = line[len("event:"):].strip()
            elif line.startswith("data:"):
                data.append(line[len("data:"):].strip())
        if name:
            events.append((name, json.loads("\n".join(data))))
    return events


def without_durations(obj):
    """Copie sans les champs `ms` (durées mesurées, qui varient d'une exécution à l'autre)."""
    if isinstance(obj, dict):
        return {k: without_durations(v) for k, v in obj.items() if k != "ms"}
    if isinstance(obj, list):
        return [without_durations(v) for v in obj]
    return obj


def comparable(obj):
    """Même représentation que le JSON transmis au navigateur, durées retirées."""
    return without_durations(json.loads(json.dumps(obj, ensure_ascii=False, default=str)))


def only(events: list[tuple[str, dict]], name: str) -> list[dict]:
    return [data for event, data in events if event == name]
