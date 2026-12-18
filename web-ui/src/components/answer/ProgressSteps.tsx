import { m } from 'framer-motion'
import { Check, CircleDashed, LoaderCircle, TriangleAlert, X } from 'lucide-react'
import { fr } from '@/i18n/fr'
import { useReducedMotion } from '@/hooks/useMotion'
import { cn } from '@/lib/utils'
import { MAIN_STEPS, type StepState } from '@/store/session'
import type { StepKey } from '@/types/api'

/** Barre de progression des 4 étapes, synchronisée avec le flux SSE. */
export function ProgressSteps({ steps, current, expert }: { steps: Record<StepKey, StepState>; current: StepKey | null; expert: boolean }) {
  const reduced = useReducedMotion()
  const done = MAIN_STEPS.filter((k) => !['pending', 'active'].includes(steps[k].status)).length
  const activeLabel = current ? fr.steps[current] : null
  return (
    <div className="card p-4">
      <div className="mb-3 flex items-center justify-between gap-3">
        <p className="text-sm font-semibold text-ink-2">{fr.progress.title}</p>
        <p className="text-sm tabular-nums text-muted">{done} / {MAIN_STEPS.length}</p>
      </div>
      <div className="mb-4 h-1.5 overflow-hidden rounded-full bg-bg-subtle" aria-hidden>
        <m.div
          className="h-full rounded-full bg-primary"
          initial={false}
          animate={{ width: `${(done / MAIN_STEPS.length) * 100}%` }}
          transition={{ duration: reduced ? 0 : 0.35, ease: 'easeOut' }}
        />
      </div>
      <ol className="grid grid-cols-2 gap-x-3 gap-y-3 sm:grid-cols-4">
        {MAIN_STEPS.map((key) => {
          const s = steps[key]
          const Icon = s.status === 'active' ? LoaderCircle : s.status === 'ok' ? Check : s.status === 'warning' ? TriangleAlert : s.status === 'error' ? X : CircleDashed
          const stateLabel = fr.progress[s.status === 'ok' ? 'done' : s.status]
          return (
            <li key={key} className="flex min-w-0 items-start gap-2.5" aria-current={s.status === 'active' ? 'step' : undefined}>
              <span
                className={cn(
                  'mt-0.5 inline-flex size-7 shrink-0 items-center justify-center rounded-full border',
                  s.status === 'pending' && 'border-border text-muted',
                  s.status === 'active' && 'border-primary bg-primary-soft text-primary',
                  s.status === 'ok' && 'border-primary bg-primary text-primary-fg',
                  s.status === 'warning' && 'border-warn-border bg-warn-bg text-warn',
                  s.status === 'error' && 'border-crit-border bg-crit-bg text-crit',
                )}
              >
                <Icon className={cn('size-4', s.status === 'active' && !reduced && 'animate-spin')} aria-hidden strokeWidth={2.4} />
              </span>
              <span className="min-w-0">
                <span className={cn('block text-sm font-semibold leading-tight', s.status === 'pending' ? 'text-muted' : 'text-ink')}>{fr.steps[key]}</span>
                <span className="block text-xs text-muted">
                  {stateLabel}
                  {expert && s.ms != null ? ` · ${fr.progress.ms(s.ms)}` : ''}
                </span>
              </span>
            </li>
          )
        })}
      </ol>
      <p className="sr-only" aria-live="polite">
        {activeLabel ? fr.progress.announce(activeLabel) : ''}
      </p>
    </div>
  )
}
