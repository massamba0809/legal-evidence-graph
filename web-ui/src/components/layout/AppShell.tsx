import { Suspense, type ReactNode } from 'react'
import { Sheet, SheetContent, SheetDescription, SheetTitle } from '@/components/ui/sheet'
import { useIsDesktop, useMediaQuery } from '@/hooks/useMotion'
import { fr } from '@/i18n/fr'
import { useUi } from '@/store/ui'
import { Header } from './Header'
import { HistoryFallback, HistoryList } from './HistorySidebar'
import { OfflineBanner } from './OfflineBanner'
import { PanelFallback, RightPanel, RightPanelContent } from './RightPanel'
import { MainNav, Sidebar } from './Sidebar'

/**
 * Mise en page responsive :
 *  - grand écran (≥ 1280 px) : navigation et historique | contenu | guide + preuves/graphe ;
 *  - tablette : historique (≥ 1024 px) ou tiroir, panneau droit en tiroir ;
 *  - mobile : une colonne, historique et preuves en tiroirs, guide en médaillon au-dessus de la barre d'action.
 */
export function AppShell({ children, showPanel = true }: { children: ReactNode; showPanel?: boolean }) {
  const historyOpen = useUi((s) => s.historyOpen)
  const setHistoryOpen = useUi((s) => s.setHistoryOpen)
  const panelOpen = useUi((s) => s.panelOpen)
  const setPanelOpen = useUi((s) => s.setPanelOpen)
  // Colonnes montées seulement si visibles : sur mobile, leurs modules (dont IndexedDB) ne sont pas chargés.
  const wide = useMediaQuery('(min-width: 1024px)')
  const desktop = useIsDesktop()
  return (
    <div data-shell className="flex h-dvh flex-col overflow-clip bg-bg">
      <a href="#contenu" className="sr-only-focusable fixed left-3 top-3 z-[80] rounded-lg bg-primary px-4 py-3 font-semibold text-primary-fg shadow-lg">
        {fr.app.skipToContent}
      </a>
      <OfflineBanner />
      <div className="flex min-h-0 flex-1">
        {wide && <Sidebar />}
        <div className="flex min-w-0 flex-1 flex-col">
          <Header showPanelButton={showPanel} />
          <div className="flex min-h-0 flex-1">
            <main id="contenu" tabIndex={-1} className="page-enter flex min-w-0 flex-1 flex-col focus:outline-none">
              {children}
            </main>
            {showPanel && desktop && <RightPanel />}
          </div>
        </div>
      </div>

      <Sheet open={historyOpen && !wide} onOpenChange={setHistoryOpen}>
        <SheetContent side="left" aria-describedby={undefined}>
          <SheetTitle className="sr-only">{fr.nav.main}</SheetTitle>
          <div className="pb-2 pt-4">
            <MainNav onNavigate={() => setHistoryOpen(false)} />
          </div>
          <div className="mx-4 mb-1 border-t border-border" aria-hidden />
          <p className="eyebrow px-5 pb-1 pt-2">{fr.history.title}</p>
          <Suspense fallback={<HistoryFallback />}>
            <HistoryList onNavigate={() => setHistoryOpen(false)} />
          </Suspense>
        </SheetContent>
      </Sheet>
      {showPanel && (
        <Sheet open={panelOpen && !desktop} onOpenChange={setPanelOpen}>
          <SheetContent side="right">
            <SheetTitle className="px-4 pb-1 pt-4 text-base font-bold text-ink">{fr.nav.evidencePanel}</SheetTitle>
            <SheetDescription className="sr-only">{fr.graph.hint}</SheetDescription>
            <Suspense fallback={<PanelFallback />}>
              <RightPanelContent withAvatar={false} />
            </Suspense>
          </SheetContent>
        </Sheet>
      )}
    </div>
  )
}
