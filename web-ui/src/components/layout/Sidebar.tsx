import { Library, Network, Search } from 'lucide-react'
import { Suspense } from 'react'
import { Link, useLocation } from 'wouter'
import { Brand } from '@/components/brand/Brand'
import { fr } from '@/i18n/fr'
import { HistoryFallback, HistoryList } from './HistorySidebar'

const NAV = [
  { href: '/', label: fr.nav.search, icon: Search, match: (p: string) => p === '/' || p.startsWith('/c/') },
  { href: '/graphe', label: fr.nav.graph, icon: Network, match: (p: string) => p.startsWith('/graphe') },
  { href: '/sources', label: fr.nav.sources, icon: Library, match: (p: string) => p.startsWith('/sources') },
] as const

/** Navigation principale (Recherche, Graphe, Sources), partagée par la colonne fixe et le tiroir mobile. */
export function MainNav({ onNavigate }: { onNavigate?: () => void }) {
  const [location] = useLocation()
  return (
    <nav aria-label={fr.nav.main} className="space-y-0.5 px-3">
      {NAV.map(({ href, label, icon: Icon, match }) => (
        <Link key={href} href={href} onClick={onNavigate} className="nav-item" aria-current={match(location) ? 'page' : undefined}>
          <Icon aria-hidden />
          {label}
        </Link>
      ))}
    </nav>
  )
}

/** Colonne gauche (grand écran) : marque, navigation, puis historique des recherches. */
export function Sidebar() {
  return (
    <aside data-history className="no-print hidden w-72 shrink-0 flex-col border-r border-border bg-surface lg:flex">
      <div className="px-4 pb-3 pt-4">
        <Brand />
      </div>
      <MainNav />
      <div className="mx-4 mb-1 mt-4 border-t border-border" aria-hidden />
      <h2 className="eyebrow px-5 pb-1 pt-2">{fr.history.title}</h2>
      <div className="flex min-h-0 flex-1 flex-col">
        <Suspense fallback={<HistoryFallback />}>
          <HistoryList />
        </Suspense>
      </div>
    </aside>
  )
}
