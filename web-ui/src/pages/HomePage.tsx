import { m } from 'framer-motion'
import { BookOpenCheck, Briefcase, CalendarDays, Clock, Hourglass, Network, ScrollText, Search, ShieldCheck, UserRound, Users, type LucideIcon } from 'lucide-react'
import { useEffect } from 'react'
import { Link } from 'wouter'
import { Photo } from '@/components/brand/Photo'
import { TextileMotif } from '@/components/brand/TextileMotif'
import { ActionBar } from '@/components/layout/ActionBar'
import { AppShell } from '@/components/layout/AppShell'
import { useAsk } from '@/hooks/useAsk'
import { useReducedMotion } from '@/hooks/useMotion'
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

export default function HomePage() {
  const { ask, cancel, running } = useAsk()
  const reduced = useReducedMotion()
  const focusMessage = useUi((s) => s.focusMessage)
  const run = useSession((s) => s.run)
  useEffect(() => {
    focusMessage(null)
    if (useSession.getState().run?.phase !== 'running') useSession.getState().clear()
  }, [focusMessage])
  const appear = (i: number) => (reduced ? {} : { initial: { opacity: 0, y: 12 }, animate: { opacity: 1, y: 0 }, transition: { duration: 0.3, delay: 0.05 * i, ease: 'easeOut' as const } })

  return (
    <AppShell showPanel>
      <div data-scroll className="scrollbar-thin flex-1 overflow-y-auto">
        <div className="relative">
          <TextileMotif />
          <section className="relative mx-auto grid max-w-6xl gap-6 px-4 pb-8 pt-6 sm:px-6 md:grid-cols-[1.1fr_1fr] md:items-center md:pt-10">
            <m.div {...appear(0)} className="space-y-4">
              <p className="inline-flex items-center gap-2 rounded-full border border-primary-soft-2 bg-primary-soft px-3 py-1 text-sm font-semibold text-primary">
                <ScrollText className="size-4" aria-hidden />
                {fr.home.eyebrow}
              </p>
              <h1 className="text-[2rem] font-bold leading-[1.1] tracking-tight text-ink sm:text-[2.6rem]">{fr.home.title}</h1>
              <p className="max-w-xl text-[1.08rem] leading-relaxed text-ink-2">{fr.home.lead}</p>
              <p className="max-w-xl rounded-xl border border-border bg-surface/80 px-4 py-3 text-[0.95rem] leading-relaxed text-ink-2">
                <strong className="text-ink">{fr.home.noEvidenceRule}</strong> {fr.home.noEvidenceRuleText} {fr.home.notAdvice}
              </p>
            </m.div>
            <m.div {...appear(1)}>
              <Photo slug="port-dakar" eager sizes="(min-width: 768px) 45vw, 100vw" className="aspect-[3/2] rounded-2xl border border-border shadow-md" />
            </m.div>
          </section>
        </div>

        <div className="mx-auto max-w-6xl space-y-10 px-4 pb-10 sm:px-6">
          <ProfileChooser />

          <section aria-labelledby="examples-title" className="space-y-3">
            <div>
              <h2 id="examples-title" className="text-xl font-bold text-ink">
                {fr.home.examplesTitle}
              </h2>
              <p className="text-[0.95rem] text-muted">{fr.home.examplesHint}</p>
            </div>
            <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {EXAMPLES.map(({ key, icon: Icon }, i) => (
                <m.li key={key} {...appear(i + 2)}>
                  <button
                    type="button"
                    disabled={running}
                    onClick={() => void ask(fr.examples[key].question)}
                    className="group flex h-full min-h-28 w-full flex-col gap-2 rounded-2xl border border-border bg-surface p-4 text-left shadow-sm transition-[border-color,box-shadow,transform] hover:-translate-y-0.5 hover:border-primary hover:shadow-md active:scale-[0.99] disabled:opacity-60"
                  >
                    <span className="flex items-center gap-2.5 text-sm font-bold uppercase tracking-wide text-primary">
                      <span className="inline-flex size-9 items-center justify-center rounded-xl bg-primary-soft">
                        <Icon className="size-5" aria-hidden />
                      </span>
                      {fr.examples[key].theme}
                    </span>
                    <span className="text-[1rem] font-semibold leading-snug text-ink group-hover:text-primary">{fr.examples[key].question}</span>
                  </button>
                </m.li>
              ))}
            </ul>
          </section>

          <section aria-labelledby="how-title" className="space-y-4">
            <h2 id="how-title" className="text-xl font-bold text-ink">
              {fr.home.howTitle}
            </h2>
            <ol className="grid gap-3 md:grid-cols-3">
              {fr.home.how.map((step, i) => {
                const Icon = [Search, Network, BookOpenCheck][i] ?? Search
                return (
                  <li key={step.title} className="card flex gap-3 p-4">
                    <span className="inline-flex size-10 shrink-0 items-center justify-center rounded-full bg-primary text-primary-fg">
                      <Icon className="size-5" aria-hidden />
                    </span>
                    <span>
                      <span className="block font-bold text-ink">
                        {i + 1}. {step.title}
                      </span>
                      <span className="text-[0.95rem] text-ink-2">{step.text}</span>
                    </span>
                  </li>
                )
              })}
            </ol>
            <div className="grid grid-cols-3 gap-2 sm:gap-3">
              {['atelier', 'marche', 'bureau'].map((slug) => (
                <Photo key={slug} slug={slug} sizes="(min-width: 1024px) 22vw, 33vw" className="aspect-[4/3] rounded-xl border border-border" />
              ))}
            </div>
          </section>

          <footer className="flex flex-col gap-2 border-t border-border pt-5 text-sm text-muted sm:flex-row sm:items-center sm:justify-between">
            <p>{fr.app.disclaimer}</p>
            <p className="flex gap-4">
              <Link href="/design">{fr.nav.design}</Link>
              <Link href="/credits">{fr.nav.credits}</Link>
            </p>
          </footer>
        </div>
        {run?.phase === 'running' && <span className="sr-only">{fr.ask.busy}</span>}
      </div>
      <ActionBar onSubmit={(q) => void ask(q)} onCancel={cancel} running={running} />
    </AppShell>
  )
}

function ProfileChooser() {
  const profile = useUi((s) => s.profile)
  const update = useUi((s) => s.update)
  const options = [
    { value: 'agent' as const, title: fr.profile.agent, hint: fr.profile.agentHint, icon: Briefcase },
    { value: 'citizen' as const, title: fr.profile.citizen, hint: fr.profile.citizenHint, icon: UserRound },
  ]
  return (
    <section aria-labelledby="profile-title" className="space-y-3">
      <div>
        <h2 id="profile-title" className="text-xl font-bold text-ink">
          {fr.home.profileTitle}
        </h2>
        <p className="text-[0.95rem] text-muted">{fr.home.profileHint}</p>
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
                'flex min-h-20 items-start gap-3 rounded-2xl border-2 bg-surface p-4 text-left transition-colors',
                checked ? 'border-primary bg-primary-soft shadow-[inset_0_-3px_0_var(--sn-yellow)]' : 'border-border hover:border-border-strong',
              )}
            >
              <span className={cn('inline-flex size-10 shrink-0 items-center justify-center rounded-full', checked ? 'bg-primary text-primary-fg' : 'bg-bg-subtle text-ink-2')}>
                <Icon className="size-5" aria-hidden />
              </span>
              <span>
                <span className="block font-bold text-ink">{title}</span>
                <span className="text-[0.92rem] text-ink-2">{hint}</span>
              </span>
            </button>
          )
        })}
      </div>
    </section>
  )
}
