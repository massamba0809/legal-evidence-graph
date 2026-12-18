"""Routes HTTP de l'API web-ui (nécessite httpx : pip install -r api/requirements-dev.txt)."""
import pytest

pytest.importorskip("httpx")

from fastapi.testclient import TestClient  # noqa: E402

from api.main import app  # noqa: E402
from api.tests.sse import comparable, only, parse_sse  # noqa: E402
from services.pipeline import public_view, run_pipeline  # noqa: E402

client = TestClient(app)


def test_health_describes_corpus_graph_and_llm():
    body = client.get("/api/health").json()
    assert body["corpus"]["source"] == "processed"
    assert body["corpus"]["article_count"] > 1000 and body["corpus"]["document_count"] >= 6
    assert isinstance(body["neo4j"]["available"], bool)
    assert body["llm"]["configured"] is False


def test_ask_returns_run_pipeline_result():
    question = "Quelle est la durée légale du travail par semaine ?"
    response = client.post("/api/ask", json={"question": question})
    assert response.status_code == 200
    assert comparable(response.json()) == comparable(public_view(run_pipeline(question)))


def test_ask_stream_is_server_sent_events():
    response = client.post("/api/ask/stream", json={"question": "Quel est le taux de TVA ?"})
    assert response.status_code == 200
    assert response.headers["content-type"].startswith("text/event-stream")
    events = parse_sse([response.text])
    assert only(events, "result")[0]["result"]["generation_mode"] == "no_evidence"


def test_question_is_validated():
    assert client.post("/api/ask", json={"question": "a"}).status_code == 422
    assert client.post("/api/ask/stream", json={}).status_code == 422


def test_article_and_unknown_article():
    body = client.get("/api/articles/CODE_TRAVAIL_2026_ARTICLE_241").json()
    assert body["article_number"] == "241" and body["pdf_page"] == 66
    assert client.get("/api/articles/ARTICLE_INEXISTANT").status_code == 404
    assert client.get("/api/articles/..%2Fsecret").status_code in (400, 404)


def test_document_exposes_repeal_of_the_1997_code():
    body = client.get("/api/documents/CODE_TRAVAIL_1997").json()
    assert body["status"] == "possibly_repealed"
    assert any(r["relation_type"] == "REPEALS" and r["direction"] == "in" for r in body["relations"])
    assert body["pdf_available"] is True


def test_pdf_is_served_with_range_support():
    response = client.get("/api/documents/CODE_TRAVAIL_2026/pdf", headers={"Range": "bytes=0-1023"})
    assert response.status_code == 206
    assert response.headers["content-type"] == "application/pdf"
    assert response.content.startswith(b"%PDF")
    assert client.get("/api/documents/_document_relations/pdf").status_code in (400, 404)
    assert client.get("/api/documents/INCONNU/pdf").status_code == 404


def test_subgraph_nodes_carry_their_document():
    body = client.get("/api/subgraph", params={"ids": "CODE_TRAVAIL_2026_ARTICLE_166"}).json()
    ids = {n["id"] for n in body["nodes"]}
    assert {"CODE_TRAVAIL_2026_ARTICLE_149", "CODE_TRAVAIL_2026_ARTICLE_150"} <= ids
    assert all(n["document_id"] for n in body["nodes"])
    assert all(e["source"] in ids and e["target"] in ids for e in body["edges"])
    assert client.get("/api/subgraph", params={"ids": ""}).status_code == 422


def test_compression_spares_stream_and_pdf():
    gz = {"Accept-Encoding": "gzip"}
    question = "Quelle est la durée légale du travail par semaine ?"
    big = client.post("/api/ask", json={"question": question}, headers=gz)
    if "gzip" not in big.headers.get("content-encoding", ""):
        pytest.skip("Compression non activée avec cette version de Starlette")
    stream = client.post("/api/ask/stream", json={"question": question}, headers=gz)
    assert "content-encoding" not in stream.headers
    pdf = client.get("/api/documents/CODE_TRAVAIL_2026/pdf", headers={**gz, "Range": "bytes=0-1023"})
    assert pdf.status_code == 206 and "content-encoding" not in pdf.headers
