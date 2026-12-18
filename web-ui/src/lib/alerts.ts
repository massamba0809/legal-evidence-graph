/**
 * Garde-fous visibles : à partir d'un résultat du moteur, liste ordonnée des alertes à afficher.
 *
 *  critique  : aucune preuve (no_evidence), question ou réponse bloquée, texte possiblement abrogé,
 *              citations écartées, données de démonstration — jamais masquable ;
 *  attention : statut à vérifier, texte OCR, liens à vérifier, pas de synthèse (fallback), graphe en secours,
 *              contrôle de sécurité en panne, mots absents du corpus ;
 *  information : avertissement général, score de recherche (mode expert).
 */
import { fr } from '@/i18n/fr'
import type { DocumentInfo, Evidence, PipelineResult } from '@/types/api'
import { articleNumberFromId, docShort, docWithArticle } from './format'

export type AlertLevel = 'critical' | 'warning' | 'info'

export interface UiAlert {
  id: string
  level: AlertLevel
  title: string
  body: string
  details?: string[]
}

export interface AlertContext {
  /** Métadonnées des documents (GET /api/documents/{id}), pour nommer le texte abrogeant. */
  documents?: Record<string, DocumentInfo | undefined>
  expert?: boolean
}

const LEVEL_ORDER: Record<AlertLevel, number> = { critical: 0, warning: 1, info: 2 }

function list(items: string[]): string {
  return [...new Set(items)].join(', ')
}

/** « le Code du travail 2026 (art. 462) », d'après la relation REPEALS entrante du document. */
export function repealedByPhrase(docId: string, evidence: Evidence[], documents?: AlertContext['documents']): string {
  const rel = documents?.[docId]?.relations?.find((r) => r.relation_type === 'REPEALS' && r.direction === 'in')
  if (rel) {
    const num = articleNumberFromId(rel.evidence_article_id)
    return `${docWithArticle(rel.source_document_id)}${num ? ` (art. ${num})` : ''}`
  }
  const by = evidence.find((e) => e.document_id === docId && e.repealed_by)?.repealed_by
  return by ? docWithArticle(by) : fr.alerts.repealedByDefault
}

export function deriveAlerts(run: PipelineResult, ctx: AlertContext = {}): UiAlert[] {
  const result = run.result
  const pack = run.evidence_pack
  const evidence = pack.evidence
  const alerts: UiAlert[] = []

  // 1. Aucune preuve : uniquement l'alerte critique (pas de texte qui ressemble à une réponse).
  if (result.generation_mode === 'no_evidence') {
    const terms = pack.unknown_terms ?? []
    return [
      {
        id: 'no-evidence',
        level: 'critical',
        title: fr.refusal.title,
        body: fr.refusal.body,
        details: terms.length ? [fr.refusal.unknownTerms(terms.map((t) => `« ${t} »`).join(', '))] : undefined,
      },
    ]
  }

  // 2. Bloquée par un garde-fou
  if (result.generation_mode === 'blocked') {
    const stage = result.blocked_stage ?? 'input'
    const verdicts = stage === 'input' ? run.guardrails?.input ?? [] : run.guardrails?.output ? [run.guardrails.output] : []
    const reasons = verdicts.filter((v) => v.status === 'blocked').map((v) => `${v.detector} : ${v.detail}`)
    alerts.push({
      id: `blocked-${stage}`,
      level: 'critical',
      title: stage === 'input' ? fr.blocked.inputTitle : fr.blocked.outputTitle,
      body: stage === 'input' ? fr.blocked.inputBody : fr.blocked.outputBody,
      details: reasons.length ? reasons : undefined,
    })
    if (stage === 'input') return alerts
  }

  // 3. Textes possiblement abrogés, par document
  const repealedDocs = [...new Set(evidence.filter((e) => e.is_repealed).map((e) => e.document_id))]
  for (const docId of repealedDocs) {
    const arts = evidence.filter((e) => e.document_id === docId && e.is_repealed).map((e) => `art. ${e.article_number}`)
    alerts.push({
      id: `repealed-${docId}`,
      level: 'critical',
      title: fr.alerts.repealedTitle,
      body: fr.alerts.repealedBody(docShort(docId), repealedByPhrase(docId, evidence, ctx.documents)),
      details: [`${docShort(docId)} : ${list(arts)}`],
    })
  }

  // 4. Citations écartées
  if (result.rejected_citations.length) {
    alerts.push({
      id: 'rejected-citations',
      level: 'critical',
      title: fr.alerts.rejectedTitle,
      body: fr.alerts.rejectedBody(result.rejected_citations.length),
      details: ctx.expert
        ? result.rejected_citations.map((r) => `${r.article_number ? `Art. ${r.article_number} — ` : ''}${r.reason}${r.quote ? ` : « ${r.quote} »` : ''}`)
        : undefined,
    })
  }

  // 5. Corpus de démonstration
  if (evidence.some((e) => e.is_demo) || run.corpus_source === 'demo') {
    alerts.push({ id: 'demo', level: 'critical', title: fr.alerts.demoTitle, body: fr.alerts.demoBody })
  }

  // --- Attention
  if (result.generation_mode === 'fallback') {
    alerts.push({ id: 'fallback', level: 'warning', title: fr.alerts.fallbackTitle, body: fr.alerts.fallbackBody })
  }
  if (result.model_says_insufficient) {
    alerts.push({ id: 'insufficient', level: 'warning', title: fr.alerts.insufficientTitle, body: fr.alerts.insufficientBody })
  }
  const toVerify = evidence.filter((e) => e.status === 'to_verify' && !e.is_demo)
  if (toVerify.length) {
    const byDoc = [...new Set(toVerify.map((e) => e.document_id))]
    alerts.push({
      id: 'to-verify',
      level: 'warning',
      title: fr.alerts.toVerifyTitle,
      body: fr.alerts.toVerifyBody,
      details: byDoc.map((d) => `${docShort(d)} : ${list(toVerify.filter((e) => e.document_id === d).map((e) => `art. ${e.article_number}`))}`),
    })
  }
  const ocrDocs = [...new Set(evidence.filter((e) => e.source_quality === 'ocr').map((e) => e.document_id))]
  if (ocrDocs.length) {
    alerts.push({ id: 'ocr', level: 'warning', title: fr.alerts.ocrTitle, body: fr.alerts.ocrBody(ocrDocs.map((d) => docShort(d)).join(', ')) })
  }
  const unverifiedLinks = pack.graph_relations.filter((r) => !r.verified)
  if (unverifiedLinks.length) {
    alerts.push({ id: 'links', level: 'warning', title: fr.alerts.relationsTitle, body: fr.alerts.relationsBody(unverifiedLinks.length) })
  }
  const terms = pack.unknown_terms ?? []
  if (terms.length) {
    alerts.push({
      id: 'unknown-terms',
      level: 'warning',
      title: fr.alerts.unknownTermsTitle,
      body: fr.alerts.unknownTermsBody(terms.map((t) => `« ${t} »`).join(', ')),
    })
  }
  for (const v of [...(run.guardrails?.input ?? []), ...(run.guardrails?.output ? [run.guardrails.output] : [])]) {
    if (v.status === 'error') {
      alerts.push({ id: `guard-error-${v.detector}-${v.stage}`, level: 'warning', title: fr.alerts.guardErrorTitle, body: fr.alerts.guardErrorBody(v.detector) })
    }
    if (v.status === 'tolerated') {
      alerts.push({ id: `guard-tolerated-${v.stage}`, level: 'info', title: fr.alerts.toleratedTitle, body: `${v.detector} : ${v.detail}.` })
    }
  }
  if (run.graph_source === 'json_fallback') {
    alerts.push({ id: 'graph-fallback', level: 'warning', title: fr.alerts.graphFallbackTitle, body: fr.alerts.graphFallbackBody })
  }

  // --- Information
  alerts.push({ id: 'advice', level: 'info', title: fr.alerts.levels.info, body: fr.alerts.adviceInfo })
  if (ctx.expert && evidence.some((e) => e.bm25_score != null)) {
    alerts.push({ id: 'bm25', level: 'info', title: fr.alerts.levels.info, body: fr.alerts.bm25Info })
  }

  return alerts.sort((a, b) => LEVEL_ORDER[a.level] - LEVEL_ORDER[b.level])
}

export const hasCritical = (alerts: UiAlert[]) => alerts.some((a) => a.level === 'critical')
