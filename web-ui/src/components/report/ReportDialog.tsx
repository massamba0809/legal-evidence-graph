import { Copy, Mail } from 'lucide-react'
import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { useToast } from '@/components/ui/toast'
import { REPORT_EMAIL } from '@/config/env'
import { fr } from '@/i18n/fr'
import { useViewers } from '@/store/viewers'

type Category = keyof typeof fr.report.categories

/** Signalement : rien n'est envoyé automatiquement ; copie ou e-mail préparé (adresse configurable). */
export function ReportDialog() {
  const target = useViewers((s) => s.report)
  const close = useViewers((s) => s.closeReport)
  const show = useToast((s) => s.show)
  const [category, setCategory] = useState<Category>('citation')
  const [comment, setComment] = useState('')
  const body = target
    ? [`${fr.report.title} — ${fr.app.name}`, `${fr.answer.you} : ${target.question}`, `${fr.report.category} : ${fr.report.categories[category]}`, `${fr.report.comment} : ${comment || '—'}`, `Référence : ${target.messageId}`, `Date : ${new Date().toLocaleString('fr-FR')}`].join('\n')
    : ''
  return (
    <Dialog open={target !== null} onOpenChange={(o) => !o && close()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{fr.report.title}</DialogTitle>
          <DialogDescription>{fr.report.description}</DialogDescription>
        </DialogHeader>
        <fieldset className="grid gap-2">
          <legend className="mb-1 text-sm font-semibold text-ink-2">{fr.report.category}</legend>
          {(Object.keys(fr.report.categories) as Category[]).map((c) => (
            <label key={c} className="flex min-h-11 cursor-pointer items-center gap-3 rounded-lg border border-border px-3 has-[:checked]:border-primary has-[:checked]:bg-primary-soft">
              <input type="radio" name="report-category" value={c} checked={category === c} onChange={() => setCategory(c)} className="size-4 accent-[var(--primary)]" />
              <span className="text-[0.95rem] text-ink">{fr.report.categories[c]}</span>
            </label>
          ))}
        </fieldset>
        <label className="grid gap-1.5 text-sm font-semibold text-ink-2">
          {fr.report.comment}
          <textarea
            rows={4}
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            placeholder={fr.report.commentPlaceholder}
            className="rounded-lg border border-border-strong bg-surface p-3 text-[1rem] font-normal text-ink placeholder:text-muted focus:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
          />
        </label>
        <DialogFooter>
          {REPORT_EMAIL && (
            <Button asChild variant="outline">
              <a href={`mailto:${REPORT_EMAIL}?subject=${encodeURIComponent(fr.report.title)}&body=${encodeURIComponent(body)}`}>
                <Mail aria-hidden />
                {fr.report.email}
              </a>
            </Button>
          )}
          <Button
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(body)
                show(fr.report.copied)
                close()
              } catch {
                show(fr.answer.copyFailed, 'info')
              }
            }}
          >
            <Copy aria-hidden />
            {fr.report.copy}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
