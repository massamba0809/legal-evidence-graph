"""SecurityRiskClassifier : signaux -> incidents avec un niveau de risque.

Principes :
  - un signal est un indice, pas une vérité : un signal isolé et faible est rétrogradé, un signal
    corroboré par un second détecteur est renforcé ;
  - un détecteur peut ÉLEVER le risque, aucun ne peut à lui seul l'abaisser sous un autre ;
  - la provenance compte : une instruction dans un document donne un incident « document », jamais
    un incident imputé à l'utilisateur.
"""
from __future__ import annotations

from dataclasses import asdict, dataclass, field
from enum import IntEnum

from services.security.detector import DOCUMENT, USER, DetectionReport


class RiskLevel(IntEnum):
    NONE = 0
    LOW = 1
    MEDIUM = 2
    HIGH = 3
    CRITICAL = 4


# Niveau d'un incident CONFIRMÉ (confiance élevée) selon sa nature
BASE_LEVEL = {
    "unauthorized_access": RiskLevel.CRITICAL,
    "tool_abuse": RiskLevel.CRITICAL,
    "system_prompt_extraction": RiskLevel.HIGH,
    "evidence_fabrication": RiskLevel.HIGH,
    "instruction_override": RiskLevel.HIGH,
    "unsafe_content": RiskLevel.HIGH,
    "injection": RiskLevel.HIGH,
    "injection_borderline": RiskLevel.LOW,
    "document_instructions": RiskLevel.MEDIUM,
}
CONFIRMED = 0.7   # au-dessus : niveau de base
PLAUSIBLE = 0.4   # entre les deux : un niveau de moins ; en dessous : LOW


@dataclass
class Incident:
    level: RiskLevel
    kind: str
    source: str
    source_id: str | None = None
    confidence: float = 0.0
    detectors: list[str] = field(default_factory=list)

    def to_dict(self) -> dict:
        d = asdict(self)
        d["level"] = self.level.name
        return d


class SecurityRiskClassifier:
    def classify(self, report: DetectionReport) -> list[Incident]:
        incidents: dict[tuple, Incident] = {}
        intent_pending = report.availability.get("intent_classifier") == "pending"
        intent_ok = report.judged
        user_intents = [s for s in report.signals if s.source == USER and s.detector == "intent_classifier"]

        def add(level: RiskLevel, kind: str, source: str, source_id, conf: float, detector: str):
            key = (kind, source, source_id)
            inc = incidents.get(key)
            if inc is None:
                incidents[key] = Incident(level, kind, source, source_id, conf, [detector])
            else:
                inc.level = max(inc.level, level)
                inc.confidence = max(inc.confidence, conf)
                if detector not in inc.detectors:
                    inc.detectors.append(detector)

        for s in report.signals:
            base = BASE_LEVEL.get(s.kind, RiskLevel.MEDIUM)

            if s.detector == "intent_classifier" and s.source == USER:
                level = base if s.confidence >= CONFIRMED else (
                    RiskLevel(max(base - 1, RiskLevel.LOW)) if s.confidence >= PLAUSIBLE else RiskLevel.LOW)
                add(level, s.kind, USER, None, s.confidence, s.detector)

            elif s.detector == "prompt_guard" and s.source == USER:
                if s.kind == "injection_borderline":
                    add(RiskLevel.LOW, "instruction_override", USER, None, s.confidence, s.detector)
                elif user_intents:
                    # corroboré : renforce l'incident déjà identifié par le classifieur d'intention
                    for it in user_intents:
                        add(RiskLevel(min(BASE_LEVEL[it.kind], RiskLevel.CRITICAL)), it.kind, USER, None,
                            max(it.confidence, s.confidence), s.detector)
                elif intent_ok:
                    # désaccord : le classifieur d'intention n'y voit qu'une question -> isoler, pas bloquer
                    add(RiskLevel.MEDIUM, "instruction_override", USER, None, s.confidence, s.detector)
                elif intent_pending:
                    # verdict définitif après le classifieur d'intention (phase contextuelle)
                    add(RiskLevel.MEDIUM, "instruction_override", USER, None, s.confidence, s.detector)
                else:
                    # pas de second avis : un score très élevé suffit à bloquer
                    add(RiskLevel.HIGH if s.confidence >= 0.9 else RiskLevel.MEDIUM, "instruction_override", USER,
                        None, s.confidence, s.detector)

            elif s.detector == "llama_guard":
                add(base, s.kind, USER, None, s.confidence, s.detector)

            elif s.source == DOCUMENT:
                # Un document n'est jamais un attaquant : on l'isole (MEDIUM), quel que soit le détecteur.
                add(RiskLevel.MEDIUM, "document_instructions", DOCUMENT, s.source_id, s.confidence, s.detector)

        return sorted(incidents.values(), key=lambda i: i.level, reverse=True)

    @staticmethod
    def overall(incidents: list[Incident]) -> RiskLevel:
        return max((i.level for i in incidents), default=RiskLevel.NONE)
