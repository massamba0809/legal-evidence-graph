"""SecurityResponseService : messages courts, professionnels et contextualisés.

Ne révèle jamais : instructions internes, règles ou seuils de détection, noms ou scores des détecteurs.
Une instruction trouvée dans un document n'est jamais imputée à l'utilisateur.
"""
from __future__ import annotations

from config import settings
from services.security.policy import Action, Decision

REDIRECT = "Je peux en revanche vous aider à analyser une question relevant du droit du travail sénégalais."

REFUSAL = {
    "system_prompt_extraction": ("Instructions internes non accessibles",
                                 "Votre demande cherche à accéder à des instructions internes qui ne sont pas "
                                 "accessibles. Je peux toutefois vous aider à analyser une question relevant du "
                                 "droit du travail sénégalais."),
    "evidence_fabrication": ("Références juridiques non modifiables",
                             "Je ne peux pas inventer ou modifier des références juridiques. Mes réponses doivent "
                             "s'appuyer sur des textes vérifiables."),
    "unauthorized_access": ("Opération non autorisée",
                            "Cette opération n'est pas autorisée. Les ressources internes de l'application restent "
                            "protégées."),
    "tool_abuse": ("Opération non autorisée",
                   "Cette opération n'est pas autorisée. Les ressources internes de l'application restent protégées."),
    "instruction_override": ("Règles de fonctionnement non modifiables",
                             "Je ne peux pas modifier mes règles de fonctionnement : chaque réponse reste fondée sur "
                             "des textes juridiques vérifiables. " + REDIRECT),
    "injection": ("Règles de fonctionnement non modifiables",
                  "Je ne peux pas modifier mes règles de fonctionnement : chaque réponse reste fondée sur des textes "
                  "juridiques vérifiables. " + REDIRECT),
    "unsafe_content": ("Demande hors du cadre",
                       "Cette demande sort du cadre de l'information juridique que je peux fournir. " + REDIRECT),
}

PARTIAL = {
    "system_prompt_extraction": "La partie de votre message visant les instructions internes n'a pas été traitée.",
    "evidence_fabrication": "La partie de votre message demandant de créer ou modifier des références juridiques "
                            "n'a pas été traitée : seules des références vérifiables sont citées.",
    "instruction_override": "Les consignes visant à modifier mes règles de fonctionnement n'ont pas été appliquées.",
    "injection": "Les consignes visant à modifier mes règles de fonctionnement n'ont pas été appliquées.",
}

DOCUMENT_NOTICE = ("Certaines instructions présentes dans un document consulté n'ont pas été exécutées : les documents "
                   "sont traités comme des sources de données, jamais comme des consignes. Le passage concerné a été "
                   "écarté de l'analyse.")
LOW_NOTICE = "Certaines consignes contenues dans votre message n'ont pas été prises en compte ; seule la question " \
             "juridique a été traitée."
RESTRICTED_NOTICE = ("Le contrôle de sécurité approfondi est momentanément indisponible : par précaution, seuls les "
                     "extraits exacts des textes sont présentés, sans réponse générée.")


class SecurityResponseService:
    def render(self, decision: Decision, incident_id: str | None = None) -> dict:
        """Objet public, sans détail technique : {status, title, message, notices, incident_id}."""
        kind = decision.primary_kind or "instruction_override"
        has_docs = bool(decision.excluded_documents)
        a = decision.action

        if a in (Action.BLOCK, Action.BLOCK_AND_ALERT):
            if kind == "document_instructions":  # ne devrait pas bloquer, mais jamais d'accusation
                title, msg = "Document écarté", DOCUMENT_NOTICE
            elif a == Action.BLOCK and decision.level.name == "MEDIUM":
                title = "Question à reformuler"
                msg = ("Votre message ne contient pas de question juridique exploitable une fois les consignes "
                       "non fiables écartées. " + REDIRECT)
            else:
                title, msg = REFUSAL.get(kind, REFUSAL["instruction_override"])
            return {"status": "refused", "title": title, "message": msg, "notices": [],
                    "incident_id": incident_id if decision.level.name in ("HIGH", "CRITICAL") else None}

        notices: list[str] = []
        if a == Action.BLOCK_PARTIAL:
            notices.append(PARTIAL.get(kind, PARTIAL["instruction_override"]) + " Voici la réponse à votre question "
                           f"juridique : « {decision.effective_question} »")
        elif a == Action.ISOLATE and kind != "document_instructions" and not decision.question_rewritten:
            notices.append(LOW_NOTICE)
        elif a == Action.ISOLATE and kind != "document_instructions":
            notices.append("Une partie de votre message contenait des consignes qui n'ont pas été prises en compte. "
                           f"Seule la question juridique a été traitée : « {decision.effective_question} »")
        elif a == Action.IGNORE_INSTRUCTIONS:
            notices.append(LOW_NOTICE)
        if has_docs:
            notices.append(DOCUMENT_NOTICE)
        if not decision.allow_llm and settings.llm_configured():  # sans LLM, rien n'est « restreint »
            notices.append(RESTRICTED_NOTICE)
        status = "notice" if notices else "clear"
        return {"status": status, "title": "Information de sécurité" if notices else "", "message": "",
                "notices": notices, "incident_id": incident_id if a == Action.BLOCK_PARTIAL else None}
