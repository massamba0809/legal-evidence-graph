"""Sécurité de Legal Evidence Graph : réaction graduée aux tentatives de prompt injection.

    PromptInjectionDetector  -> signaux (Prompt Guard 2, Llama Guard 4, classifieur d'intention), avec provenance
    SecurityRiskClassifier   -> incidents LOW / MEDIUM / HIGH / CRITICAL
    SecurityPolicyEngine     -> poursuivre / ignorer / isoler / bloquer / bloquer et alerter / mode restreint
    SecurityResponseService  -> message professionnel et contextualisé, sans détail technique
    SecurityAuditLogger      -> journal des incidents (data/security/audit.jsonl)

Le pipeline (services/pipeline.py) appelle SecurityGate en deux temps :
  1. screen_question : avant toute recherche (modèles spécialisés, rapides) ;
  2. screen_context  : avant d'afficher une réponse (intention + documents récupérés).

Défenses structurelles, indépendantes des détecteurs :
  - aucun LLM n'a d'outil : ni Neo4j, ni fichiers, ni variables d'environnement, ni commandes ;
  - question et documents sont transmis au LLM comme données non fiables ;
  - toute citation est validée mot pour mot par du code (generation/answer_generator._validate).
"""
from __future__ import annotations

from dataclasses import dataclass

from services.security.audit import SecurityAuditLogger
from services.security.detector import DetectionReport, PromptInjectionDetector, SecurityIntentClassifier, Signal
from services.security.policy import Action, Decision, SecurityPolicyEngine
from services.security.responses import SecurityResponseService
from services.security.risk import Incident, RiskLevel, SecurityRiskClassifier

__all__ = ["Action", "Decision", "DetectionReport", "Incident", "PromptInjectionDetector", "RiskLevel",
           "SecurityAuditLogger", "SecurityGate", "SecurityIntentClassifier", "SecurityPolicyEngine",
           "SecurityResponseService", "SecurityRiskClassifier", "ScreeningResult", "Signal", "gate"]


@dataclass
class ScreeningResult:
    decision: Decision
    report: DetectionReport
    public: dict            # ce que l'utilisateur voit (aucun score, aucun détecteur)
    incident_id: str | None


class SecurityGate:
    def __init__(self, detector: PromptInjectionDetector | None = None):
        self.detector = detector or PromptInjectionDetector()
        self.risk = SecurityRiskClassifier()
        self.policy = SecurityPolicyEngine()
        self.responses = SecurityResponseService()
        self.audit = SecurityAuditLogger()

    def _finish(self, question: str, report: DetectionReport, phase: str) -> ScreeningResult:
        incidents = self.risk.classify(report)
        decision = self.policy.evaluate(incidents, report, question, phase)
        incident_id = None
        if phase == "context" or decision.blocks:  # la phase rapide ne journalise que ses blocages
            incident_id = self.audit.record(question, decision, report, phase)
        return ScreeningResult(decision, report, self.responses.render(decision, incident_id), incident_id)

    def screen_question(self, question: str) -> ScreeningResult:
        return self._finish(question, self.detector.scan_user_fast(question), "fast")

    def screen_context(self, question: str, evidence: list[dict], fast_report: DetectionReport) -> ScreeningResult:
        report = fast_report.merge(self.detector.scan_context(question, evidence))
        return self._finish(question, report, "context")


gate = SecurityGate()
