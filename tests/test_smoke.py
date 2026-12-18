"""Tests minimaux du parcours (corpus de démonstration). Lancer : python -m pytest -q"""
import os

os.environ["DATA_MODE"] = "demo"
os.environ["LLM_API_KEY"] = ""
os.environ["GRAPH_MODULE"] = "module_inexistant_pour_test"
os.environ["EMBEDDING_BACKEND"] = "none"
os.environ["LLM_CACHE"] = "0"

from config import settings  # noqa: E402

settings.DATA_MODE, settings.LLM_API_KEY, settings.GRAPH_MODULE = "demo", "", "module_inexistant_pour_test"
settings.EMBEDDING_BACKEND = "none"
settings.LLM_CACHE = False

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


def test_hybrid_semantic_guard(monkeypatch):
    """La sémantique peut ajouter un article sans terme commun, mais jamais faire répondre hors corpus."""
    import numpy as np

    from retrieval import hybrid

    class Fake:
        name = "fake"

        def encode(self, texts):
            def vec(t):
                t = t.lower()
                if "salaire" in t or "rémunération" in t:
                    return [1.0, 0.0, 0.0]
                if "recette" in t:
                    return [0.0, 0.0, 1.0]  # orthogonal à tout le corpus
                return [0.0, 1.0, 0.0]
            return np.array([vec(t) for t in texts], dtype=np.float32)

    fake = Fake()
    monkeypatch.setattr(hybrid, "get_embedder", lambda: (fake, "fake"))
    monkeypatch.setattr(hybrid, "corpus_matrix", lambda e, arts: e.encode([a["content"] for a in arts]))

    # « rémunération » n'apparaît dans aucun article : BM25 seul ne trouve rien, la sémantique trouve D1.
    assert search_articles("Qui paie la rémunération ?", ARTICLES) == []
    res, info = hybrid.hybrid_search("Qui paie la rémunération ?", ARTICLES, 5)
    assert info["method"] == "hybrid"
    assert [r["article_number"] for r in res] == ["D1"] and res[0]["retrieval_method"] == "semantic"

    res, _ = hybrid.hybrid_search("Quelle est la recette du thiéboudienne ?", ARTICLES, 5)
    assert res == []


def test_export_keeps_original_text_and_sources():
    from services.export import build_markdown, export_filename

    out = run_pipeline("Dans quels cas un préavis peut-il ne pas être exigé ?")
    md = build_markdown(out)
    for ev in out["evidence_pack"]["evidence"]:
        assert ev["content"] in md.replace("> ", "")  # texte intégral, inchangé
        assert ev["source_url"] in md
    assert "EXCEPTS" in md and "DÉMONSTRATION" in md
    assert export_filename("Préavis : faute lourde ?").endswith("_preavis-faute-lourde.md")

    refused = build_markdown(run_pipeline("Quelle est la recette du thiéboudienne ?"))
    assert "NO EVIDENCE, NO ANSWER" in refused and "Aucune preuve documentaire" in refused


def test_out_of_corpus_guard(monkeypatch):
    """Terme inconnu du corpus + un seul terme commun => aucun résultat (actif sur les grands corpus)."""
    from retrieval.search import unknown_terms

    q = "Licenciement et football ?"
    assert unknown_terms(q, ARTICLES) == ["football"]
    assert search_articles(q, ARTICLES)  # corpus de démo (8 articles) : garde-fou inactif
    monkeypatch.setattr(settings, "OOV_GUARD_MIN_ARTICLES", 0)
    assert search_articles(q, ARTICLES) == []
    assert search_articles("Dans quels cas un préavis peut-il ne pas être exigé ?", ARTICLES)


def test_repealed_articles_are_flagged():
    art = {**ARTICLES[0], "status": "possibly_repealed", "repealed_by": "CODE_TRAVAIL_2026",
           "document_id": "CODE_TRAVAIL_1997", "source_quality": "ocr"}
    pack = build_evidence("q", [{**art, "bm25_score": 3.0}], [])
    ev = pack["evidence"][0]
    assert ev["is_repealed"] and ev["repealed_by"] == "CODE_TRAVAIL_2026"
    assert ev["content"] == art["content"]
    assert any("POSSIBLEMENT ABROGÉ par CODE_TRAVAIL_2026" in w for w in pack["warnings"])
    assert any("OCR" in w for w in pack["warnings"])


def test_search_is_thread_safe_across_corpora():
    """Plusieurs requêtes simultanées, sur des corpus différents, ne doivent jamais lire un index en cours de remplacement."""
    from concurrent.futures import ThreadPoolExecutor

    variants = [ARTICLES[: n] for n in range(3, 9)]
    with ThreadPoolExecutor(8) as pool:
        results = list(pool.map(lambda arts: search_articles("préavis licenciement", arts), variants * 10))
    assert len(results) == 60
