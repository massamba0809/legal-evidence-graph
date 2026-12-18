"""Composants Streamlit : style, en-tête, cartes de preuves, trace, limites."""
from __future__ import annotations

import html

import streamlit as st

NAVY, GOLD = "#0F1F3D", "#C9A227"

CSS = """
<style>
@import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=Playfair+Display:wght@600;700&display=swap');
html, body, [class*="css"], .stMarkdown { font-family: 'Inter', sans-serif; }
.stApp { background: #F7F8FB; }
.block-container { padding-top: 2rem; max-width: 1180px; }
h1, h2, h3 { color: #0F1F3D; }

.leg-hero { background: linear-gradient(135deg, #0F1F3D 0%, #1B3260 100%); border-radius: 18px;
  padding: 2.2rem 2.4rem; color: #fff; margin-bottom: 1.4rem; border-bottom: 4px solid #C9A227; }
.leg-hero .brand { font-family: 'Playfair Display', serif; font-size: 2.3rem; letter-spacing: .06em; margin: 0; }
.leg-hero .brand span { color: #C9A227; }
.leg-hero .tagline { color: #E6D9A8; font-size: 1.02rem; margin-top: .35rem; }
.leg-hero .desc { color: #C9D3E6; font-size: .93rem; margin-top: .8rem; max-width: 760px; line-height: 1.55; }
.leg-pill { display: inline-block; padding: .18rem .65rem; border-radius: 999px; font-size: .72rem;
  font-weight: 600; letter-spacing: .03em; margin-right: .35rem; }
.pill-ok { background: #E3F3EA; color: #1E6B43; } .pill-warn { background: #FFF3D6; color: #8A6300; }
.pill-err { background: #FBE4E6; color: #9A2533; } .pill-navy { background: #E6EBF5; color: #0F1F3D; }
.pill-gold { background: #F7EDCC; color: #7A5E00; }

.leg-section { font-size: .78rem; font-weight: 700; letter-spacing: .14em; color: #C9A227;
  text-transform: uppercase; margin: 1.6rem 0 .5rem 0; }
.leg-card { background: #fff; border: 1px solid #E3E7EF; border-radius: 14px; padding: 1.2rem 1.4rem;
  margin-bottom: .9rem; box-shadow: 0 1px 3px rgba(15,31,61,.05); }
.leg-answer { border-left: 5px solid #0F1F3D; }
.leg-refuse { border-left: 5px solid #B23A48; background: #FFF8F8; }
.leg-ev-head { display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: .4rem; }
.leg-ev-num { font-family: 'Playfair Display', serif; font-size: 1.25rem; color: #0F1F3D; font-weight: 700; }
.leg-ev-doc { color: #5A6478; font-size: .85rem; margin: .15rem 0 .7rem 0; }
.leg-quote { background: #FAF7EC; border-left: 3px solid #C9A227; padding: .8rem 1rem; border-radius: 6px;
  font-family: Georgia, serif; color: #1F2633; line-height: 1.6; font-size: .95rem; white-space: pre-wrap; }
.leg-meta { color: #5A6478; font-size: .8rem; margin-top: .6rem; }
.leg-meta a { color: #2F5DA8; }
.leg-step { display: flex; gap: .9rem; padding: .55rem 0; border-bottom: 1px dashed #E3E7EF; }
.leg-step:last-child { border-bottom: none; }
.leg-step .dot { width: 26px; height: 26px; border-radius: 50%; display: flex; align-items: center;
  justify-content: center; font-size: .75rem; font-weight: 700; color: #fff; flex-shrink: 0; }
.leg-step .t { font-weight: 600; color: #0F1F3D; font-size: .92rem; }
.leg-step .d { color: #5A6478; font-size: .84rem; }
.leg-demo-banner { background: #FFF3D6; border: 1px solid #E8C766; color: #6B4E00; padding: .7rem 1rem;
  border-radius: 10px; font-size: .88rem; margin-bottom: 1rem; }
.stButton > button[kind="primary"] { background: #0F1F3D; border: 1px solid #0F1F3D; border-radius: 10px;
  font-weight: 600; padding: .55rem 1.4rem; }
.stButton > button[kind="primary"]:hover { background: #1B3260; border-color: #C9A227; }
.stButton > button[kind="secondary"] { border-radius: 999px; border: 1px solid #D5DBE6; color: #0F1F3D;
  font-size: .85rem; background: #fff; }
.stButton > button[kind="secondary"]:hover { border-color: #C9A227; color: #7A5E00; }
.stTextArea textarea { border-radius: 12px; font-size: 1rem; }
</style>
"""

MODE_PILL = {
    "llm": ("pill-ok", "Réponse IA fondée sur les preuves"),
    "fallback": ("pill-warn", "Mode dégradé — extraits sans interprétation"),
    "no_evidence": ("pill-err", "NO EVIDENCE, NO ANSWER"),
    "blocked": ("pill-err", "Bloquée par les garde-fous"),
}


def esc(x) -> str:
    return html.escape(str(x if x is not None else ""))


def inject_css() -> None:
    st.markdown(CSS, unsafe_allow_html=True)


def render_hero(corpus_source: str, n_articles: int, llm_on: bool, search_label: str = "BM25") -> None:
    src_pill = {"processed": ("pill-ok", "Corpus réel"), "demo": ("pill-warn", "Corpus de démonstration"),
                "empty": ("pill-err", "Corpus vide")}[corpus_source]
    st.markdown(
        f"""<div class="leg-hero">
        <div class="brand">LEGAL <span>EVIDENCE</span> GRAPH</div>
        <div class="tagline">Explorez les preuves. Comprenez les relations. Vérifiez les fondements juridiques.</div>
        <div class="desc">Assistant d'information juridique en droit du travail sénégalais. Chaque réponse est construite
        à partir d'articles retrouvés dans le corpus, de leurs relations dans le graphe juridique, et affiche ses sources
        exactes. <b style="color:#E6D9A8">No evidence, no answer.</b></div>
        <div style="margin-top:1rem">
          <span class="leg-pill {src_pill[0]}">{src_pill[1]} · {n_articles} articles</span>
          <span class="leg-pill pill-navy">Recherche : {esc(search_label)}</span>
          <span class="leg-pill {'pill-ok' if llm_on else 'pill-warn'}">{'LLM configuré' if llm_on else 'LLM non configuré — mode extraits'}</span>
        </div></div>""",
        unsafe_allow_html=True,
    )
    if corpus_source == "demo":
        st.markdown(
            '<div class="leg-demo-banner">⚠️ <b>Données de démonstration.</b> Les articles affichés sont des textes '
            "fictifs rédigés pour tester l'application ; ils ne reproduisent pas le Code du travail du Sénégal. "
            "Le corpus réel est utilisé automatiquement dès que <code>data/processed/</code> contient des articles.</div>",
            unsafe_allow_html=True,
        )


def section(title: str) -> None:
    st.markdown(f'<div class="leg-section">{esc(title)}</div>', unsafe_allow_html=True)


def render_security(result: dict) -> None:
    """Message de sécurité public : aucun score, aucun détecteur."""
    sec = result.get("security") or {}
    if sec.get("status") == "refused":
        ref = f"<div class='leg-meta'>Référence : <code>{esc(sec['incident_id'])}</code></div>" if sec.get("incident_id") else ""
        st.markdown(
            f"""<div class="leg-card leg-refuse"><div class="leg-ev-num" style="color:#9A2533">🛡️ {esc(sec['title'])}</div>
            <p style="margin:.6rem 0 0;color:#3A4357">{esc(sec['message'])}</p>{ref}</div>""",
            unsafe_allow_html=True)
    elif sec.get("status") == "notice":
        for n in sec.get("notices") or []:
            st.info(n, icon=":material/shield:")


def render_answer(result: dict) -> None:
    if result["generation_mode"] == "blocked":
        render_security(result)
        return
    render_security(result)
    pill_cls, pill_txt = MODE_PILL[result["generation_mode"]]
    model = f" · {esc(result['model'])}" if result.get("model") else ""
    card_cls = "leg-refuse" if result["generation_mode"] in ("no_evidence", "blocked") else "leg-answer"
    st.markdown(f'<div class="leg-card {card_cls}"><span class="leg-pill {pill_cls}">{pill_txt}{model}</span></div>',
                unsafe_allow_html=True)
    with st.container(border=True):
        if result["generation_mode"] == "llm":
            st.markdown("##### Réponse synthétique")
        st.markdown(result["answer"])
        if result.get("explanation"):
            st.markdown("##### Explication")
            st.markdown(result["explanation"])
        if result["generation_mode"] == "llm" and result["citations"]:
            st.markdown("##### Fondements juridiques")
            for c in result["citations"]:
                st.markdown(f"- **Article {c['article_number']}** ({c['document_title']}, p. {c['pdf_page']}) — "
                            f"« {c['quote']} » ✅ *citation vérifiée dans le texte source*")
        if result.get("rejected_citations"):
            with st.expander(f"⚠️ {len(result['rejected_citations'])} citation(s) du modèle rejetée(s)"):
                for r in result["rejected_citations"]:
                    st.markdown(f"- `{r.get('evidence_id')}` — {r['reason']} : « {r.get('quote', '')} »")


def _status_pill(ev: dict) -> str:
    if ev.get("is_repealed"):
        by = f" par {esc(ev['repealed_by'])}" if ev.get("repealed_by") else ""
        return f'<span class="leg-pill pill-err">Possiblement abrogé{by}</span>'
    if ev["is_demo"]:
        return '<span class="leg-pill pill-warn">DÉMO — non officiel</span>'
    if ev["source_verified"]:
        return '<span class="leg-pill pill-ok">Source vérifiée</span>'
    return f'<span class="leg-pill pill-warn">Statut : {esc(ev.get("status") or "inconnu")} — à vérifier</span>'


def render_evidence(pack: dict) -> None:
    if not pack["evidence"]:
        st.info("Aucune preuve documentaire n'a été retrouvée pour cette question.")
        return
    for ev in pack["evidence"]:
        if ev["origin"] == "retrieved":
            parts = []
            if ev.get("bm25_score") is not None:
                parts.append(f"BM25 {ev['bm25_score']}")
            if ev.get("semantic_score") is not None:
                parts.append(f"sim. {ev['semantic_score']}")
            label = {"bm25": "Retrouvé", "bm25+semantic": "Retrouvé · hybride",
                     "semantic": "Retrouvé · sémantique seule"}.get(ev.get("retrieval_method"), "Retrouvé")
            cls = "pill-warn" if ev.get("retrieval_method") == "semantic" else "pill-navy"
            origin = f'<span class="leg-pill {cls}">{label} · {esc(" · ".join(parts))}</span>'
        else:
            linked = "vérifiée" if ev.get("link_verified") else "non vérifiée"
            origin = f'<span class="leg-pill pill-gold">Lié via {esc(ev.get("linked_via"))} (relation {linked})</span>'
        url = ev.get("source_url") or ""
        link = f'<a href="{esc(url)}" target="_blank">{esc(url)}</a>' if url.startswith("http") else esc(url or "—")
        rels = "".join(
            f'<span class="leg-pill pill-navy">{esc(r["relation_type"])} '
            f'{"→" if r["source_article_id"] == ev["article_id"] else "←"} '
            f'{esc((r["target_article_id"] if r["source_article_id"] == ev["article_id"] else r["source_article_id"]).split("_")[-1])}</span>'
            for r in ev["relations"]
        )
        terms = ", ".join(ev.get("matched_terms") or [])
        st.markdown(
            f"""<div class="leg-card">
            <div class="leg-ev-head"><div class="leg-ev-num">Article {esc(ev['article_number'])}</div>
              <div>{origin}{_status_pill(ev)}</div></div>
            <div class="leg-ev-doc">{esc(ev['document_title'])} · <code>{esc(ev['document_id'])}</code></div>
            <div class="leg-quote">{esc(ev['excerpt'])}{'…' if ev['excerpt_truncated'] else ''}</div>
            <div class="leg-meta">📄 Page PDF : <b>{esc(ev['pdf_page'])}</b> &nbsp;·&nbsp; 🔗 Source : {link}
            {'&nbsp;·&nbsp; Termes : ' + esc(terms) if terms else ''}</div>
            {'<div style="margin-top:.5rem">' + rels + '</div>' if rels else ''}
            </div>""",
            unsafe_allow_html=True,
        )
        if ev["excerpt_truncated"]:
            with st.expander(f"Texte intégral — Article {ev['article_number']}"):
                st.text(ev["content"])
    st.caption("Les scores BM25 (lexical) et de similarité (sémantique) mesurent une proximité avec la question. Ce n'est ni une probabilité ni un "
               "indicateur de validité juridique ; le nombre de preuves ne l'est pas non plus.")


def trace_html(trace: list[dict], pending: bool = False) -> str:
    color = {"ok": "#2E8B57", "warning": "#C9A227", "error": "#B23A48", "pending": "#B8C0CC"}
    if pending:
        trace = trace + [{"step": "Génération de la réponse", "detail": "En cours…", "ms": 0, "status": "pending"}]
    rows = "".join(
        f"""<div class="leg-step"><div class="dot" style="background:{color[s['status']]}">{i}</div>
        <div><div class="t">{esc(s['step'])} <span style="color:#9AA3B5;font-weight:400;font-size:.78rem">{'· ' + str(s['ms']) + ' ms' if s['status'] != 'pending' else ''}</span></div>
        <div class="d">{esc(s['detail'])}</div></div></div>"""
        for i, s in enumerate(trace, 1)
    )
    return f'<div class="leg-card">{rows}</div>'


def render_trace(trace: list[dict]) -> None:
    st.markdown(trace_html(trace), unsafe_allow_html=True)


def render_limitations(result: dict) -> None:
    items = list(dict.fromkeys(result.get("limitations", [])))
    body = "".join(f"<li style='margin-bottom:.35rem'>{esc(x)}</li>" for x in items)
    st.markdown(f'<div class="leg-card" style="border-left:5px solid #C9A227"><ul style="margin:0;padding-left:1.1rem;'
                f'color:#3A4357;font-size:.9rem">{body}</ul></div>', unsafe_allow_html=True)
