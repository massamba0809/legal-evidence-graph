import { FileText } from 'lucide-react'
import { DocDot } from '@/components/brand/DocDot'
import { GuardrailAlert } from '@/components/guardrails/GuardrailAlert'
import { StatusBadge, articleStatusKind } from '@/components/guardrails/StatusBadge'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Skeleton } from '@/components/ui/skeleton'
import { useArticle, useDocuments } from '@/hooks/useData'
import { fr } from '@/i18n/fr'
import { repealedByPhrase } from '@/lib/alerts'
import { docShort } from '@/lib/format'
import { stripEmoji } from '@/lib/utils'
import { isExpert, useUi } from '@/store/ui'
import { useViewers } from '@/store/viewers'

/** Fiche d'un article (clic sur un nœud du graphe ou sur une preuve). */
export function ArticleDialog() {
  const target = useViewers((s) => s.article)
  const close = useViewers((s) => s.closeArticle)
  const openPdf = useViewers((s) => s.openPdf)
  const expert = isExpert(useUi((s) => s.profile))
  const query = useArticle(target?.articleId ?? null)
  const ev = target?.evidence
  const art = query.data
  const documentId = art?.document_id ?? ev?.document_id ?? ''
  const repealed = (art?.status ?? ev?.status) === 'possibly_repealed' || (art?.status ?? ev?.status) === 'repealed'
  const documents = useDocuments(repealed && documentId ? [documentId] : [])
  const content = stripEmoji(art?.content ?? ev?.content ?? '')
  const number = art?.article_number ?? ev?.article_number ?? ''
  const page = art?.pdf_page ?? ev?.pdf_page ?? null
  return (
    <Dialog open={target !== null} onOpenChange={(o) => !o && close()}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogDescription className="flex items-center gap-2">
            {documentId && <DocDot documentId={documentId} />}
            {documentId ? docShort(documentId, art?.document_title ?? ev?.document_title) : fr.article.card}
          </DialogDescription>
          <DialogTitle className="text-xl">
            {number ? fr.answer.article(number) : fr.article.card}
            {art?.article_title && <span className="font-semibold text-ink-2"> — {art.article_title}</span>}
          </DialogTitle>
        </DialogHeader>
        {repealed && documentId && (
          <GuardrailAlert level="critical" title={expert ? fr.alerts.repealedTitle : fr.alerts.repealedTitleSimple}>
            {expert
              ? fr.alerts.repealedCard(repealedByPhrase(documentId, ev ? [ev] : [], documents))
              : fr.alerts.repealedCardSimple(repealedByPhrase(documentId, ev ? [ev] : [], documents, { withArticle: false }))}
          </GuardrailAlert>
        )}
        <div className="flex flex-wrap gap-1.5">
          <StatusBadge kind={articleStatusKind(art?.status ?? ev?.status)} />
          {(art?.source_quality ?? ev?.source_quality) === 'ocr' && <StatusBadge kind="ocr" label={expert ? undefined : fr.status.ocrSimple} />}
          {ev && <StatusBadge kind={ev.origin} />}
        </div>
        <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
          {art?.section && (
            <>
              <dt className="font-semibold text-muted">{fr.article.section}</dt>
              <dd className="text-ink-2">{art.section}</dd>
            </>
          )}
          <dt className="font-semibold text-muted">{fr.article.page}</dt>
          <dd className="text-ink-2">{page ?? '—'}</dd>
          {expert && target && (
            <>
              <dt className="font-semibold text-muted">{fr.article.identifier}</dt>
              <dd className="font-mono text-xs text-ink-2">{target.articleId}</dd>
            </>
          )}
        </dl>
        <div>
          <p className="mb-1.5 text-sm font-bold uppercase tracking-wide text-muted">{fr.article.fullText}</p>
          {content ? (
            <blockquote className="legal-text max-h-[45vh] overflow-y-auto rounded-xl border border-border bg-surface-2 p-4">{content}</blockquote>
          ) : query.isLoading ? (
            <Skeleton className="h-40 w-full" />
          ) : (
            <p className="text-ink-2">{fr.article.notFound}</p>
          )}
        </div>
        {documentId && (
          <Button
            variant="outline"
            className="justify-self-start"
            onClick={() => {
              close()
              openPdf({ documentId, documentTitle: docShort(documentId, art?.document_title ?? ev?.document_title), page, ocr: (art?.source_quality ?? ev?.source_quality) === 'ocr' })
            }}
          >
            <FileText aria-hidden />
            {fr.answer.viewInText}
          </Button>
        )}
      </DialogContent>
    </Dialog>
  )
}
