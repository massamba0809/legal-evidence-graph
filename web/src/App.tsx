import { AnimatePresence, LayoutGroup, motion } from 'framer-motion'
import { TriangleAlert } from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'
import { AnswerPanel } from './components/AnswerPanel'
import { EvidenceGraph } from './components/EvidenceGraph'
import { EvidenceList } from './components/EvidenceList'
import { Hero } from './components/Hero'
import { Stepper } from './components/Stepper'
import { Limits, Trace } from './components/TraceAndLimits'
import { api, type Run, type Status } from './lib/api'

type Phase = 'idle' | 'retrieving' | 'generating' | 'done' | 'error'

const reveal = {
  initial: { opacity: 0, y: 24 },
  animate: { opacity: 1, y: 0 },
  transition: { duration: 0.55, ease: [0.22, 1, 0.36, 1] as const },
}

export default function App() {
  const [status, setStatus] = useState<Status | null>(null)
  const [statusError, setStatusError] = useState<string | null>(null)
  const [phase, setPhase] = useState<Phase>('idle')
  const [run, setRun] = useState<Run | null>(null)
  const [question, setQuestion] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [flashId, setFlashId] = useState<string | null>(null)
  const [askId, setAskId] = useState(0)
  const abortRef = useRef<AbortController | null>(null)

  useEffect(() => {
    api.status().then(setStatus).catch((e: Error) => setStatusError(e.message))
  }, [])

  const ask = useCallback(async (q: string) => {
    abortRef.current?.abort()
    const ctrl = new AbortController()
    abortRef.current = ctrl
    setAskId((n) => n + 1)
    setQuestion(q)
    setError(null)
    setRun(null)
    setPhase('retrieving')
    window.scrollTo({ top: 0, behavior: 'smooth' })
    try {
      const retrieved = await api.retrieve(q, ctrl.signal)
      setRun(retrieved)
      if (retrieved.result) { // bloquée par les garde-fous d'entrée : rien d'autre à exécuter
        setPhase('done')
        return
      }
      setPhase('generating')
      const full = await api.answer(q, ctrl.signal)
      setRun(full)
      setPhase('done')
    } catch (e) {
      if (ctrl.signal.aborted) return
      setError(e instanceof Error ? e.message : String(e))
      setPhase('error')
    }
  }, [])

  const select = useCallback((id: string) => {
    document.getElementById(`ev-${id}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' })
    setFlashId(null)
    requestAnimationFrame(() => setFlashId(id))
    setTimeout(() => setFlashId((f) => (f === id ? null : f)), 1700)
  }, [])

  const busy = phase === 'retrieving' || phase === 'generating'
  const pack = run?.evidence_pack

  return (
    <LayoutGroup>
      <Hero compact={phase !== 'idle'} status={status} busy={busy} onAsk={ask} />

      <main>
        {statusError && (
          <div className="error-box" role="alert">
            API injoignable ({statusError}). Lancez le backend : <code>uvicorn api.server:app --port 8000</code>
          </div>
        )}

        <AnimatePresence mode="wait">
          {phase !== 'idle' && (
            <motion.div key={askId} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, transition: { duration: 0.15 } }}>
              {status?.corpus_source === 'demo' && (
                <motion.div className="demo-banner" {...reveal} role="note">
                  <TriangleAlert size={18} aria-hidden />
                  <span>
                    <b>Données de démonstration.</b> Les articles affichés sont des textes fictifs rédigés pour tester l'application ;
                    ils ne reproduisent pas le Code du travail du Sénégal. Le corpus réel est utilisé dès que <code>data/processed/</code> est rempli.
                  </span>
                </motion.div>
              )}

              <motion.h2 className="question-echo" {...reveal}>« {question} »</motion.h2>

              <Stepper trace={run?.trace ?? []} running={busy} />

              {error && <div className="error-box" role="alert">Erreur : {error}. Vérifiez que l'API tourne, puis relancez la question.</div>}

              {run && pack && run.result?.generation_mode === 'blocked' && run.result.blocked_stage !== 'output' && (
                <motion.section {...reveal} aria-labelledby="sec-answer" style={{ maxWidth: 760 }}>
                  <h3 id="sec-answer" className="section-label">Réponse</h3>
                  <AnswerPanel run={run} generating={false} model={null} onSelect={select} />
                </motion.section>
              )}

              {run && pack && !(run.result?.generation_mode === 'blocked' && run.result.blocked_stage !== 'output') && (
                <>
                  <div className="grid-main">
                    <motion.section {...reveal} aria-labelledby="sec-answer">
                      <h3 id="sec-answer" className="section-label">A · Réponse</h3>
                      <AnswerPanel run={run} generating={phase === 'generating'} model={status?.llm_configured && pack.sufficient_evidence ? status.llm_model : null} onSelect={select} />
                    </motion.section>
                    <motion.section {...reveal} transition={{ ...reveal.transition, delay: 0.15 }} aria-labelledby="sec-graph" style={{ marginTop: 0 }}>
                      <h3 id="sec-graph" className="section-label">C · Knowledge graph <span className="count">({pack.graph_relations.length} relation{pack.graph_relations.length > 1 ? 's' : ''})</span></h3>
                      <EvidenceGraph run={run} onSelect={select} />
                    </motion.section>
                  </div>

                  <motion.section {...reveal} transition={{ ...reveal.transition, delay: 0.25 }} aria-labelledby="sec-ev">
                    <h3 id="sec-ev" className="section-label">
                      B · Preuves juridiques <span className="count">({pack.retrieved_count} retrouvée{pack.retrieved_count > 1 ? 's' : ''}, {pack.related_count} liée{pack.related_count > 1 ? 's' : ''})</span>
                    </h3>
                    <EvidenceList pack={pack} flashId={flashId} />
                  </motion.section>

                  <div className="grid-bottom">
                    <motion.section {...reveal} aria-labelledby="sec-trace" style={{ marginTop: 0 }}>
                      <h3 id="sec-trace" className="section-label">D · Trace d'exécution</h3>
                      <Trace run={run} />
                    </motion.section>
                    <motion.section {...reveal} aria-labelledby="sec-lim" style={{ marginTop: 0 }}>
                      <h3 id="sec-lim" className="section-label">E · Limites et points à vérifier</h3>
                      <Limits result={run.result} warnings={pack.warnings} />
                    </motion.section>
                  </div>
                </>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </main>

      <footer>Legal Evidence Graph · Information juridique, pas un conseil juridique · Vérifiez toujours les sources officielles.</footer>
    </LayoutGroup>
  )
}
