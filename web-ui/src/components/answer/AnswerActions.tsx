import { Copy, Flag, Printer } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useToast } from '@/components/ui/toast'
import { fr } from '@/i18n/fr'
import { answerAsText } from '@/lib/copy'
import { useViewers } from '@/store/viewers'
import type { PipelineResult } from '@/types/api'

export function AnswerActions({ run, generatedAt, messageId, expert }: { run: PipelineResult; generatedAt: number; messageId: string; expert: boolean }) {
  const show = useToast((s) => s.show)
  const openReport = useViewers((s) => s.openReport)
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(answerAsText(run, generatedAt, { expert }))
      show(fr.answer.copied)
    } catch {
      show(fr.answer.copyFailed, 'info')
    }
  }
  return (
    <div className="no-print flex flex-wrap gap-2">
      <Button variant="outline" size="sm" onClick={copy}>
        <Copy aria-hidden />
        {fr.answer.copy}
      </Button>
      <Button variant="outline" size="sm" onClick={() => window.print()}>
        <Printer aria-hidden />
        {fr.answer.print}
      </Button>
      <Button variant="ghost" size="sm" onClick={() => openReport(run.question, messageId)}>
        <Flag aria-hidden />
        {fr.answer.report}
      </Button>
    </div>
  )
}
