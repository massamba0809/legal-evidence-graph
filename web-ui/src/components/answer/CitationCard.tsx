import { FileText, Hash } from 'lucide-react'
import { useState } from 'react'
import { DocDot } from '@/components/brand/DocDot'
import { StatusBadge, articleStatusKind } from '@/components/guardrails/StatusBadge'
import { Button } from '@/components/ui/button'
import { useArticle } from '@/hooks/useData'
import { fr } from '@/i18n/fr'
import { docShort } from '@/lib/format'
import { cn, stripEmoji } from '@/lib/utils'
import { useViewers } from '@/store/viewers'
import type { Citation, Evidence } from '@/types/api'

const LONG_QUOTE = 420

/**
 * Carte d'une citation de la base juridique : document, article, intitulé, page, extrait exact (serif),
 * badges de statut et bouton « Voir dans le texte ».
 */
export function CitationCard({
  citation,
  evidence,
  expert,
  repealedNotice,
  index,
  anchorId,
}: {
  citation: Citation
  evidence?: Evidence
  expert: boolean
  repealedNotice?: string
  /** Numéro de la référence dans la réponse ([1], [2]…). */
  index?: number
  /** Ancre ciblée par les références de la réponse. */
  anchorId?: string
}) {
  const openPdf = useViewers((s) => s.openPdf)
  const documentId = evidence?.document_id ?? citation.article_id.replace(/_(T\d+_)?ARTICLE_.*$/, '')
  const article = useArticle(citation.article_id)
  const title = article.data?.article_title ?? null
  const quote = stripEmoji(citation.quote).trim()
  const [full, setFull] = useState(quote.length <= LONG_QUOTE)
  const repealed = evidence?.is_repealed || citation.status === 'possibly_repealed' || citation.status === 'repealed'
  return (
    <article id={anchorId} tabIndex={anchorId ? -1 : undefined} data-citation className={cn('card scroll-mt-24 overflow-hidden transition-shadow focus:outline-none', repealed && 'border-crit-border')}>
      {repealed && repealedNotice && (
        <p className="flex items-start gap-2 border-b border-crit-border bg-crit-bg px-4 py-2.5 text-sm font-semibold text-crit" role="note">
          {repealedNotice}
        </p>
      )}
      <div className="space-y-3 p-4 sm:p-5">
        <header className="flex flex-wrap items-start justify-between gap-x-3 gap-y-2">
          <div className="min-w-0">
            <p className="flex items-center gap-2 text-sm text-muted">
              <DocDot documentId={documentId} />
              <span className="truncate">{docShort(documentId, citation.document_title)}</span>
            </p>
            <h4 className="font-display mt-0.5 flex items-baseline gap-2 text-[1.2rem] font-semibold text-ink">
              {index != null && <span className="ref-num translate-y-[-1px] self-center">{index}</span>}
              {fr.answer.article(citation.article_number)}
              {title && <span className="font-semibold text-ink-2"> — {title}</span>}
            </h4>
          </div>
          <div className="flex flex-wrap gap-1.5">
            <StatusBadge kind={articleStatusKind(citation.status)} />
            {evidence?.source_quality === 'ocr' && <StatusBadge kind="ocr" label={expert ? undefined : fr.status.ocrSimple} />}
            {expert && evidence && <StatusBadge kind={evidence.origin} />}
          </div>
        </header>

        <blockquote className={cn('legal-text border-l-2 border-accent pl-4', !full && 'line-clamp-6')}>{quote}</blockquote>
        {quote.length > LONG_QUOTE && (
          <button type="button" className="text-sm font-semibold text-primary underline-offset-4 hover:underline" onClick={() => setFull((v) => !v)}>
            {full ? fr.answer.quoteShort : fr.answer.quoteFull}
          </button>
        )}

        <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-3">
          <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted">
            <span className="inline-flex items-center gap-1.5">
              <FileText className="size-4" aria-hidden />
              {fr.answer.page(citation.pdf_page)}
            </span>
            {citation.quote_verified && <StatusBadge kind="verified" label={fr.answer.quoteVerified} />}
            {expert && (
              <span className="inline-flex items-center gap-1 font-mono text-xs">
                <Hash className="size-3.5" aria-hidden />
                {citation.article_id}
                {evidence?.bm25_score != null && ` · BM25 ${evidence.bm25_score.toLocaleString('fr-FR')}`}
              </span>
            )}
          </p>
          <Button
            variant="outline"
            size="sm"
            onClick={() =>
              openPdf({ documentId, documentTitle: docShort(documentId, citation.document_title), page: citation.pdf_page, ocr: evidence?.source_quality === 'ocr' })
            }
          >
            <FileText aria-hidden />
            {fr.answer.viewInText}
          </Button>
        </footer>
      </div>
    </article>
  )
}
