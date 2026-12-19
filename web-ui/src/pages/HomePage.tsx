import { ArrowUpRight, BadgeCheck, Briefcase, CalendarDays, Clock, Hourglass, Network, Scale, Search, ShieldCheck, UserRound, Users, type LucideIcon } from 'lucide-react'
import { useEffect } from 'react'
import { Link } from 'wouter'
import { ActionBar } from '@/components/layout/ActionBar'
import { AppShell } from '@/components/layout/AppShell'
import { useAsk } from '@/hooks/useAsk'
import { fr } from '@/i18n/fr'
import { cn } from '@/lib/utils'
import { useSession } from '@/store/session'
import { useUi } from '@/store/ui'

const EXAMPLES: { key: keyof typeof fr.examples; icon: LucideIcon }[] = [
  { key: 'licenciement', icon: Briefcase },
  { key: 'preavis', icon: Hourglass },
  { key: 'essai', icon: CalendarDays },
  { key: 'duree', icon: Clock },
  { key: 'conges', icon: Users },
  { key: 'securite', icon: ShieldCheck },
]

const PIPELINE_ICONS: LucideIcon[] = [ShieldCheck, Search, Network, BadgeCheck]

export default function HomePage() {
  const { ask, cancel, running } = useAsk()
  const focusMessage = useUi((s) => s.focusMessage)
  const run = useSession((s) => s.run)
  useEffect(() => {
    focusMessage(null)
    if (useSession.getState().run?.phase !== 'running') useSession.getState().clear()
  }, [focusMessage])

  return (
    <AppShell showPanel={false}>
      <div data-scroll className="scrollbar-thin flex-1 overflow-y-auto">
        {/* En-tête : proposition de valeur et recherche au centre */}
        <section aria-labelledby="home-title" className="relative overflow-hidden border-b border-border bg-surface">
          <div aria-hidden className="pointer-events-none absolute inset-0 bg-[radial-gradient(60rem_24rem_at_50%_-8rem,var(--primary-soft),transparent)]" />
          <div className="relative mx-auto max-w-3xl px-4 pb-10 pt-10 text-center sm:px-6 sm:pb-14 sm:pt-16">
            <p className="animate-rise inline-flex items-center gap-2 rounded-full border border-border bg-surface px-3 py-1 text-[0.8rem] font-semibold text-ink-2 shadow-sm">
              <Scale className="size-3.5 text-accent" aria-hidden />
              {fr.home.heroEyebrow}
            </p>
            <h1 id="home-title" className="font-display animate-rise mt-5 text-[2.1rem] font-semibold leading-[1.08] text-ink sm:text-[3.1rem]" style={{ animationDelay: '60ms' }}>
              {fr.home.heroTitle}
            </h1>
            <p className="animate-rise mx-auto mt-4 max-w-2xl text-[1.05rem] leading-relaxed text-ink-2 sm:text-[1.12rem]" style={{ animationDelay: '120ms' }}>
              {fr.home.heroLead}
            </p>
            <div className="animate-rise mt-8 text-left" style={{ animationDelay: '180ms' }}>
              <ActionBar variant="hero" onSubmit={(q) => void ask(q)} onCancel={cancel} running={running} />
            </div>
          </div>
        </section>

        <div className="mx-auto max-w-5xl space-y-14 px-4 py-10 sm:px-6 sm:py-14">
          {/* Exemples réels de questions couvertes par le corpus */}
          <section aria-labelledby="examples-title" className="space-y-4">
            <div className="flex flex-wrap items-end justify-between gap-2">
              <div>
                <p className="eyebrow">{fr.home.examplesTitle}</p>
                <h2 id="examples-title" className="font-display mt-1 text-2xl font-semibold text-ink">
                  {fr.home.examplesHint}
                </h2>
              </div>
            </div>
            <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {EXAMPLES.map(({ key, icon: Icon }, i) => (
                <li key={key} className="animate-rise" style={{ animationDelay: `${i * 50}ms` }}>
                  <button
                    type="button"
                    disabled={running}
                    onClick={() => void ask(fr.examples[key].question)}
                    className="group flex h-full w-full flex-col gap-3 rounded-xl border border-border bg-surface p-4 text-left shadow-sm transition-[border-color,box-shadow,transform] duration-200 hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-md active:scale-[0.99] disabled:opacity-60"
                  >
                    <span className="flex items-center justify-between gap-2">
                      <span className="flex items-center gap-2 text-[0.78rem] font-bold uppercase tracking-[0.08em] text-muted">
                        <Icon className="size-4 text-primary" aria-hidden />
                        {fr.examples[key].theme}
                      </span>
                      <ArrowUpRight className="size-4 text-muted opacity-0 transition-[opacity,transform] duration-200 group-hover:translate-x-0.5 group-hover:opacity-100" aria-hidden />
                    </span>
                    <span className="text-[1rem] font-semibold leading-snug text-ink">{fr.examples[key].question}</span>
                  </button>
                </li>
              ))}
            </ul>
          </section>

          {/* Les étapes réellement exécutées par le moteur */}
          <section aria-labelledby="pipeline-title" className="space-y-5">
            <div>
              <p className="eyebrow">{fr.home.howTitle}</p>
              <h2 id="pipeline-title" className="font-display mt-1 text-2xl font-semibold text-ink">
                {fr.home.pipelineTitle}
              </h2>
            </div>
            <ol className="grid gap-px overflow-hidden rounded-2xl border border-border bg-border md:grid-cols-4">
              {fr.home.pipeline.map((step, i) => {
                const Icon = PIPELINE_ICONS[i] ?? Search
                return (
                  <li key={step.title} className="flex flex-col gap-3 bg-surface p-5">
                    <span className="flex items-center gap-3">
                      <span className="inline-flex size-9 items-center justify-center rounded-lg bg-primary-soft text-primary">
                        <Icon className="size-[1.1rem]" aria-hidden />
                      </span>
                      <span className="font-mono text-xs font-semibold text-muted">0{i + 1}</span>
                    </span>
                    <span className="block font-semibold text-ink">{step.title}</span>
                    <span className="text-[0.93rem] leading-relaxed text-ink-2">{step.text}</span>
                  </li>
                )
              })}
            </ol>
          </section>

          {/* Principe fondateur */}
          <section aria-labelledby="principle-title" className="relative overflow-hidden rounded-2xl bg-ink px-6 py-8 text-bg sm:px-10 sm:py-10">
            <div aria-hidden className="absolute -right-10 -top-10 size-48 rounded-full border border-current opacity-10" />
            <div aria-hidden className="absolute -right-2 top-16 size-28 rounded-full border border-current opacity-10" />
            <p className="eyebrow !text-[color:var(--accent)]">{fr.home.noEvidenceRule}</p>
            <h2 id="principle-title" className="font-display mt-2 text-[1.9rem] font-semibold leading-tight text-bg sm:text-[2.4rem]">
              {fr.home.principleTitle}
            </h2>
            <p className="mt-3 max-w-2xl text-[1.02rem] leading-relaxed opacity-85">{fr.home.principleText}</p>
            <p className="mt-3 max-w-2xl text-[0.93rem] leading-relaxed opacity-70">{fr.home.notAdvice}</p>
          </section>

          <ProfileChooser />

          <footer className="flex flex-col gap-2 border-t border-border pt-6 text-sm text-muted sm:flex-row sm:items-center sm:justify-between">
            <p>{fr.app.disclaimer}</p>
            <p className="flex gap-4">
              <Link href="/sources">{fr.nav.sources}</Link>
              <Link href="/design">{fr.nav.design}</Link>
              <Link href="/credits">{fr.nav.credits}</Link>
            </p>
          </footer>
        </div>
        {run?.phase === 'running' && <span className="sr-only">{fr.ask.busy}</span>}
      </div>
    </AppShell>
  )
}

function ProfileChooser() {
  const profile = useUi((s) => s.profile)
  const update = useUi((s) => s.update)
  const options = [
    { value: 'citizen' as const, title: fr.profile.citizen, hint: fr.profile.citizenHint, icon: UserRound },
    { value: 'agent' as const, title: fr.profile.agent, hint: fr.profile.agentHint, icon: Briefcase },
  ]
  return (
    <section aria-labelledby="profile-title" className="space-y-4">
      <div>
        <p className="eyebrow">{fr.home.profileHint}</p>
        <h2 id="profile-title" className="font-display mt-1 text-2xl font-semibold text-ink">
          {fr.home.profileTitle}
        </h2>
      </div>
      <div role="radiogroup" aria-labelledby="profile-title" className="grid gap-3 sm:grid-cols-2">
        {options.map(({ value, title, hint, icon: Icon }) => {
          const checked = (profile ?? 'citizen') === value
          return (
            <button
              key={value}
              type="button"
              role="radio"
              aria-checked={checked}
              onClick={() => update({ profile: value })}
              className={cn(
                'flex min-h-20 items-start gap-3 rounded-xl border bg-surface p-4 text-left transition-[border-color,box-shadow,background-color] duration-200',
                checked ? 'border-primary bg-primary-soft shadow-[0_0_0_1px_var(--primary)]' : 'border-border hover:border-border-strong hover:shadow-sm',
              )}
            >
              <span className={cn('inline-flex size-10 shrink-0 items-center justify-center rounded-lg transition-colors', checked ? 'bg-primary text-primary-fg' : 'bg-bg-subtle text-ink-2')}>
                <Icon className="size-5" aria-hidden />
              </span>
              <span>
                <span className="block font-semibold text-ink">{title}</span>
                <span className="text-[0.92rem] text-ink-2">{hint}</span>
              </span>
            </button>
          )
        })}
      </div>
    </section>
  )
}
