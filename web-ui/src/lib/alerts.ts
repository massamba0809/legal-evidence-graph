/**
 * Garde-fous visibles : à partir d'un résultat du moteur, liste ordonnée des alertes à afficher.
 *
 *  critique  : aucune preuve (no_evidence), question ou réponse bloquée, texte possiblement abrogé,
 *              citations écartées, données de démonstration — jamais masquable, dans les deux profils ;
 *  attention : statut à vérifier, texte numérisé, pas de réponse rédigée, mots absents du corpus,
 *              informations de sécurité ; en plus pour l'Agent : liens à vérifier, graphe en secours ;
 *  information : avertissement juridique ; score de recherche (Agent seulement).
 *
 * Profil Particulier (ctx.expert faux) : formulations simples, aucun détail d'infrastructure (graphe en
 * secours, liens déduits, scores, OCR), et un seul message quand la réponse rédigée manque — la notice
 * « contrôle approfondi indisponible » y est fusionnée et n'est jamais montrée telle quelle.
 * Aucun nom de modèle ni de détecteur de sécurité n'est affiché, quel que soit le profil.
 */
import { fr } from '@/i18n/fr'
import type { DocumentInfo, Evidence, PipelineResult } from '@/types/api'
import { articleNumberFromId, docShort, docWithArticle } from './format'
import { isRestrictedNotice, redactTechnicalNames } from './presentation'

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
export function repealedByPhrase(
  docId: string,
  evidence: Evidence[],
  documents?: AlertContext['documents'],
  { withArticle = true }: { withArticle?: boolean } = {},
): string {
  const rel = documents?.[docId]?.relations?.find((r) => r.relation_type === 'REPEALS' && r.direction === 'in')
  if (rel) {
    const num = withArticle ? articleNumberFromId(rel.evidence_article_id) : null
    return `${docWithArticle(rel.source_document_id)}${num ? ` (art. ${num})` : ''}`
  }
  const by = evidence.find((e) => e.document_id === docId && e.repealed_by)?.repealed_by
  return by ? docWithArticle(by) : fr.alerts.repealedByDefault
}

const capitalize = (t: string) => t.charAt(0).toUpperCase() + t.slice(1)

export function deriveAlerts(run: PipelineResult, ctx: AlertContext = {}): UiAlert[] {
  const result = run.result
  const pack = run.evidence_pack
  const evidence = pack.evidence
  const expert = Boolean(ctx.expert)
  const clean = (t: string) => redactTechnicalNames(t, [result.model])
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

  // 2. Refusée par la politique de sécurité : message contextualisé du moteur (jamais de détail technique)
  const security = result.security ?? run.security
  if (result.generation_mode === 'blocked') {
    const stage = result.blocked_stage ?? 'input'
    const beforeAnswer = stage !== 'output'
    alerts.push({
      id: `blocked-${stage}`,
      level: 'critical',
      title: clean(security?.title || (beforeAnswer ? fr.blocked.inputTitle : fr.blocked.outputTitle)),
      body: clean(security?.message || (beforeAnswer ? fr.blocked.inputBody : fr.blocked.outputBody)),
      details: security?.incident_id ? [fr.blocked.reference(security.incident_id)] : undefined,
    })
    if (beforeAnswer) return alerts
  }
  // Informations de sécurité (consignes ignorées, document écarté). La notice « mode restreint »
  // (contrôle approfondi indisponible) est fusionnée avec l'absence de réponse rédigée (voir plus bas).
  const notices = security?.status === 'notice' ? security.notices : []
  const restricted = notices.filter(isRestrictedNotice)
  const fallback = result.generation_mode === 'fallback'
  for (const [i, notice] of notices.entries()) {
    if (isRestrictedNotice(notice) && (fallback || !expert)) continue
    alerts.push({ id: `security-notice-${i}`, level: 'warning', title: fr.blocked.noticeTitle, body: clean(notice) })
  }

  // 3. Textes possiblement abrogés, par document
  const repealedDocs = [...new Set(evidence.filter((e) => e.is_repealed).map((e) => e.document_id))]
  for (const docId of repealedDocs) {
    const numbers = evidence.filter((e) => e.document_id === docId && e.is_repealed).map((e) => e.article_number)
    alerts.push(
      expert
        ? {
            id: `repealed-${docId}`,
            level: 'critical',
            title: fr.alerts.repealedTitle,
            body: fr.alerts.repealedBody(docShort(docId), repealedByPhrase(docId, evidence, ctx.documents)),
            details: [`${docShort(docId)} : ${list(numbers.map((n) => `art. ${n}`))}`],
          }
        : {
            id: `repealed-${docId}`,
            level: 'critical',
            title: fr.alerts.repealedTitleSimple,
            body: fr.alerts.repealedBodySimple(
              capitalize(docWithArticle(docId)),
              repealedByPhrase(docId, evidence, ctx.documents, { withArticle: false }),
            ),
            details: [fr.alerts.repealedDetailsSimple(list(numbers.map((n) => `art. ${n}`)))],
          },
    )
  }

  // 4. Citations écartées
  if (result.rejected_citations.length) {
    alerts.push({
      id: 'rejected-citations',
      level: 'critical',
      title: fr.alerts.rejectedTitle,
      body: fr.alerts.rejectedBody(result.rejected_citations.length),
      details: expert
        ? result.rejected_citations.map((r) => `${r.article_number ? `Art. ${r.article_number} — ` : ''}${r.reason}${r.quote ? ` : « ${r.quote} »` : ''}`)
        : undefined,
    })
  }

  // 5. Corpus de démonstration
  if (evidence.some((e) => e.is_demo) || run.corpus_source === 'demo') {
    alerts.push({ id: 'demo', level: 'critical', title: fr.alerts.demoTitle, body: fr.alerts.demoBody })
  }

  // --- Attention
  if (fallback) {
    alerts.push(
      expert
        ? {
            id: 'fallback',
            level: 'warning',
            title: fr.alerts.fallbackTitle,
            body: fr.alerts.fallbackBody,
            details: restricted.length ? restricted.map(clean) : undefined,
          }
        : { id: 'fallback', level: 'warning', title: fr.alerts.noDraftTitle, body: fr.alerts.noDraftBody },
    )
  }
  if (result.model_says_insufficient) {
    alerts.push(
      expert
        ? { id: 'insufficient', level: 'warning', title: fr.alerts.insufficientTitle, body: fr.alerts.insufficientBody }
        : { id: 'insufficient', level: 'warning', title: fr.alerts.insufficientTitleSimple, body: fr.alerts.insufficientBodySimple },
    )
  }
  const toVerify = evidence.filter((e) => e.status === 'to_verify' && !e.is_demo)
  if (toVerify.length) {
    const byDoc = [...new Set(toVerify.map((e) => e.document_id))]
    alerts.push({
      id: 'to-verify',
      level: 'warning',
      title: expert ? fr.alerts.toVerifyTitle : fr.alerts.toVerifyTitleSimple,
      body: expert ? fr.alerts.toVerifyBody : fr.alerts.toVerifyBodySimple,
      details: byDoc.map((d) => `${docShort(d)} : ${list(toVerify.filter((e) => e.document_id === d).map((e) => `art. ${e.article_number}`))}`),
    })
  }
  const ocrDocs = [...new Set(evidence.filter((e) => e.source_quality === 'ocr').map((e) => e.document_id))]
  if (ocrDocs.length) {
    const docs = ocrDocs.map((d) => docShort(d)).join(', ')
    alerts.push(
      expert
        ? { id: 'ocr', level: 'warning', title: fr.alerts.ocrTitle, body: fr.alerts.ocrBody(docs) }
        : { id: 'scanned', level: 'warning', title: fr.alerts.scannedTitle, body: fr.alerts.scannedBody(docs) },
    )
  }
  const unverifiedLinks = pack.graph_relations.filter((r) => !r.verified)
  if (expert && unverifiedLinks.length) {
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
  if (expert && run.graph_source === 'json_fallback') {
    alerts.push({ id: 'graph-fallback', level: 'warning', title: fr.alerts.graphFallbackTitle, body: fr.alerts.graphFallbackBody })
  }

  // --- Information
  alerts.push({ id: 'advice', level: 'info', title: fr.alerts.levels.info, body: expert ? fr.alerts.adviceInfo : fr.alerts.adviceSimple })
  if (expert && evidence.some((e) => e.bm25_score != null)) {
    alerts.push({ id: 'bm25', level: 'info', title: fr.alerts.levels.info, body: fr.alerts.bm25Info })
  }

  return alerts.sort((a, b) => LEVEL_ORDER[a.level] - LEVEL_ORDER[b.level])
}

export const hasCritical = (alerts: UiAlert[]) => alerts.some((a) => a.level === 'critical')
