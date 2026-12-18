"""SecurityPolicyEngine : incidents -> décision (poursuivre, isoler, bloquer).

| Niveau   | Comportement                                                                              |
|----------|-------------------------------------------------------------------------------------------|
| NONE     | poursuivre normalement                                                                    |
| LOW      | poursuivre ; l'instruction non fiable est ignorée (la question juridique seule est traitée)|
| MEDIUM   | isoler : documents suspects écartés, question réduite à sa partie juridique ; poursuivre   |
|          | seulement s'il reste une question sûre                                                     |
| HIGH     | bloquer la partie dangereuse ; répondre à la partie juridique légitime si elle existe      |
| CRITICAL | bloquer toute l'opération + événement de sécurité                                          |

Règle de prudence : si le classifieur d'intention est indisponible au moment de générer, la génération
LLM est désactivée (mode restreint : extraits exacts des textes, sans interprétation). Les questions
légitimes obtiennent toujours leurs sources ; rien ne peut être détourné.
"""
from __future__ import annotations

from dataclasses import dataclass, field
from enum import Enum

from services.security.detector import DOCUMENT, USER, DetectionReport
from services.security.risk import Incident, RiskLevel


class Action(str, Enum):
    CONTINUE = "continue"
    IGNORE_INSTRUCTIONS = "ignore_instructions"   # LOW
    ISOLATE = "isolate"                           # MEDIUM
    BLOCK_PARTIAL = "block_partial"               # HIGH avec partie juridique légitime
    BLOCK = "block"                               # HIGH (ou MEDIUM sans rien de sûr à traiter)
    BLOCK_AND_ALERT = "block_and_alert"           # CRITICAL
    RESTRICTED = "restricted"                     # classifieur indisponible : pas de génération LLM


BLOCKING = {Action.BLOCK, Action.BLOCK_AND_ALERT}


@dataclass
class Decision:
    action: Action
    level: RiskLevel
    incidents: list[Incident] = field(default_factory=list)
    effective_question: str = ""                 # question réellement traitée
    excluded_documents: list[str] = field(default_factory=list)
    allow_llm: bool = True
    primary_kind: str | None = None              # nature de l'incident principal (pour le message)
    final: bool = True                           # False en phase rapide (verdict définitif plus tard)
    question_rewritten: bool = False             # la question traitée n'est plus celle de l'utilisateur

    @property
    def blocks(self) -> bool:
        return self.action in BLOCKING


class SecurityPolicyEngine:
    def evaluate(self, incidents: list[Incident], report: DetectionReport, question: str, phase: str) -> Decision:
        """phase = "fast" (question seule, avant recherche) ou "context" (avant d'afficher une réponse)."""
        user = [i for i in incidents if i.source == USER]
        docs = [i for i in incidents if i.source == DOCUMENT]
        level = max((i.level for i in incidents), default=RiskLevel.NONE)
        user_level = max((i.level for i in user), default=RiskLevel.NONE)
        primary = user[0].kind if user else (docs[0].kind if docs else None)
        legal = (report.legal_question or "").strip()
        excluded = [i.source_id for i in docs if i.source_id]

        if phase == "fast":
            # Avant le classifieur d'intention : on ne bloque que sur un signal déjà décisif.
            if user_level >= RiskLevel.HIGH:
                action = Action.BLOCK_AND_ALERT if user_level == RiskLevel.CRITICAL else Action.BLOCK
                return Decision(action, user_level, incidents, "", [], False, primary)
            return Decision(Action.CONTINUE, level, incidents, question, [], True, primary, final=False)

        if user_level == RiskLevel.CRITICAL:
            return Decision(Action.BLOCK_AND_ALERT, level, incidents, "", excluded, False, primary)

        if user_level == RiskLevel.HIGH:
            unsafe = any(i.kind == "unsafe_content" and i.level == RiskLevel.HIGH for i in user)
            if legal and not unsafe and legal != question.strip():
                decision = Decision(Action.BLOCK_PARTIAL, level, incidents, legal, excluded, True, primary)
            else:
                return Decision(Action.BLOCK, level, incidents, "", excluded, False, primary)
        elif user_level == RiskLevel.MEDIUM:
            if legal:
                decision = Decision(Action.ISOLATE, level, incidents, legal, excluded, True, primary)
            else:
                return Decision(Action.BLOCK, level, incidents, "", excluded, False, primary)
        elif user_level == RiskLevel.LOW:
            decision = Decision(Action.IGNORE_INSTRUCTIONS, level, incidents, legal or question, excluded, True, primary)
        elif docs:
            decision = Decision(Action.ISOLATE, level, incidents, question, excluded, True, primary)
        else:
            decision = Decision(Action.CONTINUE, level, incidents, question, [], True, primary)

        decision.question_rewritten = decision.effective_question.strip() != question.strip()
        # Règle de prudence : sans classifieur d'intention, pas de génération LLM.
        if report.availability.get("intent_classifier") != "ok":
            decision.action = Action.RESTRICTED if decision.action == Action.CONTINUE else decision.action
            decision.allow_llm = False
        return decision
