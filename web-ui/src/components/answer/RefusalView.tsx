import { ExternalLink, Lightbulb } from 'lucide-react'
import { OFFICIAL_SOURCES } from '@/config/sources'
import { fr } from '@/i18n/fr'

/** Aucune preuve : suggestions de reformulation et sources officielles — jamais de texte qui ressemble à une réponse. */
export function RefusalView({ onExample }: { onExample?: (q: string) => void }) {
  const examples = [fr.examples.duree.question, fr.examples.conges.question, fr.examples.essai.question]
  return (
    <div className="grid gap-4 md:grid-cols-2">
      <div className="card p-4 sm:p-5">
        <h4 className="mb-2 flex items-center gap-2 font-semibold text-ink">
          <Lightbulb className="size-5 text-primary" aria-hidden />
          {fr.refusal.suggestionsTitle}
        </h4>
        <ul className="list-disc space-y-1.5 pl-5 text-[0.95rem] text-ink-2">
          {fr.refusal.suggestions.map((s) => (
            <li key={s}>{s}</li>
          ))}
        </ul>
        {onExample && (
          <div className="mt-3 flex flex-wrap gap-2">
            {examples.map((q) => (
              <button
                key={q}
                type="button"
                onClick={() => onExample(q)}
                className="min-h-11 rounded-lg border border-border bg-surface-2 px-3 text-left text-sm font-semibold text-ink-2 hover:border-primary hover:text-primary"
              >
                {q}
              </button>
            ))}
          </div>
        )}
      </div>
      <div className="card p-4 sm:p-5">
        <h4 className="mb-2 font-semibold text-ink">{fr.refusal.sourcesTitle}</h4>
        <ul className="space-y-2 text-[0.95rem] text-ink-2">
          {OFFICIAL_SOURCES.map((s) => (
            <li key={s.label}>
              {s.url ? (
                <a href={s.url} target="_blank" rel="noopener noreferrer" className="inline-flex items-start gap-1.5 font-semibold">
                  {s.label}
                  <ExternalLink className="mt-1 size-3.5 shrink-0" aria-hidden />
                  <span className="sr-only">(nouvel onglet)</span>
                </a>
              ) : (
                s.label
              )}
            </li>
          ))}
        </ul>
      </div>
    </div>
  )
}
