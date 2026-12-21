import { BookMarked, CircleAlert, Clock, Network, Route, ScrollText, WifiOff } from 'lucide-react'
import { useMemo, useRef, useState } from 'react'
import { AlertStack } from '@/components/guardrails/AlertStack'
import { GuardrailAlert } from '@/components/guardrails/GuardrailAlert'
import { StatusBadge } from '@/components/guardrails/StatusBadge'
import { Skeleton } from '@/components/ui/skeleton'
import { useDocuments } from '@/hooks/useData'
import { fr } from '@/i18n/fr'
import { deriveAlerts, repealedByPhrase, type UiAlert } from '@/lib/alerts'
import type { MessageRow } from '@/lib/db'
import { docShort, formatDateTime, isOutdated } from '@/lib/format'
import { Markdown } from '@/lib/markdown'
import { citizenLimitations, redactTechnicalNames } from '@/lib/presentation'
import { cn } from '@/lib/utils'
import type { RunState } from '@/store/session'
import { isExpert } from '@/store/ui'
import type { Evidence, PipelineResult } from '@/types/api'
import { AnswerActions } from './AnswerActions'
import { CitationCard } from './CitationCard'
import { ErrorPanel } from './ErrorPanel'
import { Limitations } from './Limitations'
import { ProgressSteps } from './ProgressSteps'
import { RefusalView } from './RefusalView'
import { RelatedProvisions } from './RelatedProvisions'
import { Section } from './Section'
import { ToCheckBlock, ToCheckSummary } from './ToCheck'
import { TraceTimeline } from './TraceTimeline'

/** Apparition en cascade (CSS) : visible même si les fonctions d'animation ne sont pas encore chargées. */
function Rise({ i = 0, children, className }: { i?: number; children: React.ReactNode; className?: string }) {
  return (
    <div className={cn('animate-rise', className)} style={{ animationDelay: `${Math.min(i, 8) * 70}ms` }}>
      {children}
    </div>
  )
}

export interface DossierProps {
  message: MessageRow
  live?: RunState | null
  onRetry: (question: string) => void
  onAsk: (question: string) => void
  onUseOffline?: () => void
}

/** Un dossier question → réponse structurée (pas une bulle de discussion). */
export function AnswerDossier({ message, live, onRetry, onAsk, onUseOffline }: DossierProps) {
  const expert = isExpert(message.profile)
  const running = live?.phase === 'running'
  const result: PipelineResult | undefined = message.result ?? (live?.phase === 'done' ? live.result : undefined)
  const error = message.status === 'error' ? message.error : live?.phase === 'error' ? live.error : undefined
  const generatedAt = message.completedAt ?? message.createdAt

  return (
    <article data-dossier aria-labelledby={`q-${message.id}`} className="scroll-mt-24 space-y-5">
      <header className="space-y-1.5">
        <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted">
          <span className="font-semibold uppercase tracking-wide">{fr.answer.you}</span>
          <span className="inline-flex items-center gap-1">
            <Clock className="size-3.5" aria-hidden />
            {formatDateTime(message.createdAt)}
          </span>
          <span>{expert ? fr.profile.agentShort : fr.profile.citizenShort}</span>
          {message.offline && (
            <span className="inline-flex items-center gap-1 font-semibold text-warn">
              <WifiOff className="size-3.5" aria-hidden />
              {fr.health.offline}
            </span>
          )}
        </p>
        <h2 id={`q-${message.id}`} className="font-display text-[1.6rem] font-semibold leading-tight text-ink sm:text-[2rem]">
          {message.question}
        </h2>
      </header>

      {running && live && (
        <div className="space-y-4" aria-busy="true">
          <ProgressSteps steps={live.steps} current={live.current} expert={expert} />
          {live.evidence ? (
            <EvidencePreview evidence={live.evidence.evidence_pack.evidence} expert={expert} />
          ) : (
            <DossierSkeleton />
          )}
        </div>
      )}

      {!running && error && error.kind !== 'aborted' && (
        <ErrorPanel
          kind={error.kind}
          message={error.message}
          offline={Boolean(message.offline)}
          onRetry={() => onRetry(message.question)}
          onUseOffline={onUseOffline}
          onAsk={onAsk}
        />
      )}
      {!running && error?.kind === 'aborted' && <p className="text-[0.95rem] text-muted">{error.message}</p>}

      {!running && result && (
        <div className="space-y-6">
          <Result run={result} message={message} expert={expert} generatedAt={generatedAt} onAsk={onAsk} />
        </div>
      )}
    </article>
  )
}

function Result({ run, message, expert, generatedAt, onAsk }: { run: PipelineResult; message: MessageRow; expert: boolean; generatedAt: number; onAsk: (q: string) => void }) {
  const pack = run.evidence_pack
  const r = run.result
  const repealedDocs = useMemo(() => [...new Set(pack.evidence.filter((e) => e.is_repealed).map((e) => e.document_id))], [pack.evidence])
  const documents = useDocuments(repealedDocs)
  const alerts = useMemo(() => deriveAlerts(run, { documents, expert }), [run, documents, expert])
  const byId = useMemo(() => new Map(pack.evidence.map((e) => [e.article_id, e])), [pack.evidence])
  const outdated = isOutdated(generatedAt)
  const critical = alerts.filter((a) => a.level === 'critical')
  const vigilance = alerts.filter((a) => a.level !== 'critical')
  const modelNames = [r.model]

  if (r.generation_mode === 'no_evidence') {
    return (
      <>
        <Rise i={1}>
          <AlertStack alerts={alerts} />
        </Rise>
        <Rise i={2}>
          <RefusalView onExample={onAsk} />
        </Rise>
        <Rise i={3}>
          <AnswerActions run={run} generatedAt={generatedAt} messageId={message.id} expert={expert} />
        </Rise>
      </>
    )
  }

  const blockedInput = r.generation_mode === 'blocked' && r.blocked_stage !== 'output'
  const retrieved = pack.evidence.filter((e) => e.origin === 'retrieved')
  const citations = r.citations.length
    ? r.citations
    : r.generation_mode === 'blocked'
      ? retrieved.map((e) => ({
          article_id: e.article_id,
          article_number: e.article_number,
          document_title: e.document_title,
          pdf_page: e.pdf_page,
          source_url: e.source_url,
          status: e.status,
          quote: e.excerpt,
          quote_verified: true,
        }))
      : []

  if (!expert) {
    return (
      <CitizenResult
        run={run}
        alerts={alerts}
        citations={citations}
        byId={byId}
        documents={documents}
        blockedInput={blockedInput}
        generatedAt={generatedAt}
        outdated={outdated}
        messageId={message.id}
      />
    )
  }

  return (
    <>
      <Rise i={4}>
        <p className="mb-3 text-sm text-muted">
          {fr.answer.generatedOn(formatDateTime(generatedAt))}
          {r.generation_mode === 'llm' && ` · ${fr.answer.model}`}
          {r.cached && ` (${fr.answer.cached})`}
        </p>
        {outdated && (
          <GuardrailAlert level="warning" title={fr.answer.generatedOn(formatDateTime(generatedAt))} className="mb-3">
            {fr.answer.outdated}
          </GuardrailAlert>
        )}
        {critical.length > 0 && <AlertStack alerts={critical} />}
      </Rise>

      {!blockedInput && r.generation_mode !== 'blocked' && (
        <Rise i={5}>
          <Section title={fr.answer.sections.answer} icon={<ScrollText aria-hidden />}>
            <AnswerBody result={r} citations={citations} messageId={message.id} fallback={fr.answer.extractsIntro} />
          </Section>
        </Rise>
      )}

      {!blockedInput && citations.length > 0 && (
        <Rise i={6}>
          <Section
            title={fr.answer.sections.legalBasis}
            icon={<BookMarked aria-hidden />}
            aside={<span className="text-sm text-muted">{fr.answer.retrievedCount(pack.retrieved_count)}</span>}
          >
            <div className="space-y-3">
              {citations.map((c, i) => {
                const ev = byId.get(c.article_id)
                return (
                  <CitationCard
                    key={`${c.article_id}-${i}`}
                    index={i + 1}
                    anchorId={`cite-${message.id}-${i}`}
                    citation={c}
                    evidence={ev}
                    expert={expert}
                    repealedNotice={ev?.is_repealed ? fr.alerts.repealedCard(repealedByPhrase(ev.document_id, pack.evidence, documents)) : undefined}
                  />
                )
              })}
            </div>
          </Section>
        </Rise>
      )}

      {!blockedInput && (
        <Rise i={7}>
          <Section
            title={fr.answer.sections.related}
            icon={<Network aria-hidden />}
            aside={<span className="text-sm text-muted">{fr.answer.relatedCount(pack.related_count)}</span>}
          >
            <RelatedProvisions evidence={pack.evidence} relations={pack.graph_relations} expert={expert} />
          </Section>
        </Rise>
      )}

      <Rise i={8}>
        <Section title={fr.answer.sections.howBuilt} icon={<Route aria-hidden />}>
          <TraceTimeline trace={run.trace} expert={expert} redact={modelNames} />
        </Section>
      </Rise>

      {(r.limitations.length > 0 || vigilance.length > 0) && (
        <Rise i={9}>
          <Section title={fr.answer.sections.limits} icon={<CircleAlert aria-hidden />}>
            <div className="space-y-3">
              {vigilance.length > 0 && <AlertStack alerts={vigilance} defaultOpen={expert} />}
              {r.limitations.length > 0 && <Limitations items={r.limitations.map((l) => redactTechnicalNames(l, modelNames))} />}
            </div>
          </Section>
        </Rise>
      )}

      <Rise i={10}>
        <AnswerActions run={run} generatedAt={generatedAt} messageId={message.id} expert />
      </Rise>
    </>
  )
}

type Citations = PipelineResult['result']['citations']

/**
 * Profil Particulier : la réponse d'abord. Au-dessus, seules les alertes critiques (abrogation, refus,
 * citations écartées) et une ligne « N points à vérifier » ; les points de vigilance sont regroupés dans
 * un bloc unique, après les sources. Ni trace technique, ni score, ni identifiant interne.
 */
function CitizenResult({
  run,
  alerts,
  citations,
  byId,
  documents,
  blockedInput,
  generatedAt,
  outdated,
  messageId,
}: {
  run: PipelineResult
  alerts: UiAlert[]
  citations: Citations
  byId: Map<string, Evidence>
  documents: Parameters<typeof repealedByPhrase>[2]
  blockedInput: boolean
  generatedAt: number
  outdated: boolean
  messageId: string
}) {
  const r = run.result
  const pack = run.evidence_pack
  const blockId = `a-verifier-${messageId}`
  const blockRef = useRef<HTMLElement>(null)
  const [open, setOpen] = useState(false)
  const critical = alerts.filter((a) => a.level === 'critical')
  const noDraft = alerts.find((a) => a.id === 'fallback')
  const toCheck = alerts.filter((a) => a.level === 'warning' && a.id !== 'fallback')
  const notes = useMemo(() => citizenLimitations(r.limitations), [r.limitations])
  const advice = alerts.find((a) => a.id === 'advice')
  const count = toCheck.length + (notes.length ? 1 : 0)
  const openBlock = () => {
    setOpen(true)
    requestAnimationFrame(() => blockRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }))
  }

  return (
    <>
      <Rise i={4}>
        <p className="mb-3 text-sm text-muted">
          {fr.answer.generatedOn(formatDateTime(generatedAt))}
          {r.cached && ` (${fr.answer.cached})`}
        </p>
        {outdated && (
          <GuardrailAlert level="warning" title={fr.answer.generatedOn(formatDateTime(generatedAt))} className="mb-3">
            {fr.answer.outdated}
          </GuardrailAlert>
        )}
        <div className="space-y-2.5">
          <AlertStack alerts={critical} showInfo={false} />
          {!blockedInput && <ToCheckSummary count={count} onOpen={openBlock} targetId={blockId} />}
        </div>
      </Rise>

      {!blockedInput && r.generation_mode !== 'blocked' && (
        <Rise i={5}>
          <Section title={fr.answer.sections.answer} icon={<ScrollText aria-hidden />}>
            <AnswerBody result={r} citations={citations} messageId={messageId} fallback={noDraft?.body ?? fr.alerts.noDraftBody} />
          </Section>
        </Rise>
      )}

      {!blockedInput && citations.length > 0 && (
        <Rise i={6}>
          <Section
            title={fr.answer.sections.legalBasis}
            icon={<BookMarked aria-hidden />}
            aside={<span className="text-sm text-muted">{fr.answer.retrievedCount(pack.retrieved_count)}</span>}
          >
            <div className="space-y-3">
              {citations.map((c, i) => {
                const ev = byId.get(c.article_id)
                return (
                  <CitationCard
                    key={`${c.article_id}-${i}`}
                    index={i + 1}
                    anchorId={`cite-${messageId}-${i}`}
                    citation={c}
                    evidence={ev}
                    expert={false}
                    repealedNotice={
                      ev?.is_repealed ? fr.alerts.repealedCardSimple(repealedByPhrase(ev.document_id, pack.evidence, documents, { withArticle: false })) : undefined
                    }
                  />
                )
              })}
            </div>
          </Section>
        </Rise>
      )}

      {!blockedInput && (
        <Rise i={7}>
          <ToCheckBlock ref={blockRef} id={blockId} alerts={toCheck} notes={notes} open={open} onOpenChange={setOpen} />
        </Rise>
      )}

      {!blockedInput && pack.related_count > 0 && (
        <Rise i={8}>
          <Section title={fr.answer.sections.related} icon={<Network aria-hidden />}>
            <RelatedProvisions evidence={pack.evidence} relations={pack.graph_relations} expert={false} />
          </Section>
        </Rise>
      )}

      {advice && (
        <Rise i={9}>
          <GuardrailAlert level="info" title={advice.title}>
            {advice.body}
          </GuardrailAlert>
        </Rise>
      )}

      <Rise i={10}>
        <AnswerActions run={run} generatedAt={generatedAt} messageId={messageId} expert={false} />
      </Rise>
    </>
  )
}

/** Réponse rédigée et puces de références (communes aux deux profils) ; `fallback` s'affiche sans rédaction. */
function AnswerBody({ result: r, citations, messageId, fallback }: { result: PipelineResult['result']; citations: Citations; messageId: string; fallback: string }) {
  return (
    <div className="doc-surface overflow-hidden" aria-live="polite">
      <div className="space-y-4 p-5 sm:p-7">
        {r.generation_mode === 'llm' ? (
          <>
            <Markdown source={r.answer} className="answer-prose" />
            {r.explanation && (
              <div className="border-t border-border pt-4">
                <p className="eyebrow mb-1.5">{fr.answer.explanation}</p>
                <Markdown source={r.explanation} className="answer-prose text-ink-2" />
              </div>
            )}
          </>
        ) : (
          <p className="text-[1.02rem] leading-relaxed text-ink-2">{fallback}</p>
        )}
      </div>
      {citations.length > 0 && (
        <div className="flex flex-wrap items-center gap-2 border-t border-border bg-surface-2 px-5 py-3 sm:px-7">
          <span className="eyebrow mr-1">{fr.answer.references}</span>
          {citations.map((c, i) => (
            <button key={`${c.article_id}-${i}`} type="button" className="ref-chip" onClick={() => focusCitation(messageId, i)}>
              <span className="ref-num">{i + 1}</span>
              {fr.answer.article(c.article_number)}
              {c.pdf_page != null && <span className="text-muted">· p. {c.pdf_page}</span>}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

/** Fait défiler jusqu'à la citation n° i et la met brièvement en évidence. */
function focusCitation(messageId: string, i: number) {
  const el = document.getElementById(`cite-${messageId}-${i}`)
  if (!el) return
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches || document.documentElement.dataset.motion === 'reduced'
  el.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'center' })
  el.classList.remove('flash-target')
  void el.offsetWidth // relance l'animation
  el.classList.add('flash-target')
  el.focus({ preventScroll: true })
}

/** Preuves affichées avant la réponse (la génération peut être lente). */
function EvidencePreview({ evidence, expert }: { evidence: Evidence[]; expert: boolean }) {
  const retrieved = evidence.filter((e) => e.origin === 'retrieved')
  return (
    <div className="space-y-3">
      <p className="text-[0.95rem] font-semibold text-primary" aria-live="polite">
        {retrieved.length ? fr.answer.evidenceFirst : fr.answer.preparing}
      </p>
      <ul className="space-y-2.5">
          {retrieved.map((e, i) => (
            <li key={e.article_id} className="card animate-rise p-4" style={{ animationDelay: `${i * 70}ms` }}>
              <p className="mb-1 flex flex-wrap items-center gap-2 text-sm text-muted">
                <span className="font-semibold text-ink">{fr.answer.article(e.article_number)}</span>
                <span>· {docShort(e.document_id, e.document_title)}</span>
                {e.is_repealed && <StatusBadge kind="possibly_repealed" />}
                {expert && e.bm25_score != null && <span className="text-xs">BM25 {e.bm25_score.toLocaleString('fr-FR')}</span>}
              </p>
              <p className="legal-text line-clamp-3 text-[0.98rem]">{e.excerpt}</p>
            </li>
          ))}
      </ul>
      <div className={cn('card space-y-2 p-4')} aria-hidden>
        <Skeleton className="h-4 w-1/3" />
        <Skeleton className="h-4 w-full" />
        <Skeleton className="h-4 w-11/12" />
      </div>
    </div>
  )
}

/** Squelette qui a la forme du contenu final. */
function DossierSkeleton() {
  return (
    <div className="space-y-3" aria-hidden>
      <div className="card space-y-2.5 p-5">
        <Skeleton className="h-4 w-28" />
        <Skeleton className="h-4 w-full" />
        <Skeleton className="h-4 w-10/12" />
        <Skeleton className="h-4 w-9/12" />
      </div>
      {[0, 1].map((i) => (
        <div key={i} className="card space-y-2.5 p-5">
          <Skeleton className="h-3.5 w-40" />
          <Skeleton className="h-5 w-56" />
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-4 w-11/12" />
        </div>
      ))}
    </div>
  )
}
