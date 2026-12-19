import { useLiveQuery } from 'dexie-react-hooks'
import { ArrowLeft, Network } from 'lucide-react'
import { lazy, Suspense } from 'react'
import { Link } from 'wouter'
import { AppShell } from '@/components/layout/AppShell'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { fr } from '@/i18n/fr'
import { db, type MessageRow } from '@/lib/db'
import { isExpert, useUi } from '@/store/ui'

const GraphCanvas = lazy(() => import('@/components/graph/GraphCanvas').then((m) => ({ default: m.GraphCanvas })))

/**
 * Exploration plein écran du graphe de la réponse affichée (ou, à défaut, de la dernière réponse enregistrée).
 * Seules les relations réellement retrouvées par le moteur sont tracées.
 */
export default function GraphPage() {
  const focusedId = useUi((s) => s.focusedMessageId)
  const profile = useUi((s) => s.profile)
  const message = useLiveQuery(
    async (): Promise<MessageRow | undefined> => {
      if (focusedId) {
        const m = await db.messages.get(focusedId)
        if (m?.result) return m
      }
      return db.messages.orderBy('createdAt').reverse().filter((m) => Boolean(m.result)).first()
    },
    [focusedId],
    null,
  )
  const run = message?.result

  return (
    <AppShell showPanel={false}>
      <div data-scroll className="scrollbar-thin flex flex-1 flex-col overflow-y-auto">
        <div className="mx-auto flex w-full max-w-[90rem] flex-1 flex-col gap-5 px-4 py-6 sm:px-6 sm:py-8">
          <header className="flex flex-wrap items-end justify-between gap-3">
            <div className="min-w-0 space-y-1">
              <p className="eyebrow">{fr.nav.graph}</p>
              <h1 className="font-display text-[1.8rem] font-semibold leading-tight text-ink sm:text-[2.2rem]">{fr.graph.pageTitle}</h1>
              <p className="max-w-3xl text-[0.98rem] text-ink-2">{fr.graph.pageLead}</p>
            </div>
            {message && (
              <Button asChild variant="outline" size="sm">
                <Link href={`/c/${message.conversationId}`}>
                  <ArrowLeft aria-hidden />
                  {fr.nav.search}
                </Link>
              </Button>
            )}
          </header>

          {message === null ? (
            <Skeleton className="h-[32rem] w-full rounded-2xl" />
          ) : !run ? (
            <Empty />
          ) : (
            <>
              <p className="rounded-xl border border-border bg-surface px-4 py-3 text-[0.95rem] text-ink-2">
                <span className="eyebrow mr-2">{fr.graph.forQuestion}</span>
                <span className="font-display font-semibold text-ink">{message.question}</span>
              </p>
              <div className="flex min-h-[34rem] flex-1">
                <Suspense fallback={<Skeleton className="h-[32rem] w-full rounded-2xl" />}>
                  <GraphCanvas pack={run.evidence_pack} graphSource={run.graph_source} expert={isExpert(profile)} variant="full" />
                </Suspense>
              </div>
            </>
          )}
        </div>
      </div>
    </AppShell>
  )
}

function Empty() {
  return (
    <div className="doc-surface flex flex-1 flex-col items-center justify-center gap-4 px-6 py-16 text-center">
      <span className="inline-flex size-14 items-center justify-center rounded-2xl bg-primary-soft text-primary">
        <Network className="size-7" aria-hidden />
      </span>
      <h2 className="font-display text-2xl font-semibold text-ink">{fr.graph.pageEmptyTitle}</h2>
      <p className="max-w-md text-ink-2">{fr.graph.pageEmptyText}</p>
      <Button asChild>
        <Link href="/">{fr.nav.newSearch}</Link>
      </Button>
    </div>
  )
}
