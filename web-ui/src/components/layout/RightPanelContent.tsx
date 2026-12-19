import * as Tabs from '@radix-ui/react-tabs'
import { useLiveQuery } from 'dexie-react-hooks'
import { BookOpen, Eye, EyeOff, Network } from 'lucide-react'
import { lazy, Suspense } from 'react'
import { DocDot } from '@/components/brand/DocDot'
import { StatusBadge, articleStatusKind } from '@/components/guardrails/StatusBadge'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { fr } from '@/i18n/fr'
import { db } from '@/lib/db'
import { docShort } from '@/lib/format'
import { useSession } from '@/store/session'
import { isExpert, useUi } from '@/store/ui'
import { useViewers } from '@/store/viewers'
import type { EvidencePack, GraphSource } from '@/types/api'

const AvatarPanel = lazy(() => import('@/components/avatar/Avatar').then((m) => ({ default: m.AvatarPanel })))
const SubgraphView = lazy(() => import('@/components/graph/SubgraphView'))

/** Contenu du panneau droit : guide animé, puis graphe et preuves de la réponse sélectionnée. */
export function RightPanelContent({ withAvatar = true }: { withAvatar?: boolean }) {
  const focusedId = useUi((s) => s.focusedMessageId)
  const tab = useUi((s) => s.panelTab)
  const setTab = useUi((s) => s.setPanelTab)
  const avatarVisible = useUi((s) => s.avatarVisible)
  const update = useUi((s) => s.update)
  const profile = useUi((s) => s.profile)
  const live = useSession((s) => (s.run && s.run.messageId === focusedId ? s.run : null))
  const stored = useLiveQuery(() => (focusedId ? db.messages.get(focusedId) : undefined), [focusedId])
  const run = stored?.result ?? live?.result
  const pack: EvidencePack | undefined = run?.evidence_pack ?? live?.evidence?.evidence_pack
  const graphSource: GraphSource | undefined = run?.graph_source ?? live?.evidence?.graph_source

  return (
    <div className="flex h-full min-h-0 flex-col">
      {withAvatar && (
        <div className="border-b border-border p-4">
          <div className="mb-1 flex items-center justify-between">
            <p className="text-xs font-bold uppercase tracking-wider text-muted">{fr.avatar.label}</p>
            <Button variant="ghost" size="icon-sm" onClick={() => update({ avatarVisible: !avatarVisible })} aria-label={avatarVisible ? fr.avatar.hide : fr.avatar.show}>
              {avatarVisible ? <EyeOff aria-hidden /> : <Eye aria-hidden />}
            </Button>
          </div>
          {avatarVisible && (
            <Suspense fallback={<Skeleton className="mx-auto h-56 w-44 rounded-2xl" />}>
              <AvatarPanel />
            </Suspense>
          )}
        </div>
      )}
      <Tabs.Root value={tab} onValueChange={(v) => setTab(v as 'graph' | 'evidence')} className="flex min-h-0 flex-1 flex-col">
        <Tabs.List aria-label={fr.nav.evidencePanel} className="flex shrink-0 gap-1 border-b border-border px-3 pt-2">
          {(
            [
              ['graph', fr.graph.title, Network],
              ['evidence', fr.answer.sections.legalBasis, BookOpen],
            ] as const
          ).map(([value, label, Icon]) => (
            <Tabs.Trigger
              key={value}
              value={value}
              className="-mb-px inline-flex min-h-11 items-center gap-2 border-b-2 border-transparent px-3 text-sm font-semibold text-muted hover:text-ink data-[state=active]:border-primary data-[state=active]:text-primary"
            >
              <Icon className="size-4" aria-hidden />
              {label}
            </Tabs.Trigger>
          ))}
        </Tabs.List>
        <Tabs.Content value="graph" className="min-h-0 flex-1 p-3 focus-visible:outline-none">
          {pack ? (
            <Suspense fallback={<Skeleton className="h-80 w-full rounded-xl" />}>
              <SubgraphView pack={pack} graphSource={graphSource ?? 'none'} expert={isExpert(profile)} />
            </Suspense>
          ) : (
            <EmptyPanel />
          )}
        </Tabs.Content>
        <Tabs.Content value="evidence" className="scrollbar-thin min-h-0 flex-1 overflow-y-auto p-3 focus-visible:outline-none">
          {pack ? <EvidenceList pack={pack} expert={isExpert(profile)} /> : <EmptyPanel />}
        </Tabs.Content>
      </Tabs.Root>
    </div>
  )
}

function EmptyPanel() {
  return <p className="px-2 py-8 text-center text-sm text-muted">{fr.home.examplesHint}</p>
}

function EvidenceList({ pack, expert }: { pack: EvidencePack; expert: boolean }) {
  const openArticle = useViewers((s) => s.openArticle)
  if (!pack.evidence.length) return <p className="px-2 py-8 text-center text-sm text-muted">{fr.refusal.body}</p>
  return (
    <ul className="space-y-2">
      {pack.evidence.map((e) => (
        <li key={e.article_id}>
          <button
            type="button"
            onClick={() => openArticle(e.article_id, e)}
            className="w-full rounded-xl border border-border bg-surface p-3 text-left transition-colors hover:border-primary"
          >
            <span className="mb-1 flex items-center gap-2 text-xs text-muted">
              <DocDot documentId={e.document_id} />
              <span className="truncate">{docShort(e.document_id, e.document_title)}</span>
            </span>
            <span className="block font-semibold text-ink">{fr.answer.article(e.article_number)}</span>
            <span className="mt-1.5 flex flex-wrap gap-1">
              <StatusBadge kind={e.origin} />
              <StatusBadge kind={articleStatusKind(e.status)} />
              {e.source_quality === 'ocr' && <StatusBadge kind="ocr" label={expert ? undefined : fr.status.ocrSimple} />}
            </span>
          </button>
        </li>
      ))}
    </ul>
  )
}
