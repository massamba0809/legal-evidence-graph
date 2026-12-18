import { lazy, Suspense } from 'react'
import { Skeleton } from '@/components/ui/skeleton'
import { fr } from '@/i18n/fr'

/** Liste de l'historique (IndexedDB) chargée après le premier affichage. */
export const HistoryList = lazy(() => import('./HistoryList').then((m) => ({ default: m.HistoryList })))

export function HistoryFallback() {
  return (
    <div className="space-y-3 p-3" aria-hidden>
      <Skeleton className="h-11 w-full" />
      <Skeleton className="h-11 w-full" />
      <Skeleton className="h-12 w-full" />
      <Skeleton className="h-12 w-full" />
    </div>
  )
}

export function HistorySidebar() {
  return (
    <nav data-history aria-label={fr.history.title} className="no-print hidden w-72 shrink-0 flex-col border-r border-border bg-surface lg:flex">
      <h2 className="sr-only">{fr.history.title}</h2>
      <Suspense fallback={<HistoryFallback />}>
        <HistoryList />
      </Suspense>
    </nav>
  )
}
