import '@xyflow/react/dist/style.css'
import {
  Background,
  Handle,
  MarkerType,
  Panel,
  Position,
  ReactFlow,
  ReactFlowProvider,
  useReactFlow,
  type Edge,
  type Node,
  type NodeProps,
} from '@xyflow/react'
import { BookOpen, Crosshair, FileText, Maximize2, Minus, OctagonAlert, Plus, Route, X } from 'lucide-react'
import { memo, useCallback, useMemo, useState, type CSSProperties } from 'react'
import { Link } from 'wouter'
import { DocDot } from '@/components/brand/DocDot'
import { StatusBadge, articleStatusKind } from '@/components/guardrails/StatusBadge'
import { Button } from '@/components/ui/button'
import { documentMeta } from '@/config/documents'
import { fr } from '@/i18n/fr'
import { artLabel, docShort, relationVerb } from '@/lib/format'
import { cn } from '@/lib/utils'
import { useViewers } from '@/store/viewers'
import type { Evidence, EvidencePack, GraphRelation, GraphSource } from '@/types/api'

/* ------------------------------------------------------------------ Couleurs des liens (une par type) */
const RELATION_COLORS: Record<string, string> = {
  REFERENCES: 'var(--primary)',
  EXCEPTS: 'var(--warn)',
  COMPLEMENTS: 'var(--ok)',
  AMENDS: 'var(--accent)',
  REPEALS: 'var(--crit)',
}
const relColor = (t: string) => RELATION_COLORS[t] ?? 'var(--muted)'

type NodeState = 'normal' | 'selected' | 'neighbour' | 'path' | 'dimmed'
type ArticleNodeData = { evidence: Evidence; expert: boolean; state: NodeState; index: number; onPick: (e: Evidence) => void }
type ArticleNode = Node<ArticleNodeData, 'article'>

const COL_WIDTH = 250
const ROW_HEIGHT = 104

/* ------------------------------------------------------------------ Nœud : un article */
const ArticleNodeView = memo(function ArticleNodeView({ data }: NodeProps<ArticleNode>) {
  const e = data.evidence
  const meta = documentMeta(e.document_id, e.document_title)
  const active = data.state === 'selected'
  return (
    <div className="graph-node" style={{ '--doc': meta.color, '--doc-dark': meta.darkColor, animationDelay: `${Math.min(data.index, 12) * 40}ms` } as CSSProperties}>
      <Handle type="target" position={Position.Left} className="!size-2 !border-0 !bg-border-strong" />
      <button
        type="button"
        onClick={() => data.onPick(e)}
        aria-pressed={active}
        className={cn(
          'nodrag w-[12.5rem] rounded-xl bg-surface px-3.5 py-2.5 text-left shadow-sm transition-[box-shadow,transform,border-color] duration-200 hover:-translate-y-0.5 hover:shadow-md focus-visible:outline-3 focus-visible:outline-offset-2',
          e.origin === 'retrieved' ? 'border-2 border-[var(--doc)] dark:border-[var(--doc-dark)]' : 'border-2 border-dashed border-[var(--doc)] dark:border-[var(--doc-dark)]',
          active && 'shadow-[0_0_0_4px_var(--accent-soft),var(--shadow-md)] ring-2 ring-accent',
          data.state === 'path' && 'ring-2 ring-accent',
          e.is_repealed && 'bg-crit-bg',
        )}
      >
        <span className="flex items-center justify-between gap-1">
          <span className="font-display text-[1rem] font-semibold text-ink">{artLabel(e.article_number)}</span>
          {e.is_repealed && <OctagonAlert className="size-4 text-crit" aria-hidden />}
        </span>
        <span className="mt-1 flex items-center gap-1.5 text-[0.72rem] leading-tight text-muted">
          <span aria-hidden className="inline-block size-2 shrink-0 rounded-full bg-[var(--doc)] dark:bg-[var(--doc-dark)]" />
          <span className="line-clamp-2">{meta.short}</span>
        </span>
        {data.expert && <span className="mt-1 block truncate font-mono text-[0.62rem] text-muted">{e.article_id}</span>}
        <span className="sr-only">
          , {e.origin === 'retrieved' ? fr.status.retrieved : fr.status.related}
          {e.is_repealed ? `, ${fr.status.possibly_repealed}` : ''}
        </span>
      </button>
      <Handle type="source" position={Position.Right} className="!size-2 !border-0 !bg-border-strong" />
    </div>
  )
})

const nodeTypes = { article: ArticleNodeView }

/* ------------------------------------------------------------------ Disposition en colonnes (lisible, déterministe) */
function positions(pack: EvidencePack): Map<string, { x: number; y: number }> {
  const retrieved = pack.evidence.filter((e) => e.origin === 'retrieved')
  const retrievedIds = new Set(retrieved.map((e) => e.article_id))
  const left: Evidence[] = []
  const right: Evidence[] = []
  for (const e of pack.evidence.filter((x) => x.origin === 'related')) {
    // Un article lié qui cite un article retrouvé va à gauche (source) ; un article cité va à droite (cible).
    const citesRetrieved = pack.graph_relations.some((r) => r.source_article_id === e.article_id && retrievedIds.has(r.target_article_id))
    ;(citesRetrieved ? left : right).push(e)
  }
  const columns = [left, retrieved, right].filter((c) => c.length > 0)
  const tallest = Math.max(...columns.map((c) => c.length), 1)
  const out = new Map<string, { x: number; y: number }>()
  columns.forEach((col, ci) => {
    const offset = ((tallest - col.length) * ROW_HEIGHT) / 2
    col.forEach((e, ri) => out.set(e.article_id, { x: ci * COL_WIDTH, y: offset + ri * ROW_HEIGHT }))
  })
  return out
}

const edgeId = (r: GraphRelation) => `${r.source_article_id}-${r.target_article_id}-${r.relation_type}`

/** Plus court chemin (non orienté) entre deux articles, par parcours en largeur. */
function shortestPath(relations: GraphRelation[], from: string, to: string): { nodes: Set<string>; edges: Set<string> } | null {
  const adj = new Map<string, { other: string; edge: string }[]>()
  for (const r of relations) {
    const id = edgeId(r)
    adj.set(r.source_article_id, [...(adj.get(r.source_article_id) ?? []), { other: r.target_article_id, edge: id }])
    adj.set(r.target_article_id, [...(adj.get(r.target_article_id) ?? []), { other: r.source_article_id, edge: id }])
  }
  const prev = new Map<string, { node: string; edge: string }>()
  const seen = new Set([from])
  const queue = [from]
  while (queue.length) {
    const cur = queue.shift()!
    if (cur === to) break
    for (const { other, edge } of adj.get(cur) ?? []) {
      if (seen.has(other)) continue
      seen.add(other)
      prev.set(other, { node: cur, edge })
      queue.push(other)
    }
  }
  if (!seen.has(to)) return null
  const nodes = new Set([to])
  const edges = new Set<string>()
  let cur = to
  while (cur !== from) {
    const p = prev.get(cur)!
    edges.add(p.edge)
    nodes.add(p.node)
    cur = p.node
  }
  return { nodes, edges }
}

/* ------------------------------------------------------------------ Composant public */
export interface GraphCanvasProps {
  pack: EvidencePack
  graphSource: GraphSource
  expert: boolean
  /** compact : panneau latéral (un clic ouvre la fiche) ; full : page Graphe (sélection, détails, chemin, filtres). */
  variant?: 'compact' | 'full'
}

export function GraphCanvas(props: GraphCanvasProps) {
  return (
    <ReactFlowProvider>
      <GraphInner {...props} />
    </ReactFlowProvider>
  )
}

function GraphInner({ pack, graphSource, expert, variant = 'compact' }: GraphCanvasProps) {
  const full = variant === 'full'
  const openArticle = useViewers((s) => s.openArticle)
  const { fitView, zoomIn, zoomOut } = useReactFlow()
  const [selected, setSelected] = useState<string | null>(null)
  const [pathTarget, setPathTarget] = useState<string | null>(null)
  const types = useMemo(() => [...new Set(pack.graph_relations.map((r) => r.relation_type))], [pack.graph_relations])
  const [hidden, setHidden] = useState<Set<string>>(new Set())
  const byId = useMemo(() => new Map(pack.evidence.map((e) => [e.article_id, e])), [pack.evidence])
  const pos = useMemo(() => positions(pack), [pack])

  const visibleRelations = useMemo(
    () =>
      pack.graph_relations.filter(
        (r) => byId.has(r.source_article_id) && byId.has(r.target_article_id) && r.source_article_id !== r.target_article_id && !hidden.has(r.relation_type),
      ),
    [pack.graph_relations, byId, hidden],
  )
  const path = useMemo(() => (selected && pathTarget ? shortestPath(visibleRelations, selected, pathTarget) : null), [visibleRelations, selected, pathTarget])
  const neighbours = useMemo(() => {
    if (!selected) return null
    const set = new Set([selected])
    for (const r of visibleRelations) {
      if (r.source_article_id === selected) set.add(r.target_article_id)
      if (r.target_article_id === selected) set.add(r.source_article_id)
    }
    return set
  }, [selected, visibleRelations])

  const pick = useCallback(
    (e: Evidence) => {
      if (!full) return openArticle(e.article_id, e)
      setSelected((cur) => (cur === e.article_id ? null : e.article_id))
      setPathTarget(null)
    },
    [full, openArticle],
  )

  const nodes: ArticleNode[] = useMemo(
    () =>
      pack.evidence
        .filter((e) => pos.has(e.article_id))
        .map((e, index) => {
          const id = e.article_id
          const state: NodeState =
            id === selected ? 'selected' : path?.nodes.has(id) ? 'path' : path ? 'dimmed' : neighbours ? (neighbours.has(id) ? 'neighbour' : 'dimmed') : 'normal'
          return {
            id,
            type: 'article',
            position: pos.get(id)!,
            className: state === 'dimmed' ? 'is-dimmed' : undefined,
            data: { evidence: e, expert, state, index, onPick: pick },
          }
        }),
    [pack.evidence, pos, selected, path, neighbours, expert, pick],
  )

  const edges: Edge[] = useMemo(
    () =>
      visibleRelations.map((r) => {
        const id = edgeId(r)
        const onPath = path?.edges.has(id)
        const touching = selected != null && (r.source_article_id === selected || r.target_article_id === selected)
        const dimmed = path ? !onPath : selected != null && !touching
        const color = onPath ? 'var(--accent)' : relColor(r.relation_type)
        // Profil Particulier : traits pleins et sans statut technique (la légende des statuts est réservée à l'Agent)
        const dashed = expert && !r.verified && !onPath
        return {
          id,
          source: r.source_article_id,
          target: r.target_article_id,
          animated: Boolean(onPath),
          className: dimmed ? 'is-dimmed' : undefined,
          label: full || touching ? relationVerb(r.relation_type) : undefined,
          ariaLabel: `${artLabel(r.source_number)} ${relationVerb(r.relation_type)} ${artLabel(r.target_number)}${expert ? `, ${r.verified ? fr.status.linkVerified : fr.status.linkToVerify}` : ''}`,
          markerEnd: { type: MarkerType.ArrowClosed, width: 16, height: 16, color },
          style: { stroke: color, strokeWidth: onPath ? 3 : dashed ? 1.6 : 2.2, strokeDasharray: dashed ? '6 5' : undefined },
          labelStyle: { fontSize: 11, fontWeight: 600, fill: 'var(--ink-2)' },
          labelBgStyle: { fill: 'var(--surface)' },
          labelBgPadding: [4, 2] as [number, number],
        }
      }),
    [visibleRelations, path, selected, full, expert],
  )

  const recenter = useCallback(() => fitView({ padding: 0.18, duration: 300 }), [fitView])

  if (!pack.evidence.length) return <p className="px-2 py-8 text-center text-sm text-muted">{fr.graph.empty}</p>

  const selectedEvidence = selected ? byId.get(selected) : undefined
  const docs = [...new Set(pack.evidence.map((e) => e.document_id))]

  return (
    <div className={cn('flex h-full min-h-0 gap-4', full ? 'flex-col lg:flex-row' : 'flex-col')}>
      <figure className="flex min-h-0 min-w-0 flex-1 flex-col gap-2">
        <figcaption className="flex items-start justify-between gap-2 text-xs text-muted">
          <span>
            {expert && `${fr.graph.source[graphSource] ?? ''} · `}
            {full ? fr.graph.detailsEmpty : fr.graph.hint}
          </span>
          {!full && (
            <Button asChild variant="outline" size="sm" className="shrink-0">
              <Link href="/graphe">
                <Maximize2 aria-hidden />
                {fr.graph.fullscreen}
              </Link>
            </Button>
          )}
        </figcaption>
        <div
          className={cn('relative min-h-[20rem] flex-1 overflow-hidden rounded-xl border border-border bg-surface-2', full && 'min-h-[28rem]')}
          role="group"
          aria-label={fr.graph.ariaLabel(nodes.length, edges.length)}
        >
          <ReactFlow
            nodes={nodes}
            edges={edges}
            nodeTypes={nodeTypes}
            fitView
            fitViewOptions={{ padding: 0.18 }}
            minZoom={0.25}
            maxZoom={1.8}
            nodesDraggable
            nodesConnectable={false}
            elementsSelectable={false}
            onPaneClick={() => full && (setSelected(null), setPathTarget(null))}
            proOptions={{ hideAttribution: true }}
          >
            <Background gap={24} size={1} color="var(--border)" />
            <Panel position="bottom-right" className="!m-3">
              <div className="flex flex-col overflow-hidden rounded-lg border border-border bg-surface shadow-sm">
                <ToolButton label={fr.graph.zoomIn} onClick={() => zoomIn({ duration: 200 })}>
                  <Plus aria-hidden />
                </ToolButton>
                <ToolButton label={fr.graph.zoomOut} onClick={() => zoomOut({ duration: 200 })}>
                  <Minus aria-hidden />
                </ToolButton>
                <ToolButton label={fr.graph.recenter} onClick={recenter}>
                  <Crosshair aria-hidden />
                </ToolButton>
              </div>
            </Panel>
          </ReactFlow>
        </div>

        {/* Légende et filtres par type de lien */}
        <div className="space-y-2">
          {types.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label={fr.graph.filters}>
              {types.map((t) => {
                const on = !hidden.has(t)
                return (
                  <button
                    key={t}
                    type="button"
                    aria-pressed={on}
                    onClick={() => setHidden((h) => (on ? new Set([...h, t]) : new Set([...h].filter((x) => x !== t))))}
                    className={cn(
                      'inline-flex min-h-8 items-center gap-1.5 rounded-full border px-2.5 text-xs font-semibold transition-colors',
                      on ? 'border-border bg-surface text-ink-2 hover:border-border-strong' : 'border-dashed border-border text-muted opacity-60',
                    )}
                  >
                    <span aria-hidden className="inline-block h-0.5 w-4 rounded" style={{ background: relColor(t) }} />
                    {relationVerb(t)}
                  </button>
                )
              })}
            </div>
          )}
          <ul className="flex flex-wrap gap-x-4 gap-y-1.5 text-xs text-ink-2" aria-label={fr.graph.legend}>
            {docs.map((d) => {
              const meta = documentMeta(d)
              return (
                <li key={d} className="inline-flex items-center gap-1.5" style={{ '--doc': meta.color, '--doc-dark': meta.darkColor } as CSSProperties}>
                  <span aria-hidden className="inline-block size-2.5 rounded-full bg-[var(--doc)] dark:bg-[var(--doc-dark)]" />
                  {meta.short}
                </li>
              )
            })}
            {expert && (
              <>
                <li className="inline-flex items-center gap-1.5">
                  <span aria-hidden className="inline-block h-0.5 w-6 bg-muted" />
                  {fr.graph.legendVerified}
                </li>
                <li className="inline-flex items-center gap-1.5">
                  <span aria-hidden className="inline-block w-6 border-t-2 border-dashed border-muted" />
                  {fr.graph.legendToVerify}
                </li>
              </>
            )}
            <li className="inline-flex items-center gap-1.5">
              <span aria-hidden className="inline-block h-3 w-4 rounded border-2 border-ink-2" />
              {fr.graph.legendRetrieved}
            </li>
            <li className="inline-flex items-center gap-1.5">
              <span aria-hidden className="inline-block h-3 w-4 rounded border-2 border-dashed border-ink-2" />
              {fr.graph.legendRelated}
            </li>
          </ul>
        </div>
      </figure>

      {full && (
        <DetailsPanel
          evidence={selectedEvidence}
          relations={visibleRelations}
          byId={byId}
          expert={expert}
          pathTarget={pathTarget}
          pathFound={path}
          onPathTarget={setPathTarget}
          onClose={() => (setSelected(null), setPathTarget(null))}
          onSelect={(id) => (setSelected(id), setPathTarget(null))}
        />
      )}
    </div>
  )
}

function ToolButton({ label, onClick, children }: { label: string; onClick: () => void; children: React.ReactNode }) {
  return (
    <button type="button" onClick={onClick} aria-label={label} title={label} className="grid size-9 place-items-center text-ink-2 transition-colors hover:bg-bg-subtle hover:text-ink [&+&]:border-t [&+&]:border-border [&_svg]:size-4">
      {children}
    </button>
  )
}

/* ------------------------------------------------------------------ Panneau de détails (page Graphe) */
function DetailsPanel({
  evidence: e,
  relations,
  byId,
  expert,
  pathTarget,
  pathFound,
  onPathTarget,
  onClose,
  onSelect,
}: {
  evidence?: Evidence
  relations: GraphRelation[]
  byId: Map<string, Evidence>
  expert: boolean
  pathTarget: string | null
  pathFound: { nodes: Set<string>; edges: Set<string> } | null
  onPathTarget: (id: string | null) => void
  onClose: () => void
  onSelect: (id: string) => void
}) {
  const openArticle = useViewers((s) => s.openArticle)
  const openPdf = useViewers((s) => s.openPdf)
  if (!e) {
    return (
      <aside aria-label={fr.graph.details} className="flex shrink-0 items-center justify-center rounded-xl border border-dashed border-border p-6 text-center text-sm text-muted lg:w-[22rem]">
        {fr.graph.detailsEmpty}
      </aside>
    )
  }
  const out = relations.filter((r) => r.source_article_id === e.article_id)
  const inc = relations.filter((r) => r.target_article_id === e.article_id)
  const others = [...byId.values()].filter((x) => x.article_id !== e.article_id)
  return (
    <aside aria-label={fr.graph.details} className="doc-surface animate-rise flex shrink-0 flex-col overflow-hidden lg:w-[22rem]">
      <header className="flex items-start justify-between gap-2 border-b border-border p-4">
        <div className="min-w-0">
          <p className="flex items-center gap-2 text-xs text-muted">
            <DocDot documentId={e.document_id} />
            <span className="truncate">{docShort(e.document_id, e.document_title)}</span>
          </p>
          <h3 className="font-display mt-1 text-xl font-semibold text-ink">{fr.answer.article(e.article_number)}</h3>
          <p className="sr-only" aria-live="polite">
            {fr.graph.selected(artLabel(e.article_number))}
          </p>
        </div>
        <Button variant="ghost" size="icon-sm" onClick={onClose} aria-label={fr.graph.closeDetails}>
          <X aria-hidden />
        </Button>
      </header>
      <div className="scrollbar-thin min-h-0 flex-1 space-y-4 overflow-y-auto p-4">
        <div className="flex flex-wrap gap-1.5">
          <StatusBadge kind={e.origin} />
          <StatusBadge kind={articleStatusKind(e.status)} />
          {e.source_quality === 'ocr' && <StatusBadge kind="ocr" />}
        </div>
        <blockquote className="legal-text line-clamp-[10] border-l-2 border-accent pl-3 text-[0.98rem]">{e.excerpt}</blockquote>
        <p className="flex items-center gap-1.5 text-sm text-muted">
          <FileText className="size-4" aria-hidden />
          {fr.answer.page(e.pdf_page)}
          {expert && <span className="truncate font-mono text-xs">· {e.article_id}</span>}
        </p>
        <div className="flex flex-wrap gap-2">
          <Button size="sm" onClick={() => openArticle(e.article_id, e)}>
            <BookOpen aria-hidden />
            {fr.graph.openSheet}
          </Button>
          <Button
            size="sm"
            variant="outline"
            onClick={() => openPdf({ documentId: e.document_id, documentTitle: docShort(e.document_id, e.document_title), page: e.pdf_page, ocr: e.source_quality === 'ocr' })}
          >
            <FileText aria-hidden />
            {fr.answer.viewInText}
          </Button>
        </div>

        <LinkList title={fr.graph.linksOut} relations={out} side="target" byId={byId} onSelect={onSelect} />
        <LinkList title={fr.graph.linksIn} relations={inc} side="source" byId={byId} onSelect={onSelect} />

        <div className="space-y-2 border-t border-border pt-4">
          <label htmlFor="path-target" className="flex items-center gap-2 text-sm font-semibold text-ink">
            <Route className="size-4 text-accent" aria-hidden />
            {fr.graph.pathTo}
          </label>
          <select
            id="path-target"
            value={pathTarget ?? ''}
            onChange={(ev) => onPathTarget(ev.target.value || null)}
            className="min-h-10 w-full rounded-lg border border-border-strong bg-surface px-3 text-sm text-ink focus-visible:border-primary"
          >
            <option value="">—</option>
            {others.map((o) => (
              <option key={o.article_id} value={o.article_id}>
                {artLabel(o.article_number)} · {documentMeta(o.document_id, o.document_title).short}
              </option>
            ))}
          </select>
          {pathTarget && (
            <p className={cn('text-sm', pathFound ? 'text-ink-2' : 'text-warn')} aria-live="polite">
              {pathFound ? fr.graph.pathFound(pathFound.edges.size) : fr.graph.pathNone}{' '}
              <button type="button" className="font-semibold text-primary underline-offset-4 hover:underline" onClick={() => onPathTarget(null)}>
                {fr.graph.clearPath}
              </button>
            </p>
          )}
        </div>
      </div>
    </aside>
  )
}

function LinkList({
  title,
  relations,
  side,
  byId,
  onSelect,
}: {
  title: string
  relations: GraphRelation[]
  side: 'source' | 'target'
  byId: Map<string, Evidence>
  onSelect: (id: string) => void
}) {
  return (
    <section className="space-y-2">
      <h4 className="eyebrow">{title}</h4>
      {relations.length === 0 ? (
        <p className="text-sm text-muted">{fr.graph.noLinks}</p>
      ) : (
        <ul className="space-y-2">
          {relations.map((r) => {
            const otherId = side === 'target' ? r.target_article_id : r.source_article_id
            const other = byId.get(otherId)
            const num = side === 'target' ? r.target_number : r.source_number
            return (
              <li key={edgeId(r)} className="rounded-lg border border-border bg-surface-2 p-2.5">
                <button type="button" onClick={() => other && onSelect(otherId)} className="flex w-full items-center justify-between gap-2 text-left text-sm font-semibold text-ink hover:text-primary">
                  <span className="inline-flex items-center gap-2">
                    <span aria-hidden className="inline-block h-0.5 w-4 rounded" style={{ background: relColor(r.relation_type) }} />
                    {relationVerb(r.relation_type)} {artLabel(num)}
                  </span>
                  <StatusBadge kind={r.verified ? 'linkVerified' : 'linkToVerify'} />
                </button>
                {r.evidence_text && (
                  <p className="mt-1.5 text-xs leading-relaxed text-ink-2">
                    <span className="font-semibold text-muted">{fr.graph.whyLink} : </span>« {r.evidence_text} »
                  </p>
                )}
              </li>
            )
          })}
        </ul>
      )}
    </section>
  )
}
