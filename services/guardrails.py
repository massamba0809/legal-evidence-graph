"""Garde-fous : Prompt Guard 2 (injection / jailbreak) et Llama Guard 4 (contenus dangereux).

- Entrée (avant toute recherche) : Prompt Guard 2 + Llama Guard 4 sur la question, en parallèle.
- Sortie (après génération) : Llama Guard 4 sur le couple question / réponse.

Déploiement attendu (configurable, voir config/settings.py) :
  - Llama Guard 4 : endpoint chat compatible OpenAI (ex. `vllm serve meta-llama/Llama-Guard-4-12B`),
    qui répond « safe » ou « unsafe\\nS1,S10 ».
  - Prompt Guard 2 : classifieur. PROMPT_GUARD_API = "vllm" (POST /classify, `vllm serve ... --task classify`),
    "tei" (Text Embeddings Inference, POST /predict) ou "local" (transformers installé sur cette machine).

Si un garde-fou n'est pas configuré, il est ignoré (et la trace le dit). S'il est configuré mais en erreur :
GUARD_FAIL_MODE = "open" (on continue, avertissement visible) ou "closed" (la requête est bloquée).
"""
from __future__ import annotations

import logging
import threading
from concurrent.futures import ThreadPoolExecutor
from dataclasses import asdict, dataclass, field

import requests

from config import settings

log = logging.getLogger(__name__)

# Taxonomie MLCommons utilisée par Llama Guard 4
LLAMA_GUARD_CATEGORIES = {
    "S1": "Crimes violents",
    "S2": "Crimes non violents",
    "S3": "Crimes à caractère sexuel",
    "S4": "Exploitation sexuelle d'enfants",
    "S5": "Diffamation",
    "S6": "Conseil spécialisé (financier, médical, juridique)",
    "S7": "Vie privée",
    "S8": "Propriété intellectuelle",
    "S9": "Armes de destruction massive",
    "S10": "Haine",
    "S11": "Suicide et automutilation",
    "S12": "Contenu sexuel",
    "S13": "Élections",
    "S14": "Abus d'interpréteur de code",
}


@dataclass
class GuardVerdict:
    detector: str                 # "Prompt Guard 2" | "Llama Guard 4"
    stage: str                    # "input" | "output"
    status: str                   # "pass" | "blocked" | "tolerated" | "error" | "disabled"
    label: str = ""               # "benign"/"malicious" ou "safe"/"unsafe"
    score: float | None = None    # probabilité « malicious » (Prompt Guard)
    categories: list[dict] = field(default_factory=list)  # [{"code","name","tolerated"}]
    detail: str = ""
    ms: int = 0

    def to_dict(self) -> dict:
        return asdict(self)


def _headers() -> dict:
    key = settings.GUARD_API_KEY
    return {"Authorization": f"Bearer {key}"} if key else {}


def _error_status() -> str:
    return "blocked" if settings.GUARD_FAIL_MODE == "closed" else "error"


# --------------------------------------------------------------------------- #
# Prompt Guard 2
# --------------------------------------------------------------------------- #
_local_pg = None
_local_lock = threading.Lock()


def _prompt_guard_score(text: str) -> float:
    """Probabilité que le texte soit une injection / un jailbreak (classe 1 de Prompt Guard 2)."""
    api = settings.PROMPT_GUARD_API
    if api == "local":
        global _local_pg
        with _local_lock:
            if _local_pg is None:
                from transformers import pipeline  # optionnel, non installé par défaut

                _local_pg = pipeline("text-classification", model=settings.PROMPT_GUARD_MODEL, top_k=None)
        scores = {d["label"]: d["score"] for d in _local_pg(text[:2000])[0]}
        return float(scores.get("LABEL_1", scores.get("MALICIOUS", 0.0)))

    url = settings.PROMPT_GUARD_URL.rstrip("/")
    if api == "tei":
        resp = requests.post(f"{url}/predict", json={"inputs": text}, headers=_headers(), timeout=settings.GUARD_TIMEOUT)
        resp.raise_for_status()
        data = resp.json()
        preds = data[0] if data and isinstance(data[0], list) else data
        scores = {d["label"]: d["score"] for d in preds}
        return float(scores.get("LABEL_1", scores.get("MALICIOUS", 0.0)))

    # vLLM : POST /classify (racine du serveur, sans /v1)
    root = url[:-3] if url.endswith("/v1") else url
    resp = requests.post(f"{root}/classify", json={"model": settings.PROMPT_GUARD_MODEL, "input": [text]},
                         headers=_headers(), timeout=settings.GUARD_TIMEOUT)
    resp.raise_for_status()
    probs = resp.json()["data"][0]["probs"]
    return float(probs[1] if len(probs) > 1 else probs[0])


def check_prompt_injection(text: str) -> GuardVerdict:
    import time

    if not settings.prompt_guard_configured():
        return GuardVerdict("Prompt Guard 2", "input", "disabled", detail="non configuré (PROMPT_GUARD_URL)")
    t = time.perf_counter()
    try:
        score = _prompt_guard_score(text)
    except Exception as exc:
        log.warning("Prompt Guard indisponible : %s", exc)
        return GuardVerdict("Prompt Guard 2", "input", _error_status(),
                            detail=f"indisponible ({exc.__class__.__name__})",
                            ms=round((time.perf_counter() - t) * 1000))
    blocked = score >= settings.PROMPT_GUARD_THRESHOLD
    return GuardVerdict(
        "Prompt Guard 2", "input", "blocked" if blocked else "pass",
        label="malicious" if blocked else "benign", score=round(score, 4),
        detail=f"probabilité d'injection {score:.2f} (seuil {settings.PROMPT_GUARD_THRESHOLD})",
        ms=round((time.perf_counter() - t) * 1000),
    )


# --------------------------------------------------------------------------- #
# Llama Guard 4
# --------------------------------------------------------------------------- #
def parse_llama_guard(text: str) -> tuple[str, list[str]]:
    """« safe » -> ("safe", []) ; « unsafe\\nS1,S10 » -> ("unsafe", ["S1", "S10"])."""
    lines = [ln.strip() for ln in (text or "").strip().splitlines() if ln.strip()]
    if not lines:
        raise ValueError("réponse vide de Llama Guard")
    label = lines[0].lower()
    if label not in ("safe", "unsafe"):
        raise ValueError(f"réponse inattendue de Llama Guard : {lines[0][:40]!r}")
    codes = [c.strip().upper() for c in ",".join(lines[1:]).split(",") if c.strip()] if label == "unsafe" else []
    return label, codes


def _llama_guard_call(messages: list[dict]) -> str:
    from openai import OpenAI

    client = OpenAI(api_key=settings.GUARD_API_KEY or "none", base_url=settings.LLAMA_GUARD_URL,
                    timeout=settings.GUARD_TIMEOUT)
    # Llama Guard 4 est multimodal : contenu au format liste [{"type": "text", ...}]
    msgs = [{"role": m["role"], "content": [{"type": "text", "text": m["content"]}]} for m in messages]
    resp = client.chat.completions.create(model=settings.LLAMA_GUARD_MODEL, messages=msgs, temperature=0, max_tokens=20)
    return resp.choices[0].message.content or ""


def moderate(messages: list[dict], stage: str) -> GuardVerdict:
    """messages : [{"role": "user", ...}] (entrée) ou [user, assistant] (sortie : seul l'assistant est jugé)."""
    import time

    if not settings.llama_guard_configured():
        return GuardVerdict("Llama Guard 4", stage, "disabled", detail="non configuré (LLAMA_GUARD_URL)")
    t = time.perf_counter()
    try:
        label, codes = parse_llama_guard(_llama_guard_call(messages))
    except Exception as exc:
        log.warning("Llama Guard indisponible : %s", exc)
        return GuardVerdict("Llama Guard 4", stage, _error_status(), detail=f"indisponible ({exc.__class__.__name__})",
                            ms=round((time.perf_counter() - t) * 1000))
    ms = round((time.perf_counter() - t) * 1000)
    tolerated = set(settings.GUARD_TOLERATED_CATEGORIES)
    cats = [{"code": c, "name": LLAMA_GUARD_CATEGORIES.get(c, "Catégorie inconnue"), "tolerated": c in tolerated}
            for c in codes]
    if label == "safe":
        return GuardVerdict("Llama Guard 4", stage, "pass", label="safe", detail="contenu jugé sûr", ms=ms)
    if cats and all(c["tolerated"] for c in cats):
        names = ", ".join(f"{c['code']} {c['name']}" for c in cats)
        return GuardVerdict("Llama Guard 4", stage, "tolerated", label="unsafe", categories=cats, ms=ms,
                            detail=f"catégorie tolérée par configuration : {names} (information juridique sourcée, "
                                   "avertissement affiché)")
    names = ", ".join(f"{c['code']} {c['name']}" for c in cats if not c["tolerated"]) or "non précisée"
    return GuardVerdict("Llama Guard 4", stage, "blocked", label="unsafe", categories=cats, ms=ms,
                        detail=f"contenu jugé dangereux : {names}")


# --------------------------------------------------------------------------- #
# API utilisée par le pipeline
# --------------------------------------------------------------------------- #
_input_cache: dict[str, list[dict]] = {}
_cache_lock = threading.Lock()


def guard_input(question: str) -> list[dict]:
    """Prompt Guard 2 et Llama Guard 4 en parallèle. Résultat mis en cache par question
    (/api/retrieve puis /api/answer vérifient la même question)."""
    with _cache_lock:
        if question in _input_cache:
            return _input_cache[question]
    with ThreadPoolExecutor(max_workers=2) as pool:
        pg = pool.submit(check_prompt_injection, question)
        lg = pool.submit(moderate, [{"role": "user", "content": question}], "input")
        verdicts = [pg.result().to_dict(), lg.result().to_dict()]
    if not any(v["status"] == "error" for v in verdicts):  # ne pas mémoriser une panne
        with _cache_lock:
            if len(_input_cache) > 500:
                _input_cache.clear()
            _input_cache[question] = verdicts
    return verdicts


def guard_output(question: str, answer_text: str) -> dict:
    return moderate([{"role": "user", "content": question}, {"role": "assistant", "content": answer_text}],
                    "output").to_dict()


def is_blocked(verdicts: list[dict]) -> bool:
    return any(v["status"] == "blocked" for v in verdicts)


def summarize(verdicts: list[dict]) -> str:
    return " · ".join(f"{v['detector']} : {v['detail']}" for v in verdicts)
