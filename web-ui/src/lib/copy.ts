import { fr } from '@/i18n/fr'
import type { PipelineResult } from '@/types/api'
import { docShort, formatDateTime, relationVerb } from './format'
import { markdownToText } from './markdown'

/** Réponse en texte brut avec ses références, pour le presse-papiers. */
export function answerAsText(run: PipelineResult, generatedAt: number): string {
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
      out.push(fr.answer.extractsIntro)
    }
    out.push('', `${fr.answer.sections.legalBasis} :`)
    for (const c of r.citations) {
      out.push(`- ${fr.answer.article(c.article_number)} — ${c.document_title}, ${fr.answer.page(c.pdf_page)} : « ${c.quote.replace(/\s+/g, ' ').trim()} »`)
    }
    const related = run.evidence_pack.graph_relations
    if (related.length) {
      out.push('', `${fr.answer.sections.related} :`)
      for (const rel of related) {
        out.push(`- Art. ${rel.source_number ?? '?'} ${relationVerb(rel.relation_type)} art. ${rel.target_number ?? '?'} (${rel.verified ? fr.status.linkVerified : fr.status.linkToVerify})`)
      }
    }
  }
  if (r.limitations.length) {
    out.push('', `${fr.answer.sections.limits} :`)
    for (const l of [...new Set(r.limitations)]) out.push(`- ${markdownToText(l)}`)
  }
  const docs = [...new Set(run.evidence_pack.evidence.map((e) => docShort(e.document_id, e.document_title)))]
  if (docs.length) out.push('', `Documents : ${docs.join(' ; ')}`)
  out.push('', `${fr.answer.generatedOn(formatDateTime(generatedAt))} — ${fr.app.name}.`, fr.app.disclaimer)
  return out.join('\n')
}
