import '@xyflow/react/dist/style.css'
import { Background, Controls, Handle, MarkerType, Position, ReactFlow, type Edge, type Node, type NodeProps } from '@xyflow/react'
import { OctagonAlert } from 'lucide-react'
import { memo, useMemo, type CSSProperties } from 'react'
import { documentMeta } from '@/config/documents'
import { fr } from '@/i18n/fr'
import { artLabel, relationVerb } from '@/lib/format'
import { cn } from '@/lib/utils'
import { useViewers } from '@/store/viewers'
import type { Evidence, EvidencePack, GraphSource } from '@/types/api'

type ArticleNodeData = { evidence: Evidence; expert: boolean }
type ArticleNode = Node<ArticleNodeData, 'article'>

const COL_WIDTH = 230
const ROW_HEIGHT = 96

/** Nœud : un article, couleur de son document ; bouton focalisable (clavier) qui ouvre la fiche. */
const ArticleNodeView = memo(function ArticleNodeView({ data }: NodeProps<ArticleNode>) {
  const e = data.evidence
  const meta = documentMeta(e.document_id, e.document_title)
  const openArticle = useViewers((s) => s.openArticle)
  return (
    <div style={{ '--doc': meta.color, '--doc-dark': meta.darkColor } as CSSProperties}>
      <Handle type="target" position={Position.Left} className="!size-2 !border-0 !bg-border-strong" />
      <button
        type="button"
        onClick={() => openArticle(e.article_id, e)}
        className={cn(
          'nodrag w-[11.5rem] rounded-xl border-2 bg-surface px-3 py-2 text-left shadow-sm transition-shadow hover:shadow-md focus-visible:outline-3 focus-visible:outline-offset-2',
          e.origin === 'retrieved' ? 'border-[var(--doc)] dark:border-[var(--doc-dark)]' : 'border-dashed border-[var(--doc)] dark:border-[var(--doc-dark)]',
          e.is_repealed && 'outline outline-2 outline-offset-2 outline-dashed outline-crit',
        )}
      >
        <span className="flex items-center justify-between gap-1">
          <span className="text-[0.95rem] font-bold text-ink">{artLabel(e.article_number)}</span>
          {e.is_repealed && <OctagonAlert className="size-4 text-crit" aria-hidden />}
        </span>
        <span className="mt-0.5 flex items-center gap-1.5 text-[0.72rem] leading-tight text-muted">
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

/** Disposition en colonnes : articles cités à gauche, retrouvés au centre, articles qui les citent à droite. */
function layout(pack: EvidencePack, expert: boolean): { nodes: ArticleNode[]; edges: Edge[] } {
  // Profil Particulier : traits pleins et sans statut technique (la légende des statuts est réservée à l'Agent)
  const dashed = (verified: boolean) => expert && !verified
  const retrieved = pack.evidence.filter((e) => e.origin === 'retrieved')
  const retrievedIds = new Set(retrieved.map((e) => e.article_id))
  const left: Evidence[] = []
  const right: Evidence[] = []
  for (const e of pack.evidence.filter((x) => x.origin === 'related')) {
    // L'article lié cite un article retrouvé -> à gauche (source) ; il est cité -> à droite (cible).
    const citesRetrieved = pack.graph_relations.some((r) => r.source_article_id === e.article_id && retrievedIds.has(r.target_article_id))
    ;(citesRetrieved ? left : right).push(e)
  }
  const columns: Evidence[][] = [left, retrieved, right].filter((c) => c.length > 0)
  const tallest = Math.max(...columns.map((c) => c.length), 1)
  const nodes: ArticleNode[] = []
  columns.forEach((col, ci) => {
    const offset = ((tallest - col.length) * ROW_HEIGHT) / 2
    col.forEach((e, ri) => {
      nodes.push({ id: e.article_id, type: 'article', position: { x: ci * COL_WIDTH, y: offset + ri * ROW_HEIGHT }, data: { evidence: e, expert } })
    })
  })
  const present = new Set(nodes.map((n) => n.id))
  const edges: Edge[] = pack.graph_relations
    .filter((r) => present.has(r.source_article_id) && present.has(r.target_article_id) && r.source_article_id !== r.target_article_id)
    .map((r) => ({
      id: `${r.source_article_id}-${r.target_article_id}-${r.relation_type}`,
      source: r.source_article_id,
      target: r.target_article_id,
      label: relationVerb(r.relation_type),
      ariaLabel: `${artLabel(r.source_number)} ${relationVerb(r.relation_type)} ${artLabel(r.target_number)}${expert ? `, ${r.verified ? fr.status.linkVerified : fr.status.linkToVerify}` : ''}`,
      markerEnd: { type: MarkerType.ArrowClosed, width: 16, height: 16, color: r.relation_type === 'EXCEPTS' ? 'var(--warn)' : 'var(--muted)' },
      style: {
        stroke: r.relation_type === 'EXCEPTS' ? 'var(--warn)' : 'var(--muted)',
        strokeWidth: dashed(r.verified) ? 1.6 : 2.2,
        strokeDasharray: dashed(r.verified) ? '6 5' : undefined,
      },
      labelStyle: { fontSize: 11, fontWeight: 600, fill: 'var(--ink-2)' },
      labelBgStyle: { fill: 'var(--surface)' },
      labelBgPadding: [4, 2] as [number, number],
    }))
  return { nodes, edges }
}

/** Sous-graphe interactif de la réponse (chargé à la demande). */
export default function SubgraphView({ pack, graphSource, expert }: { pack: EvidencePack; graphSource: GraphSource; expert: boolean }) {
  const { nodes, edges } = useMemo(() => layout(pack, expert), [pack, expert])
  const docs = useMemo(() => [...new Set(pack.evidence.map((e) => e.document_id))], [pack.evidence])
  if (!pack.evidence.length) return <p className="px-2 py-8 text-center text-sm text-muted">{fr.graph.empty}</p>
  return (
    <figure className="flex h-full min-h-[24rem] flex-col gap-2">
      <figcaption className="text-xs text-muted">
        {expert ? `${fr.graph.source[graphSource] ?? ''} · ${fr.graph.hint}` : fr.graph.hint}
      </figcaption>
      <div className="relative min-h-[20rem] flex-1 overflow-hidden rounded-xl border border-border bg-surface-2" role="group" aria-label={fr.graph.ariaLabel(nodes.length, edges.length)}>
        <ReactFlow
          nodes={nodes}
          edges={edges}
          nodeTypes={nodeTypes}
          fitView
          fitViewOptions={{ padding: 0.18 }}
          minZoom={0.3}
          maxZoom={1.6}
          nodesDraggable
          nodesConnectable={false}
          elementsSelectable={false}
          proOptions={{ hideAttribution: true }}
        >
          <Background gap={22} size={1} color="var(--border)" />
          <Controls showInteractive={false} position="bottom-right" />
        </ReactFlow>
      </div>
      <ul className="flex flex-wrap gap-x-4 gap-y-1.5 text-xs text-ink-2" aria-label="Légende">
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
    </figure>
  )
}
