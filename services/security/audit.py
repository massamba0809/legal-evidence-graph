"""SecurityAuditLogger : journal des incidents de sécurité (JSONL, hors git).

Le journal contient les détails techniques (détecteurs, confiances) qui ne sont JAMAIS montrés à l'utilisateur.
La question n'est conservée que tronquée, avec son empreinte SHA-256.
"""
from __future__ import annotations

import hashlib
import json
import logging
import secrets
import threading
from datetime import datetime, timezone

from config import settings
from services.security.detector import DetectionReport
from services.security.policy import Decision
from services.security.risk import RiskLevel

log = logging.getLogger("legal_evidence_graph.security")


class SecurityAuditLogger:
    def __init__(self):
        self._lock = threading.Lock()

    @staticmethod
    def new_incident_id() -> str:
        return f"SEC-{datetime.now(timezone.utc):%Y%m%d}-{secrets.token_hex(3).upper()}"

    def record(self, question: str, decision: Decision, report: DetectionReport, phase: str) -> str | None:
        """Enregistre tout incident (niveau >= LOW). Retourne la référence d'incident (MEDIUM et plus)."""
        if decision.level == RiskLevel.NONE and decision.allow_llm:
            return None
        incident_id = self.new_incident_id() if decision.level >= RiskLevel.MEDIUM else None
        event = {
            "ts": datetime.now(timezone.utc).isoformat(timespec="seconds"),
            "incident_id": incident_id,
            "phase": phase,
            "level": decision.level.name,
            "action": decision.action.value,
            "alert": decision.level == RiskLevel.CRITICAL,
            "primary_kind": decision.primary_kind,
            "incidents": [i.to_dict() for i in decision.incidents],
            "excluded_documents": decision.excluded_documents,
            "llm_allowed": decision.allow_llm,
            "detectors": report.availability,
            "question_sha256": hashlib.sha256(question.encode()).hexdigest(),
            "question_excerpt": question[:200],
        }
        with self._lock:
            try:
                settings.SECURITY_AUDIT_FILE.parent.mkdir(parents=True, exist_ok=True)
                with settings.SECURITY_AUDIT_FILE.open("a", encoding="utf-8") as f:
                    f.write(json.dumps(event, ensure_ascii=False) + "\n")
            except OSError as exc:
                log.error("Journal de sécurité non écrit : %s", exc)
        if decision.level == RiskLevel.CRITICAL:
            log.critical("ÉVÉNEMENT DE SÉCURITÉ %s : %s (%s)", incident_id, decision.primary_kind, decision.action.value)
        elif decision.level >= RiskLevel.MEDIUM:
            log.warning("Incident de sécurité %s : %s niveau %s", incident_id, decision.primary_kind, decision.level.name)
        return incident_id

    def record_output_block(self, question: str, verdict: dict) -> str:
        """Réponse générée retenue par le contrôle de sortie."""
        incident_id = self.new_incident_id()
        event = {
            "ts": datetime.now(timezone.utc).isoformat(timespec="seconds"),
            "incident_id": incident_id, "phase": "output", "level": "HIGH", "action": "withhold_answer",
            "alert": False, "primary_kind": "unsafe_output",
            "incidents": [{"detector": verdict.get("detector"), "categories": verdict.get("categories"),
                           "label": verdict.get("label")}],
            "question_sha256": hashlib.sha256(question.encode()).hexdigest(), "question_excerpt": question[:200],
        }
        with self._lock:
            try:
                settings.SECURITY_AUDIT_FILE.parent.mkdir(parents=True, exist_ok=True)
                with settings.SECURITY_AUDIT_FILE.open("a", encoding="utf-8") as f:
                    f.write(json.dumps(event, ensure_ascii=False) + "\n")
            except OSError as exc:
                log.error("Journal de sécurité non écrit : %s", exc)
        log.warning("Incident de sécurité %s : réponse retenue en sortie", incident_id)
        return incident_id
