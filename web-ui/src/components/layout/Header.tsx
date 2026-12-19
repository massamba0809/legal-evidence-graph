import { CircleDot, Menu, Moon, PanelRight, Plus, Settings, Sun } from 'lucide-react'
import { Link } from 'wouter'
import { Brand } from '@/components/brand/Brand'
import { Button } from '@/components/ui/button'
import { Segmented } from '@/components/ui/segmented'
import { Tooltip } from '@/components/ui/tooltip'
import { useHealth } from '@/hooks/useData'
import { fr } from '@/i18n/fr'
import { cn } from '@/lib/utils'
import { useUi } from '@/store/ui'

export function Header({ showPanelButton }: { showPanelButton: boolean }) {
  const profile = useUi((s) => s.profile)
  const update = useUi((s) => s.update)
  const setHistoryOpen = useUi((s) => s.setHistoryOpen)
  const setPanelOpen = useUi((s) => s.setPanelOpen)
  const setSettingsOpen = useUi((s) => s.setSettingsOpen)
  return (
    <header data-app-header className="no-print z-30 shrink-0 border-b border-border bg-surface/90 backdrop-blur supports-[backdrop-filter]:bg-surface/75">
      <div className="flex min-h-14 items-center gap-1 px-1.5 sm:min-h-[3.75rem] sm:gap-2 sm:px-5">
        <Button variant="ghost" size="icon" className="lg:hidden" onClick={() => setHistoryOpen(true)} aria-label={fr.nav.openHistory}>
          <Menu aria-hidden />
        </Button>
        <div className="lg:hidden">
          <Brand />
        </div>
        <CorpusSummary />
        <div className="ml-auto flex items-center gap-0.5 sm:gap-2">
          <HealthIndicator />
          <div className="hidden md:block">
            <Segmented
              label={fr.profile.label}
              value={profile ?? 'citizen'}
              onChange={(p) => update({ profile: p })}
              options={[
                { value: 'citizen', label: fr.profile.citizenShort },
                { value: 'agent', label: fr.profile.agentShort },
              ]}
            />
          </div>
          <Button asChild variant="outline" size="sm" className="hidden sm:inline-flex">
            <Link href="/">
              <Plus aria-hidden />
              {fr.nav.newSearch}
            </Link>
          </Button>
          {showPanelButton && (
            <Button variant="ghost" size="icon" className="xl:hidden" onClick={() => setPanelOpen(true)} aria-label={fr.nav.openEvidence}>
              <PanelRight aria-hidden />
            </Button>
          )}
          <ThemeToggle />
          <Button variant="ghost" size="icon" onClick={() => setSettingsOpen(true)} aria-label={fr.nav.settings}>
            <Settings aria-hidden />
          </Button>
        </div>
      </div>
    </header>
  )
}

/** État du service, discret : corpus, graphe (Neo4j ou secours JSON), synthèse automatique. */
function HealthIndicator() {
  const { data, isError, isLoading } = useHealth()
  const offline = useUi((s) => s.offline)
  const tone = isError ? 'text-crit' : offline || (data && !data.neo4j.available) ? 'text-warn' : 'text-primary'
  const lines = isError
    ? [fr.health.unreachable]
    : isLoading || !data
      ? [fr.health.checking]
      : [
          ...(offline ? [fr.health.offline] : []),
          fr.health.corpus(data.corpus.article_count, data.corpus.document_count),
          data.neo4j.available ? fr.health.graphNeo4j : fr.health.graphFallback,
          data.llm.configured ? fr.health.llmOn(data.llm.model) : fr.health.llmOff,
        ]
  return (
    <Tooltip
      content={
        <span className="block space-y-0.5">
          <span className="block font-semibold">{fr.health.title}</span>
          {lines.map((l) => (
            <span key={l} className="block">
              {l}
            </span>
          ))}
        </span>
      }
    >
      <button type="button" className="inline-flex size-11 items-center justify-center rounded-lg hover:bg-bg-subtle" aria-label={`${fr.health.title} : ${lines.join(' ; ')}`}>
        <CircleDot className={cn('size-5', tone)} aria-hidden />
      </button>
    </Tooltip>
  )
}

/** Bascule rapide clair / sombre (le réglage complet, dont « selon le système », reste dans les réglages). */
function ThemeToggle() {
  const theme = useUi((s) => s.theme)
  const update = useUi((s) => s.update)
  const dark = theme === 'dark' || (theme === 'system' && typeof window !== 'undefined' && window.matchMedia('(prefers-color-scheme: dark)').matches)
  return (
    <Tooltip content={dark ? fr.nav.themeToLight : fr.nav.themeToDark}>
      <Button variant="ghost" size="icon" onClick={() => update({ theme: dark ? 'light' : 'dark' })} aria-label={dark ? fr.nav.themeToLight : fr.nav.themeToDark}>
        {dark ? <Sun aria-hidden /> : <Moon aria-hidden />}
      </Button>
    </Tooltip>
  )
}

/** Résumé du corpus servi par le moteur (aucune donnée inventée) : visible sur grand écran. */
function CorpusSummary() {
  const { data } = useHealth()
  if (!data) return null
  return (
    <p className="hidden items-center gap-2.5 pl-1 text-sm text-muted lg:flex">
      <span aria-hidden className="size-1.5 rounded-full bg-ok" />
      {fr.health.corpus(data.corpus.article_count, data.corpus.document_count)}
      <span aria-hidden className="text-border-strong">·</span>
      {data.neo4j.available ? fr.health.graphNeo4j : fr.health.graphFallback}
    </p>
  )
}
