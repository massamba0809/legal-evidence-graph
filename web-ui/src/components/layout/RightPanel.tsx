import { lazy, Suspense } from 'react'
import { Skeleton } from '@/components/ui/skeleton'
import { fr } from '@/i18n/fr'

/** Contenu du panneau droit (guide, graphe, preuves) chargé après le premier affichage. */
export const RightPanelContent = lazy(() => import('./RightPanelContent').then((m) => ({ default: m.RightPanelContent })))

export function PanelFallback() {
  return (
    <div className="space-y-3 p-4" aria-hidden>
      <Skeleton className="mx-auto h-56 w-44 rounded-2xl" />
      <Skeleton className="h-10 w-full" />
      <Skeleton className="h-64 w-full" />
    </div>
  )
}

export function RightPanel() {
  return (
    <aside data-right-panel aria-label={fr.nav.evidencePanel} className="no-print hidden w-[25rem] shrink-0 border-l border-border bg-surface xl:flex xl:flex-col">
      <Suspense fallback={<PanelFallback />}>
        <RightPanelContent />
      </Suspense>
    </aside>
  )
}
