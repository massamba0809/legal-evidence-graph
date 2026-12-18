import { AnimatePresence, motion } from 'framer-motion'
import { Network } from 'lucide-react'
import { useMemo, useState } from 'react'
import { articleLabel, type EvidencePack, type Run } from '../lib/api'

const RELATION_STYLE: Record<string, { color: string; verb: string }> = {
  REFERENCES: { color: '#2f5da8', verb: 'fait référence à' },
  EXCEPTS: { color: '#b23a48', verb: 'fait exception à' },
  COMPLEMENTS: { color: '#2e8b57', verb: 'complète' },
  AMENDS: { color: '#c9a227', verb: 'modifie' },
  REPEALS: { color: '#6b4c9a', verb: 'abroge' },
}
const DEFAULT_REL = { color: '#7a8699', verb: 'est lié à' }
const W = 640
const H = 420
const R_NODE = 30

type Pt = { x: number; y: number }

function layout(ids: string[], retrieved: Set<string>): Record<string, Pt> {
  const inner = ids.filter((i) => retrieved.has(i))
  const outer = ids.filter((i) => !retrieved.has(i))
  const pos: Record<string, Pt> = {}
  const cx = W / 2
  const cy = H / 2
  const place = (group: string[], radius: number, offset: number) =>
    group.forEach((id, k) => {
      if (group.length === 1 && radius < 120) {
        pos[id] = { x: cx, y: cy }
        return
      }
      const a = (2 * Math.PI * k) / group.length + offset - Math.PI / 2
      pos[id] = { x: cx + radius * Math.cos(a), y: cy + radius * Math.sin(a) * 0.82 }
    })
  place(inner, outer.length ? 95 : 140, 0)
  place(outer, 170, Math.PI / Math.max(outer.length, 1))
  return pos
}

/** Arc courbe de a vers b, raccourci pour s'arrêter au bord des nœuds. */
function edgePath(a: Pt, b: Pt, bend: number) {
  const dx = b.x - a.x
  const dy = b.y - a.y
  const d = Math.hypot(dx, dy) || 1
  const ux = dx / d
  const uy = dy / d
  const s = { x: a.x + ux * (R_NODE + 2), y: a.y + uy * (R_NODE + 2) }
  const e = { x: b.x - ux * (R_NODE + 8), y: b.y - uy * (R_NODE + 8) }
  const m = { x: (s.x + e.x) / 2 - uy * bend, y: (s.y + e.y) / 2 + ux * bend }
  return { d: `M ${s.x} ${s.y} Q ${m.x} ${m.y} ${e.x} ${e.y}`, mid: { x: (s.x + 2 * m.x + e.x) / 4, y: (s.y + 2 * m.y + e.y) / 4 } }
}

interface Props {
  run: Run
  onSelect: (articleId: string) => void
}

export function EvidenceGraph({ run, onSelect }: Props) {
  const pack: EvidencePack = run.evidence_pack
  const [hover, setHover] = useState<{ x: number; y: number; html: React.ReactNode } | null>(null)

  const model = useMemo(() => {
    const evidence = new Map(pack.evidence.map((e) => [e.article_id, e]))
    const ids: string[] = []
    const add = (id: string) => { if (!ids.includes(id)) ids.push(id) }
    pack.evidence.filter((e) => e.origin === 'retrieved').forEach((e) => add(e.article_id))
    pack.graph_relations.forEach((r) => { add(r.source_article_id); add(r.target_article_id) })
    const retrieved = new Set(pack.evidence.filter((e) => e.origin === 'retrieved').map((e) => e.article_id))
    return { evidence, ids, retrieved, pos: layout(ids, retrieved) }
  }, [pack])

  if (!pack.graph_relations.length) {
    return (
      <div className="card graph-empty">
        <Network size={36} aria-hidden />
        <p style={{ margin: '10px 0 4px', fontWeight: 600, color: 'var(--navy-900)' }}>Aucune relation retrouvée</p>
        <p style={{ margin: 0, fontSize: '0.88rem' }}>
          Aucune relation entre articles n'a été trouvée pour cette question. Aucun graphe n'est affiché plutôt qu'un graphe fictif.
        </p>
      </div>
    )
  }

  const { evidence, ids, retrieved, pos } = model
  const label = (id: string) => articleLabel(evidence.get(id)?.article_number, id)
  const types = [...new Set(pack.graph_relations.map((r) => r.relation_type))]
  const nodeDelay = (i: number) => 0.15 + i * 0.12
  const edgeDelay = (i: number) => nodeDelay(ids.length) + 0.2 + i * 0.35
  const source = { neo4j: 'Neo4j', json_fallback: 'secours JSON (Neo4j injoignable)', demo: 'relations de DÉMONSTRATION', none: '—' }[run.graph_source] ?? run.graph_source

  return (
    <div className="card graph-card" style={{ position: 'relative' }}>
      <div className="graph-source">Source des relations : <b>{source}</b> · cliquez un article pour voir sa preuve</div>
      <svg
        className="graph-svg" viewBox={`0 0 ${W} ${H}`} role="img"
        aria-label={`Graphe de ${ids.length} articles et ${pack.graph_relations.length} relations : ` +
          pack.graph_relations.map((r) => `${label(r.source_article_id)} ${r.relation_type} ${label(r.target_article_id)}`).join(', ')}
      >
        <defs>
          {types.map((t) => (
            <marker key={t} id={`arrow-${t}`} viewBox="0 0 10 10" refX="5" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
              <path d="M 0 0 L 10 5 L 0 10 z" fill={(RELATION_STYLE[t] ?? DEFAULT_REL).color} />
            </marker>
          ))}
          <radialGradient id="glow"><stop offset="0%" stopColor="#c9a227" stopOpacity="0.35" /><stop offset="100%" stopColor="#c9a227" stopOpacity="0" /></radialGradient>
        </defs>

        {pack.graph_relations.map((r, i) => {
          const a = pos[r.source_article_id]
          const b = pos[r.target_article_id]
          if (!a || !b) return null
          const st = RELATION_STYLE[r.relation_type] ?? DEFAULT_REL
          const { d, mid } = edgePath(a, b, 26)
          const status = (r.verified ? 'vérifiée' : r.status === 'demo' ? 'démonstration' : 'non vérifiée')
            + (r.source_method ? ` · ${r.source_method}` : '') + (r.confidence != null ? ` · confiance ${r.confidence}` : '')
          return (
            <g key={`${r.source_article_id}-${r.target_article_id}-${r.relation_type}`}>
              <motion.path
                d={d} fill="none" stroke={st.color} strokeWidth={r.verified ? 3.2 : 2.2} strokeLinecap="round"
                strokeOpacity={r.verified ? 1 : 0.7} markerEnd={`url(#arrow-${r.relation_type})`}
                initial={{ pathLength: 0 }} animate={{ pathLength: 1 }}
                transition={{ duration: 0.7, delay: edgeDelay(i), ease: 'easeInOut' }}
              />
              <motion.g
                initial={{ opacity: 0, scale: 0.7 }} animate={{ opacity: 1, scale: 1 }}
                transition={{ delay: edgeDelay(i) + 0.55, type: 'spring', stiffness: 300, damping: 20 }}
                style={{ transformOrigin: `${mid.x}px ${mid.y}px`, cursor: 'help' }}
                onMouseEnter={() => setHover({
                  x: mid.x, y: mid.y,
                  html: <><b>{label(r.source_article_id)}</b> {st.verb} <b>{label(r.target_article_id)}</b><br />Type : {r.relation_type} · relation {status}</>,
                })}
                onMouseLeave={() => setHover(null)}
              >
                <rect x={mid.x - 50} y={mid.y - 11} width={100} height={22} rx={11} fill="#fff" stroke={st.color} strokeWidth={1.4} />
                <text x={mid.x} y={mid.y + 4} textAnchor="middle" fontSize="10.5" fontWeight="700" fill={st.color} fontFamily="Inter, sans-serif" letterSpacing="0.06em">
                  {r.relation_type}
                </text>
              </motion.g>
            </g>
          )
        })}

        {ids.map((id, i) => {
          const p = pos[id]
          const ev = evidence.get(id)
          const isRetrieved = retrieved.has(id)
          const fill = !ev ? '#b8c0cc' : isRetrieved ? '#0f1f3d' : '#c9a227'
          return (
            <motion.g
              key={id}
              initial={{ opacity: 0, scale: 0 }} animate={{ opacity: 1, scale: 1 }}
              transition={{ delay: nodeDelay(i), type: 'spring', stiffness: 260, damping: 16 }}
              whileHover={{ scale: 1.08 }}
              style={{ transformOrigin: `${p.x}px ${p.y}px`, cursor: ev ? 'pointer' : 'default' }}
              onClick={() => ev && onSelect(id)}
              onMouseEnter={() => setHover({
                x: p.x, y: p.y - R_NODE,
                html: ev ? <><b>{label(id)}</b>{ev.is_repealed ? ' (possiblement abrogé)' : ''} — {ev.document_id} — {isRetrieved ? 'retrouvé par la recherche' : `lié via ${ev.linked_via}`}<br />p. {ev.pdf_page ?? '?'} · {ev.content.slice(0, 110)}…</> : <><b>{label(id)}</b> — hors dossier de preuves</>,
              })}
              onMouseLeave={() => setHover(null)}
              tabIndex={ev ? 0 : -1}
              onKeyDown={(e) => { if (ev && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); onSelect(id) } }}
              role={ev ? 'button' : undefined}
              aria-label={ev ? `${label(id)}, voir la preuve` : undefined}
            >
              {isRetrieved && <circle cx={p.x} cy={p.y} r={R_NODE + 16} fill="url(#glow)" />}
              <circle cx={p.x} cy={p.y} r={R_NODE} fill={fill} stroke="#fff" strokeWidth={4} />
              {isRetrieved && <circle cx={p.x} cy={p.y} r={R_NODE + 4} fill="none" stroke="#c9a227" strokeWidth={1.5} strokeOpacity={0.6} />}
              {ev?.is_repealed && <circle cx={p.x} cy={p.y} r={R_NODE + 7} fill="none" stroke="#b23a48" strokeWidth={2} strokeDasharray="4 4" />}
              <text x={p.x} y={p.y + 4} textAnchor="middle" fontSize="12.5" fontWeight="700" fill="#fff" fontFamily="Inter, sans-serif">
                {label(id)}
              </text>
            </motion.g>
          )
        })}
      </svg>

      <AnimatePresence>
        {hover && (
          <div
            key="tip"
            style={{ position: 'absolute', left: `${(hover.x / W) * 100}%`, top: `calc(${(hover.y / H) * 100}% * 0.92 + 28px)`, transform: 'translate(-50%, calc(-100% - 8px))', pointerEvents: 'none', zIndex: 5 }}
          >
            <motion.div className="graph-tooltip" style={{ position: 'static' }} initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
              {hover.html}
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      <div className="graph-legend">
        <span className="legend-item"><span className="legend-dot" style={{ background: '#0f1f3d' }} />Article retrouvé</span>
        <span className="legend-item"><span className="legend-dot" style={{ background: '#c9a227' }} />Article lié</span>
        {types.map((t) => (
          <span key={t} className="legend-item">
            <span className="legend-swatch" style={{ background: (RELATION_STYLE[t] ?? DEFAULT_REL).color }} />{t}
          </span>
        ))}
        {pack.evidence.some((e) => e.is_repealed) && (
          <span className="legend-item"><span className="legend-dot" style={{ border: '2px dashed #b23a48', background: 'transparent' }} />Possiblement abrogé</span>
        )}
        <span className="legend-item" style={{ color: 'var(--ink-400)' }}>Trait épais = relation vérifiée</span>
      </div>
    </div>
  )
}
