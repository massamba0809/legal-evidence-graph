import { ArrowRight, BookOpen, FileText } from 'lucide-react'
import { Fragment, type ReactNode } from 'react'
import { DocDot } from '@/components/brand/DocDot'
import { StatusBadge, articleStatusKind } from '@/components/guardrails/StatusBadge'
import { Button } from '@/components/ui/button'
import { fr } from '@/i18n/fr'
import { artLabel, docShort, docWithArticle, methodLabel, relationVerb } from '@/lib/format'
import { stripEmoji } from '@/lib/utils'
import { useViewers } from '@/store/viewers'
import type { Evidence, GraphRelation } from '@/types/api'

/** Articles ajoutés par le graphe, avec le chemin (« art. 166 → renvoie à → art. 149 ») et la phrase qui justifie le lien. */
export function RelatedProvisions({ evidence, relations, expert }: { evidence: Evidence[]; relations: GraphRelation[]; expert: boolean }) {
  return expert ? <RelatedCards evidence={evidence} relations={relations} /> : <RelatedSentences evidence={evidence} relations={relations} />
}

/** Profil Agent : cartes détaillées (chemin, phrase justificative, méthode, confiance, statut du lien). */
function RelatedCards({ evidence, relations }: { evidence: Evidence[]; relations: GraphRelation[] }) {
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
                    {(method || rel.confidence != null) && (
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

/** « le Code du travail 2026 » -> « du Code du travail 2026 » ; « la Convention… » -> « de la Convention… ». */
function ofDocument(documentId: string): string {
  const d = docWithArticle(documentId)
  if (/^le /i.test(d)) return `du ${d.slice(3)}`
  if (/^les /i.test(d)) return `des ${d.slice(4)}`
  if (/^la /i.test(d)) return `de ${d}`
  if (/^l[’']/i.test(d)) return `de ${d}`
  return `de ${d}`
}

function joinFr<T>(items: T[], render: (x: T, i: number) => ReactNode): ReactNode {
  return items.map((x, i) => (
    <Fragment key={i}>
      {i > 0 && (i === items.length - 1 ? ' et ' : ', ')}
      {render(x, i)}
    </Fragment>
  ))
}

/**
 * Profil Particulier : chaque lien devient une phrase (« L’article 166 du Code du travail 2026 renvoie aussi
 * aux articles 149 et 150. »), sans méthode de détection, confiance ni statut technique. Chaque article
 * cité ouvre sa fiche.
 */
function RelatedSentences({ evidence, relations }: { evidence: Evidence[]; relations: GraphRelation[] }) {
  const openArticle = useViewers((s) => s.openArticle)
  const byId = new Map(evidence.map((e) => [e.article_id, e]))
  const relatedIds = new Set(evidence.filter((e) => e.origin === 'related').map((e) => e.article_id))
  // Regroupe par article source et type de lien, en ne gardant que les liens qui touchent un article ajouté par le graphe
  const groups = new Map<string, { source: string; type: string; targets: string[] }>()
  for (const r of relations) {
    if (r.source_article_id === r.target_article_id) continue
    if (!relatedIds.has(r.source_article_id) && !relatedIds.has(r.target_article_id)) continue
    if (!byId.has(r.source_article_id) || !byId.has(r.target_article_id)) continue
    const key = `${r.source_article_id}|${r.relation_type}`
    const g = groups.get(key) ?? { source: r.source_article_id, type: r.relation_type, targets: [] }
    if (!g.targets.includes(r.target_article_id)) g.targets.push(r.target_article_id)
    groups.set(key, g)
  }
  if (!groups.size) return <p className="text-[0.95rem] text-muted">{fr.answer.relatedNone}</p>

  const articleLink = (id: string, label: string) => {
    const e = byId.get(id)!
    return (
      <button
        type="button"
        onClick={() => openArticle(id, e)}
        className="font-semibold text-primary underline decoration-primary/40 underline-offset-4 hover:decoration-primary"
        aria-label={fr.related.openCard(e.article_number, docShort(e.document_id, e.document_title))}
      >
        {label}
      </button>
    )
  }

  return (
    <div className="space-y-3">
      <p className="text-[0.95rem] text-ink-2">{fr.answer.relatedIntroSimple}</p>
      <ul className="card space-y-2.5 p-4">
        {[...groups.values()].map((g) => {
          const src = byId.get(g.source)!
          const [verb, prep] = fr.related.verbs[g.type] ?? fr.related.other
          const plural = g.targets.length > 1
          const lead = prep ? (plural ? 'aux articles ' : 'à l’article ') : plural ? 'les articles ' : 'l’article '
          return (
            <li key={`${g.source}-${g.type}`} className="text-[1rem] leading-relaxed text-ink">
              L’{articleLink(g.source, `article ${src.article_number}`)} {ofDocument(src.document_id)} {verb} {lead}
              {joinFr(g.targets, (t) => {
                const e = byId.get(t)!
                return (
                  <>
                    {articleLink(t, e.article_number)}
                    {e.document_id !== src.document_id && ` (${docShort(e.document_id, e.document_title)})`}
                  </>
                )
              })}
              .
            </li>
          )
        })}
      </ul>
    </div>
  )
}
