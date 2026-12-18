import { AnimatePresence, m } from 'framer-motion'
import { BookMarked, CircleAlert, Clock, Network, Route, ScrollText, WifiOff } from 'lucide-react'
import { useMemo } from 'react'
import { AlertStack } from '@/components/guardrails/AlertStack'
import { GuardrailAlert } from '@/components/guardrails/GuardrailAlert'
import { StatusBadge } from '@/components/guardrails/StatusBadge'
import { Skeleton } from '@/components/ui/skeleton'
import { useDocuments } from '@/hooks/useData'
import { useReducedMotion } from '@/hooks/useMotion'
import { fr } from '@/i18n/fr'
import { deriveAlerts, repealedByPhrase } from '@/lib/alerts'
import type { MessageRow } from '@/lib/db'
import { docShort, formatDateTime, isOutdated } from '@/lib/format'
import { Markdown } from '@/lib/markdown'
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
import { TraceTimeline } from './TraceTimeline'

const cascade = {
  hidden: {},
  show: { transition: { staggerChildren: 0.07 } },
}
const item = {
  hidden: { opacity: 0, y: 10 },
  show: { opacity: 1, y: 0, transition: { duration: 0.28, ease: 'easeOut' as const } },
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
  const reduced = useReducedMotion()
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
        <h2 id={`q-${message.id}`} className="text-xl font-bold text-ink sm:text-2xl">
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
        <m.div variants={reduced ? undefined : cascade} initial="hidden" animate="show" className="space-y-6">
          <Result run={result} message={message} expert={expert} generatedAt={generatedAt} onAsk={onAsk} />
        </m.div>
      )}
    </article>
  )
}

function Result({ run, message, expert, generatedAt, onAsk }: { run: PipelineResult; message: MessageRow; expert: boolean; generatedAt: number; onAsk: (q: string) => void }) {
  const reduced = useReducedMotion()
  const pack = run.evidence_pack
  const r = run.result
  const repealedDocs = useMemo(() => [...new Set(pack.evidence.filter((e) => e.is_repealed).map((e) => e.document_id))], [pack.evidence])
  const documents = useDocuments(repealedDocs)
  const alerts = useMemo(() => deriveAlerts(run, { documents, expert }), [run, documents, expert])
  const byId = useMemo(() => new Map(pack.evidence.map((e) => [e.article_id, e])), [pack.evidence])
  const Item = reduced ? 'div' : m.div
  const itemProps = reduced ? {} : { variants: item }
  const outdated = isOutdated(generatedAt)

  if (r.generation_mode === 'no_evidence') {
    return (
      <>
        <Item {...itemProps}>
          <AlertStack alerts={alerts} />
        </Item>
        <Item {...itemProps}>
          <RefusalView onExample={onAsk} />
        </Item>
        <Item {...itemProps}>
          <AnswerActions run={run} generatedAt={generatedAt} messageId={message.id} />
        </Item>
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

  return (
    <>
      <Item {...itemProps}>
        <p className="mb-3 text-sm text-muted">
          {fr.answer.generatedOn(formatDateTime(generatedAt))}
          {r.model && ` · ${fr.answer.model(r.model)}`}
          {r.cached && ` (${fr.answer.cached})`}
        </p>
        {outdated && (
          <GuardrailAlert level="warning" title={fr.answer.generatedOn(formatDateTime(generatedAt))} className="mb-3">
            {fr.answer.outdated}
          </GuardrailAlert>
        )}
        <AlertStack alerts={alerts} defaultOpen={expert} />
      </Item>

      {!blockedInput && r.generation_mode !== 'blocked' && (
        <Item {...itemProps}>
          <Section title={fr.answer.sections.answer} icon={<ScrollText aria-hidden />}>
            <div className="card p-4 sm:p-5" aria-live="polite">
              {r.generation_mode === 'llm' ? (
                <div className="space-y-4">
                  <Markdown source={r.answer} className="answer-prose" />
                  {r.explanation && (
                    <div>
                      <p className="mb-1 text-sm font-bold uppercase tracking-wide text-muted">{fr.answer.explanation}</p>
                      <Markdown source={r.explanation} className="answer-prose text-ink-2" />
                    </div>
                  )}
                </div>
              ) : (
                <p className="text-[1.02rem] leading-relaxed text-ink-2">{fr.answer.extractsIntro}</p>
              )}
            </div>
          </Section>
        </Item>
      )}

      {!blockedInput && citations.length > 0 && (
        <Item {...itemProps}>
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
                    citation={c}
                    evidence={ev}
                    expert={expert}
                    repealedNotice={ev?.is_repealed ? fr.alerts.repealedCard(repealedByPhrase(ev.document_id, pack.evidence, documents)) : undefined}
                  />
                )
              })}
            </div>
          </Section>
        </Item>
      )}

      {!blockedInput && (
        <Item {...itemProps}>
          <Section
            title={fr.answer.sections.related}
            icon={<Network aria-hidden />}
            aside={<span className="text-sm text-muted">{fr.answer.relatedCount(pack.related_count)}</span>}
          >
            <RelatedProvisions evidence={pack.evidence} relations={pack.graph_relations} expert={expert} />
          </Section>
        </Item>
      )}

      <Item {...itemProps}>
        <Section title={fr.answer.sections.howBuilt} icon={<Route aria-hidden />}>
          <TraceTimeline trace={run.trace} expert={expert} />
        </Section>
      </Item>

      {r.limitations.length > 0 && (
        <Item {...itemProps}>
          <Section title={fr.answer.sections.limits} icon={<CircleAlert aria-hidden />}>
            <Limitations items={r.limitations} />
          </Section>
        </Item>
      )}

      <Item {...itemProps}>
        <AnswerActions run={run} generatedAt={generatedAt} messageId={message.id} />
      </Item>
    </>
  )
}

/** Preuves affichées avant la réponse (la génération peut être lente). */
function EvidencePreview({ evidence, expert }: { evidence: Evidence[]; expert: boolean }) {
  const reduced = useReducedMotion()
  const retrieved = evidence.filter((e) => e.origin === 'retrieved')
  return (
    <div className="space-y-3">
      <p className="text-[0.95rem] font-semibold text-primary" aria-live="polite">
        {retrieved.length ? fr.answer.evidenceFirst : fr.answer.preparing}
      </p>
      <m.ul variants={reduced ? undefined : cascade} initial="hidden" animate="show" className="space-y-2.5">
        <AnimatePresence>
          {retrieved.map((e) => (
            <m.li key={e.article_id} variants={reduced ? undefined : item} className="card p-4">
              <p className="mb-1 flex flex-wrap items-center gap-2 text-sm text-muted">
                <span className="font-semibold text-ink">{fr.answer.article(e.article_number)}</span>
                <span>· {docShort(e.document_id, e.document_title)}</span>
                {e.is_repealed && <StatusBadge kind="possibly_repealed" />}
                {expert && e.bm25_score != null && <span className="text-xs">BM25 {e.bm25_score.toLocaleString('fr-FR')}</span>}
              </p>
              <p className="legal-text line-clamp-3 text-[0.98rem]">{e.excerpt}</p>
            </m.li>
          ))}
        </AnimatePresence>
      </m.ul>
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
