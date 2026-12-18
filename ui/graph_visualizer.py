"""Visualisation interactive (Plotly) des articles et relations RÉELLEMENT retrouvés."""
from __future__ import annotations

import math

import plotly.graph_objects as go

RELATION_STYLE = {
    "REFERENCES": ("#2F5DA8", "solid", "fait référence à"),
    "EXCEPTS": ("#B23A48", "dash", "fait exception à"),
    "COMPLEMENTS": ("#2E8B57", "solid", "complète"),
    "AMENDS": ("#C9A227", "dot", "modifie"),
    "REPEALS": ("#6B4C9A", "dashdot", "abroge"),
}
DEFAULT_STYLE = ("#7A8699", "dot", "est lié à")
NAVY, GOLD = "#0F1F3D", "#C9A227"


def _layout(ids: list[str], retrieved: set[str]) -> dict[str, tuple[float, float]]:
    """Articles retrouvés sur un cercle intérieur, articles liés sur un cercle extérieur."""
    inner = [i for i in ids if i in retrieved]
    outer = [i for i in ids if i not in retrieved]
    pos = {}
    for group, radius, offset in ((inner, 1.0 if outer else 1.4, 0.0), (outer, 2.2, math.pi / max(len(outer), 1))):
        n = len(group)
        for k, aid in enumerate(group):
            if n == 1 and radius < 2:
                pos[aid] = (0.0, 0.0)
                continue
            a = 2 * math.pi * k / max(n, 1) + offset + math.pi / 2
            pos[aid] = (radius * math.cos(a), radius * math.sin(a))
    return pos


def build_graph_figure(evidence_pack: dict) -> go.Figure | None:
    relations = evidence_pack.get("graph_relations", [])
    if not relations:
        return None
    evidence = {e["article_id"]: e for e in evidence_pack.get("evidence", [])}
    ids: list[str] = []
    for r in relations:
        for end in (r["source_article_id"], r["target_article_id"]):
            if end not in ids:
                ids.append(end)
    retrieved = {aid for aid, e in evidence.items() if e["origin"] == "retrieved"}
    pos = _layout(ids, retrieved)

    def label(aid: str) -> str:
        num = evidence.get(aid, {}).get("article_number")
        return f"Art. {num}" if num else aid.split("_")[-1]

    fig = go.Figure()
    annotations = []
    seen_types = set()
    for r in relations:
        (x0, y0), (x1, y1) = pos[r["source_article_id"]], pos[r["target_article_id"]]
        color, dash, verb = RELATION_STYLE.get(r["relation_type"], DEFAULT_STYLE)
        verified = r.get("verified", False)
        fig.add_trace(go.Scatter(
            x=[x0, x1], y=[y0, y1], mode="lines",
            line=dict(color=color, width=3 if verified else 2, dash=dash),
            opacity=1 if verified else 0.75,
            hoverinfo="skip", showlegend=r["relation_type"] not in seen_types,
            name=r["relation_type"], legendgroup=r["relation_type"],
        ))
        seen_types.add(r["relation_type"])
        # Flèche orientée source -> cible (s'arrête au bord du nœud)
        dx, dy = x1 - x0, y1 - y0
        dist = math.hypot(dx, dy) or 1
        shrink = 0.22 / dist
        annotations.append(dict(
            x=x1 - dx * shrink, y=y1 - dy * shrink, ax=x0 + dx * shrink, ay=y0 + dy * shrink,
            xref="x", yref="y", axref="x", ayref="y", showarrow=True,
            arrowhead=3, arrowsize=1.4, arrowwidth=2, arrowcolor=color, text="",
        ))
        mx, my = (x0 + x1) / 2, (y0 + y1) / 2
        status = "vérifiée" if verified else ("démonstration" if r.get("status") == "demo" else "non vérifiée")
        fig.add_trace(go.Scatter(
            x=[mx], y=[my], mode="markers+text",
            marker=dict(size=10, color="white", line=dict(color=color, width=2)),
            text=[r["relation_type"]], textposition="top center",
            textfont=dict(size=10, color=color), showlegend=False,
            hovertemplate=f"<b>{label(r['source_article_id'])}</b> {verb} <b>{label(r['target_article_id'])}</b>"
                          f"<br>Type : {r['relation_type']}<br>Statut : {status}<extra></extra>",
        ))

    for group, color, size, name in (
        ([i for i in ids if i in retrieved], NAVY, 46, "Article retrouvé (BM25)"),
        ([i for i in ids if i not in retrieved and i in evidence], GOLD, 38, "Article lié (graphe)"),
        ([i for i in ids if i not in evidence], "#B8C0CC", 32, "Article hors dossier"),
    ):
        if not group:
            continue
        hover = []
        for aid in group:
            e = evidence.get(aid, {})
            snippet = (e.get("content") or "texte non disponible")[:140]
            hover.append(f"<b>{label(aid)}</b><br>{e.get('document_title', '')}<br>p. {e.get('pdf_page', '?')}"
                         f" — statut : {e.get('status', '?')}<br><i>{snippet}…</i>")
        fig.add_trace(go.Scatter(
            x=[pos[i][0] for i in group], y=[pos[i][1] for i in group], mode="markers+text",
            marker=dict(size=size, color=color, line=dict(color="white", width=3)),
            text=[label(i) for i in group], textfont=dict(color="white", size=11, family="Inter, sans-serif"),
            hovertext=hover, hoverinfo="text", name=name,
        ))

    fig.update_layout(
        annotations=annotations, height=460, margin=dict(l=10, r=10, t=10, b=10),
        plot_bgcolor="white", paper_bgcolor="white", hovermode="closest",
        legend=dict(orientation="h", yanchor="bottom", y=-0.12, x=0, font=dict(size=11)),
        xaxis=dict(visible=False, range=[-3, 3]), yaxis=dict(visible=False, range=[-2.8, 2.8], scaleanchor="x"),
        hoverlabel=dict(bgcolor="white", font_size=12),
    )
    return fig
