"""Tests minimaux du parcours (corpus de démonstration). Lancer : python -m pytest -q"""
import os

os.environ["DATA_MODE"] = "demo"
os.environ["LLM_API_KEY"] = ""
os.environ["GRAPH_MODULE"] = "module_inexistant_pour_test"

from config import settings  # noqa: E402

settings.DATA_MODE, settings.LLM_API_KEY, settings.GRAPH_MODULE = "demo", "", "module_inexistant_pour_test"

from generation import answer_generator as gen  # noqa: E402
from retrieval.search import load_articles, search_articles  # noqa: E402
from services.evidence_builder import build_evidence  # noqa: E402
from services.pipeline import run_pipeline  # noqa: E402

ARTICLES = load_articles()


def test_covered_question_returns_articles():
    res = search_articles("Dans quels cas un préavis peut-il ne pas être exigé ?", ARTICLES)
    assert res and res[0]["article_number"] == "D5"
    assert {"pdf_page", "source_url", "status", "content"} <= res[0].keys()


def test_evidence_builder_keeps_references():
    out = run_pipeline("Dans quels cas un préavis peut-il ne pas être exigé ?")
    pack = out["evidence_pack"]
    by_id = {e["article_id"]: e for e in pack["evidence"]}
    original = {a["article_id"]: a for a in ARTICLES}
    for aid, ev in by_id.items():
        assert ev["content"] == original[aid]["content"]  # texte inchangé
        assert ev["pdf_page"] == original[aid]["pdf_page"]
        assert ev["source_url"] == original[aid]["source_url"]
    assert any(r["relation_type"] == "EXCEPTS" for r in pack["graph_relations"])


def test_dedup():
    a = search_articles("licenciement", ARTICLES)
    pack = build_evidence("q", a + a, [])
    assert pack["evidence_count"] == len({x["article_id"] for x in a})


def test_out_of_corpus_question_gives_no_answer():
    out = run_pipeline("Quelle est la recette du thiéboudienne ?")
    assert out["result"]["generation_mode"] == "no_evidence"
    assert out["result"]["citations"] == []
    assert out["evidence_pack"]["sufficient_evidence"] is False


def test_fallback_without_llm():
    out = run_pipeline("Quelles sont les conditions de licenciement ?")
    r = out["result"]
    assert r["generation_mode"] == "fallback"
    assert r["citations"] and all(c["quote"] for c in r["citations"])


def test_llm_invented_citation_is_rejected(monkeypatch):
    pack = run_pipeline("Quelles sont les conditions de licenciement ?")["evidence_pack"]
    real = pack["evidence"][0]["content"][30:80]
    fake = {"summary": "s", "explanation": "e", "limitations": [],
            "legal_basis": [{"evidence_id": "E1", "quote": real},
                            {"evidence_id": "E1", "quote": "citation inventée par le modèle"},
                            {"evidence_id": "E99", "quote": "x"}]}
    monkeypatch.setattr(settings, "LLM_API_KEY", "k")
    monkeypatch.setattr(settings, "LLM_MODEL", "m")
    monkeypatch.setattr(gen, "_call_llm", lambda q, p: (fake, gen._evidence_for_prompt(p)[1]))
    r = gen.generate_answer("q", pack)
    assert r["generation_mode"] == "llm"
    assert len(r["citations"]) == 1 and len(r["rejected_citations"]) == 2


def test_app_starts():
    from streamlit.testing.v1 import AppTest

    at = AppTest.from_file("../app.py", default_timeout=30).run()
    assert not at.exception
    at.text_area[0].input("Quels articles encadrent les congés ?")
    at.button[0].click().run()
    assert not at.exception
