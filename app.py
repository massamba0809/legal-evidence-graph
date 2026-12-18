"""LEGAL EVIDENCE GRAPH — interface Streamlit.

Lancer :  streamlit run app.py
"""
from __future__ import annotations

import streamlit as st

from config import settings
from retrieval.embeddings import get_embedder
from retrieval.search import load_corpus, search_articles
from services.pipeline import run_pipeline
from ui import components as ui
from ui.graph_visualizer import RELATION_STYLE, build_graph_figure

st.set_page_config(page_title="Legal Evidence Graph", page_icon="⚖️", layout="wide")
ui.inject_css()

EXAMPLES = [
    "Quelles sont les obligations d'un employeur ?",
    "Quelles sont les conditions de licenciement ?",
    "Dans quels cas un préavis peut-il ne pas être exigé ?",
    "Quels articles encadrent les congés ?",
]

corpus, corpus_source = load_corpus()


@st.cache_data(show_spinner=False)
def covered_examples(source: str, n: int) -> list[str]:
    """Ne propose comme exemples que les questions pour lesquelles le corpus contient des preuves."""
    return [q for q in EXAMPLES if search_articles(q, list(corpus), settings.TOP_K)]


embedder, _ = get_embedder()
ui.render_hero(corpus_source, len(corpus), settings.llm_configured(),
               f"hybride BM25 + {embedder.name.split('/')[-1]}" if embedder else "BM25")

if "question" not in st.session_state:
    st.session_state.question = ""


def _use_example(q: str) -> None:
    st.session_state.question = q
    st.session_state.run = True


question = st.text_area(
    "Votre question juridique",
    key="question",
    height=90,
    placeholder="Ex. : Dans quels cas un préavis peut-il ne pas être exigé ?",
)
c1, c2 = st.columns([1, 4])
with c1:
    analyse = st.button("⚖️ Analyser la question", type="primary", width="stretch")

examples = covered_examples(corpus_source, len(corpus))
if examples:
    st.caption("Exemples couverts par le corpus actuel :")
    cols = st.columns(len(examples))
    for col, q in zip(cols, examples):
        col.button(q, on_click=_use_example, args=(q,), width="stretch")
elif corpus:
    st.caption("Aucun des exemples prédéfinis n'est couvert par le corpus actuel.")
if not corpus:
    st.error("Aucun article chargé. Ajoutez des fichiers JSON/JSONL dans `data/processed/`.")

if analyse or st.session_state.pop("run", False):
    if not st.session_state.question.strip():
        st.warning("Saisissez une question.")
    else:
        wait = " La génération IA peut prendre jusqu'à une minute." if settings.llm_configured() else ""
        with st.status(f"Analyse en cours…{wait}", expanded=False) as status:
            st.write("Recherche documentaire et classement BM25…")
            out = run_pipeline(st.session_state.question.strip())
            st.write("Relations, dossier de preuves et génération terminés.")
            status.update(label="Analyse terminée", state="complete")
        st.session_state.last = out

out = st.session_state.get("last")
if out:
    pack, result = out["evidence_pack"], out["result"]

    ui.section("A · Réponse")
    ui.render_answer(result)

    tab_ev, tab_graph, tab_trace, tab_lim = st.tabs([
        f"B · Preuves juridiques ({pack['evidence_count']})",
        f"C · Knowledge Graph ({len(pack['graph_relations'])})",
        "D · Trace d'exécution",
        "E · Limites",
    ])
    with tab_ev:
        ui.render_evidence(pack)
    with tab_graph:
        fig = build_graph_figure(pack)
        if fig is None:
            st.info("Aucune relation entre articles n'a été retrouvée pour cette question. "
                    "Aucun graphe n'est affiché plutôt qu'un graphe fictif.")
        else:
            src = {"neo4j": "Neo4j", "demo": "relations de DÉMONSTRATION", "none": "—"}[out["graph_source"]]
            st.caption(f"Source des relations : **{src}**. Flèche = sens de la relation (source → cible). "
                       "Trait épais = relation vérifiée. Survolez les nœuds et les étiquettes pour le détail.")
            st.plotly_chart(fig, width="stretch", config={"displayModeBar": False})
            rows = [{
                "Source": f"Art. {r.get('source_number') or r['source_article_id']}",
                "Relation": r["relation_type"],
                "Sens": RELATION_STYLE.get(r["relation_type"], ("", "", "est lié à"))[2],
                "Cible": f"Art. {r.get('target_number') or r['target_article_id']}",
                "Statut": r.get("status"),
            } for r in pack["graph_relations"]]
            st.dataframe(rows, width="stretch", hide_index=True)
    with tab_trace:
        ui.render_trace(out["trace"])
    with tab_lim:
        ui.render_limitations(result)

st.markdown(
    "<div style='text-align:center;color:#9AA3B5;font-size:.78rem;margin-top:2.5rem'>"
    "Legal Evidence Graph · Information juridique, pas un conseil juridique · Vérifiez toujours les sources officielles."
    "</div>",
    unsafe_allow_html=True,
)
