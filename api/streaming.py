"""Orchestration en flux (Server-Sent Events) pour l'interface web-ui.

Relais mince : exécute `services.pipeline.run_pipeline` dans un fil séparé et diffuse les événements que le
pipeline émet lui-même à chaque étape (paramètre `emit`). Aucune logique n'est dupliquée ici : la sécurité
(services/security), la recherche, le graphe et la génération sont exactement ceux de run_pipeline.

Événements émis (format SSE : `event: <nom>` puis `data: <json>`) :
  step_start {step}                          step ∈ guard_input | search | graph | evidence | generation | guard_output
  step_end   {step, label, status, ms, detail, …}   données utiles à l'interface (articles retrouvés, relations…)
  evidence   {question, corpus_source, graph_source, search_info, evidence_pack}
             → les preuves sont disponibles avant la réponse (génération LLM lente) ; ré-émis si la politique de
               sécurité modifie le dossier (partie juridique seule, document écarté)
  result     public_view(run_pipeline(question)) : sans les données internes de sécurité
  error      {step, message}
Des commentaires `: keep-alive` sont envoyés pendant une génération longue.

api/tests/test_stream.py vérifie que `result` est identique à public_view(run_pipeline(question)), durées exclues.
"""
from __future__ import annotations

import json
import logging
import queue
import threading
from typing import Iterator

from services.pipeline import public_view, run_pipeline

log = logging.getLogger(__name__)

KEEPALIVE_SECONDS = 10.0
_DONE = object()


def sse(event: str, data: dict) -> str:
    """Un événement SSE. Le JSON tient sur une ligne (les retours à la ligne des chaînes sont échappés)."""
    return f"event: {event}\ndata: {json.dumps(data, ensure_ascii=False, default=str)}\n\n"


def stream_pipeline(question: str, top_k: int | None = None) -> Iterator[str]:
    """Générateur d'événements SSE. Ne lève pas d'exception : une erreur devient un événement `error`."""
    events: queue.Queue = queue.Queue()
    state = {"step": "guard_input"}  # étape en cours, propre à cette requête

    def emit(event: str, data: dict) -> None:
        if event == "step_start":
            state["step"] = data["step"]
        events.put(("event", event, data))

    def worker() -> None:
        try:
            out = run_pipeline(question, top_k, emit)
            events.put(("event", "result", public_view(out)))
        except Exception as exc:  # noqa: BLE001 — l'interface doit toujours recevoir un message
            log.exception("Erreur pendant le traitement en flux")
            events.put(("event", "error", {"step": state["step"],
                                           "message": f"{exc.__class__.__name__} : {str(exc)[:300]}"}))
        finally:
            events.put(_DONE)

    threading.Thread(target=worker, name="sse-pipeline", daemon=True).start()
    while True:
        try:
            item = events.get(timeout=KEEPALIVE_SECONDS)
        except queue.Empty:
            yield ": keep-alive\n\n"
            continue
        if item is _DONE:
            return
        _, event, data = item
        yield sse(event, data)
