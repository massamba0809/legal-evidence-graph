import * as Collapsible from '@radix-ui/react-collapsible'
import { ChevronDown, ListChecks } from 'lucide-react'
import { forwardRef } from 'react'
import { GuardrailAlert } from '@/components/guardrails/GuardrailAlert'
import { fr } from '@/i18n/fr'
import type { UiAlert } from '@/lib/alerts'

/** Ligne de résumé (« 3 points à vérifier ») affichée au-dessus de la réponse ; ouvre le bloc « À vérifier ». */
export function ToCheckSummary({ count, onOpen, targetId }: { count: number; onOpen: () => void; targetId: string }) {
  if (!count) return null
  return (
    <button
      type="button"
      onClick={onOpen}
      aria-controls={targetId}
      className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-warn-border bg-warn-bg px-4 text-[0.95rem] font-semibold text-warn hover:brightness-[0.98]"
    >
      <ListChecks className="size-5" aria-hidden />
      {fr.alerts.toCheckSummary(count)}
      <span className="sr-only"> — {fr.alerts.toCheckOpen}</span>
    </button>
  )
}

/**
 * Bloc « À vérifier » du profil Particulier : regroupe en un seul endroit les points de vigilance
 * (statut des textes, copies scannées, mots absents, informations de sécurité, autres limites).
 */
export const ToCheckBlock = forwardRef<HTMLElement, { id: string; alerts: UiAlert[]; notes: string[]; open: boolean; onOpenChange: (o: boolean) => void }>(
  function ToCheckBlock({ id, alerts, notes, open, onOpenChange }, ref) {
    const count = alerts.length + (notes.length ? 1 : 0)
    if (!count) return null
    return (
      <section ref={ref} id={id} aria-label={fr.alerts.toCheckTitle} className="scroll-mt-24">
        <Collapsible.Root open={open} onOpenChange={onOpenChange}>
          <Collapsible.Trigger className="group flex min-h-11 w-full items-center gap-2.5 rounded-xl border border-warn-border bg-warn-bg px-4 text-left text-[0.95rem] font-semibold text-warn hover:brightness-[0.98]">
            <ListChecks className="size-5" aria-hidden />
            <span className="flex-1">
              {fr.alerts.toCheckTitle} · {fr.alerts.toCheckSummary(count)}
            </span>
            <span className="sr-only">{open ? fr.alerts.collapse : fr.alerts.expand}</span>
            <ChevronDown className="size-5 transition-transform group-data-[state=open]:rotate-180" aria-hidden />
          </Collapsible.Trigger>
          <Collapsible.Content data-collapsible-content className="mt-2 space-y-2">
            {alerts.map((a) => (
              <GuardrailAlert key={a.id} level="warning" title={a.title} details={a.details}>
                {a.body}
              </GuardrailAlert>
            ))}
            {notes.length > 0 && (
              <GuardrailAlert level="warning" title={fr.alerts.noteTitle} details={notes} />
            )}
          </Collapsible.Content>
        </Collapsible.Root>
      </section>
    )
  },
)
