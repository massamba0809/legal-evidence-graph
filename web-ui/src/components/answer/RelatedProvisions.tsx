import { ArrowRight, BookOpen, FileText } from 'lucide-react'
import { DocDot } from '@/components/brand/DocDot'
import { StatusBadge, articleStatusKind } from '@/components/guardrails/StatusBadge'
import { Button } from '@/components/ui/button'
import { fr } from '@/i18n/fr'
import { artLabel, docShort, methodLabel, relationVerb } from '@/lib/format'
import { stripEmoji } from '@/lib/utils'
import { useViewers } from '@/store/viewers'
import type { Evidence, GraphRelation } from '@/types/api'

/** Articles ajoutés par le graphe, avec le chemin (« art. 166 → renvoie à → art. 149 ») et la phrase qui justifie le lien. */
export function RelatedProvisions({ evidence, relations, expert }: { evidence: Evidence[]; relations: GraphRelation[]; expert: boolean }) {
  const related = evidence.filter((e) => e.origin === 'related')
  const openPdf = useViewers((s) => s.openPdf)
  const openArticle = useViewers((s) => s.openArticle)
  const byId = new Map(evidence.map((e) => [e.article_id, e]))
  if (!related.length) return <p className="text-[0.95rem] text-muted">{fr.answer.relatedNone}</p>
  return (
    <div className="space-y-3">
      <p className="text-[0.95rem] text-ink-2">{fr.answer.relatedIntro}</p>
      <ul className="space-y-3">
        {related.map((item) => {
          const links = relations.filter((r) => r.source_article_id === item.article_id || r.target_article_id === item.article_id)
          return (
            <li key={item.article_id} className="card space-y-3 p-4">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <p className="flex items-center gap-2 text-sm text-muted">
                  <DocDot documentId={item.document_id} />
                  {docShort(item.document_id, item.document_title)}
                </p>
                <div className="flex flex-wrap gap-1.5">
                  <StatusBadge kind={articleStatusKind(item.status)} />
                  {item.source_quality === 'ocr' && <StatusBadge kind="ocr" />}
                </div>
              </div>
              {links.map((rel) => {
                const source = byId.get(rel.source_article_id)
                const target = byId.get(rel.target_article_id)
                const method = methodLabel(rel.source_method)
                return (
                  <div key={`${rel.source_article_id}-${rel.target_article_id}-${rel.relation_type}`} className="space-y-2">
                    <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[1rem] font-semibold text-ink">
                      <span>{artLabel(rel.source_number ?? source?.article_number)}</span>
                      <ArrowRight className="size-4 text-muted" aria-hidden />
                      <span className="rounded-md bg-primary-soft px-1.5 py-0.5 text-sm text-primary">{relationVerb(rel.relation_type)}</span>
                      <ArrowRight className="size-4 text-muted" aria-hidden />
                      <span>{artLabel(rel.target_number ?? target?.article_number)}</span>
                      <StatusBadge kind={rel.verified ? 'linkVerified' : 'linkToVerify'} className="ml-1" />
                    </p>
                    {rel.evidence_text && (
                      <figure className="rounded-lg border border-border bg-surface-2 px-3.5 py-2.5">
                        <figcaption className="mb-1 text-xs font-semibold uppercase tracking-wide text-muted">{fr.answer.justification}</figcaption>
                        <blockquote className="legal-text text-[0.98rem]">{stripEmoji(rel.evidence_text)}</blockquote>
                      </figure>
                    )}
                    {expert && (method || rel.confidence != null) && (
                      <p className="text-xs text-muted">
                        {[method, rel.confidence != null ? fr.relation.confidence(rel.confidence) : null, rel.relation_type].filter(Boolean).join(' · ')}
                      </p>
                    )}
                  </div>
                )
              })}
              <div className="flex flex-wrap gap-2">
                <Button variant="outline" size="sm" onClick={() => openArticle(item.article_id, item)}>
                  <BookOpen aria-hidden />
                  {fr.article.card}
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => openPdf({ documentId: item.document_id, documentTitle: docShort(item.document_id, item.document_title), page: item.pdf_page, ocr: item.source_quality === 'ocr' })}
                >
                  <FileText aria-hidden />
                  {fr.answer.viewInText} ({fr.answer.page(item.pdf_page)})
                </Button>
              </div>
            </li>
          )
        })}
      </ul>
    </div>
  )
}
