import { fr } from '@/i18n/fr'
import type { PipelineResult } from '@/types/api'
import { docShort, formatDateTime, relationVerb } from './format'
import { markdownToText } from './markdown'
import { citizenLimitations, redactTechnicalNames } from './presentation'

/**
 * Réponse en texte brut avec ses références, pour le presse-papiers.
 * Profil Particulier : ni statut technique des liens, ni limite technique, un seul rappel juridique.
 */
export function answerAsText(run: PipelineResult, generatedAt: number, { expert = true }: { expert?: boolean } = {}): string {
  const r = run.result
  const out: string[] = [`${fr.answer.you} : ${run.question}`, '']
  if (r.generation_mode === 'no_evidence') {
    out.push(fr.refusal.title, fr.refusal.body)
  } else if (r.generation_mode === 'blocked') {
    out.push(markdownToText(r.answer))
  } else {
    if (r.generation_mode === 'llm') {
      out.push(markdownToText(r.answer))
      if (r.explanation) out.push('', markdownToText(r.explanation))
    } else {
      out.push(expert ? fr.answer.extractsIntro : fr.alerts.noDraftBody)
    }
    out.push('', `${fr.answer.sections.legalBasis} :`)
    for (const c of r.citations) {
      out.push(`- ${fr.answer.article(c.article_number)} — ${c.document_title}, ${fr.answer.page(c.pdf_page)} : « ${c.quote.replace(/\s+/g, ' ').trim()} »`)
    }
    const related = run.evidence_pack.graph_relations
    if (related.length) {
      out.push('', `${fr.answer.sections.related} :`)
      for (const rel of related) {
        const status = expert ? ` (${rel.verified ? fr.status.linkVerified : fr.status.linkToVerify})` : ''
        out.push(`- Art. ${rel.source_number ?? '?'} ${relationVerb(rel.relation_type)} art. ${rel.target_number ?? '?'}${status}`)
      }
    }
  }
  const limits = expert ? [...new Set(r.limitations)].map((l) => redactTechnicalNames(l, [r.model])) : citizenLimitations(r.limitations)
  if (limits.length) {
    out.push('', `${fr.answer.sections.limits} :`)
    for (const l of limits) out.push(`- ${markdownToText(l)}`)
  }
  const docs = [...new Set(run.evidence_pack.evidence.map((e) => docShort(e.document_id, e.document_title)))]
  if (docs.length) out.push('', `Documents : ${docs.join(' ; ')}`)
  out.push('', `${fr.answer.generatedOn(formatDateTime(generatedAt))} — ${fr.app.name}.`, expert ? fr.app.disclaimer : fr.alerts.adviceSimple)
  return out.join('\n')
}
