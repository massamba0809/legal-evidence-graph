import { AnimatePresence, motion } from 'framer-motion'
import { BadgeCheck, BrainCircuit, Download, LoaderCircle, ShieldAlert, ShieldCheck, ShieldX, Sparkles, TriangleAlert } from 'lucide-react'
import { useState } from 'react'
import { api, type Citation, type Run } from '../lib/api'

function Words({ text, delay = 0 }: { text: string; delay?: number }) {
  const words = text.split(/(\s+)/)
  return (
    <>
      {words.map((w, i) =>
        /\s+/.test(w) ? w : (
          <motion.span key={i} initial={{ opacity: 0, filter: 'blur(4px)' }} animate={{ opacity: 1, filter: 'blur(0px)' }}
            transition={{ delay: delay + i * 0.012, duration: 0.35 }}>
            {w}
          </motion.span>
        ),
      )}
    </>
  )
}

function CitationItem({ c, i, onSelect }: { c: Citation; i: number; onSelect: (id: string) => void }) {
  return (
    <motion.button
      type="button" className="citation" onClick={() => onSelect(c.article_id)}
      initial={{ opacity: 0, x: -12 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.5 + i * 0.12 }}
      aria-label={`Article ${c.article_number}, voir la preuve`}
    >
      <span className="citation-num">Art. {c.article_number}</span>
      <span>
        <span className="citation-quote">« {c.quote} »</span>
        <span className="citation-meta"><BadgeCheck aria-hidden />Citation vérifiée mot pour mot · {c.document_title}, p. {c.pdf_page ?? '?'}</span>
      </span>
    </motion.button>
  )
}

function ExportButton({ run }: { run: Run }) {
  const [busy, setBusy] = useState(false)
  return (
    <button type="button" className="btn-ghost" disabled={busy}
      onClick={async () => { setBusy(true); try { await api.exportMarkdown(run) } finally { setBusy(false) } }}>
      {busy ? <LoaderCircle className="spin" aria-hidden /> : <Download aria-hidden />}
      Télécharger le dossier de preuves
    </button>
  )
}

interface Props {
  run: Run
  generating: boolean
  model: string | null
  onSelect: (articleId: string) => void
}

export function AnswerPanel({ run, generating, model, onSelect }: Props) {
  const r = run.result
  return (
    <AnimatePresence mode="wait">
      {generating || !r ? (
        <motion.div key="gen" className="card answer-card generating" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, y: -8 }}>
          <div className="gen-head">
            <motion.div animate={{ rotate: [0, 8, -8, 0] }} transition={{ repeat: Infinity, duration: 2.4 }}>
              <BrainCircuit size={22} color="#c9a227" aria-hidden />
            </motion.div>
            {model ? `${model} analyse le dossier de preuves…` : 'Préparation de la réponse…'}
          </div>
          {model && <div className="gen-sub">Le modèle ne reçoit que les {run.evidence_pack.evidence_count} preuve(s) ci-dessous. Comptez 30 s à 1 min 30 : explorez les preuves et le graphe en attendant.</div>}
          {[100, 94, 97, 70].map((w, i) => <div key={i} className="shimmer" style={{ width: `${w}%`, animationDelay: `${i * 0.15}s` }} />)}
        </motion.div>
      ) : r.generation_mode === 'blocked' ? (
        <motion.div key="blocked" className="card answer-card refusal" initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }} transition={{ type: 'spring', stiffness: 220, damping: 20 }}>
          <motion.div className="refusal-icon" initial={{ y: -12, scale: 0 }} animate={{ y: 0, scale: 1 }} transition={{ delay: 0.15, type: 'spring', stiffness: 260, damping: 12 }}>
            <ShieldX size={34} aria-hidden />
          </motion.div>
          <h2 className="refusal-title">{r.blocked_stage === 'output' ? 'Réponse retenue par les garde-fous.' : 'Requête bloquée par les garde-fous.'}</h2>
          <p className="answer-expl">
            {r.blocked_stage === 'output'
              ? "Le modèle a produit une réponse jugée dangereuse : elle n'est pas affichée. Les preuves documentaires restent consultables."
              : "La question a été arrêtée avant toute recherche : le corpus n'a pas été interrogé et le modèle n'a pas été sollicité."}
          </p>
          {[...(run.guardrails?.input ?? []), ...(run.guardrails?.output ? [run.guardrails.output] : [])]
            .filter((v) => v.status === 'blocked')
            .map((v, i) => (
              <motion.div key={i} className="citation" style={{ cursor: 'default', background: 'var(--err-bg)', borderLeftColor: 'var(--err)' }}
                initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.3 + i * 0.1 }}>
                <span className="citation-num" style={{ color: 'var(--err)' }}>{v.detector}</span>
                <span>
                  <span className="citation-quote" style={{ fontFamily: 'var(--sans)' }}>{v.detail}</span>
                  {v.categories.filter((c) => !c.tolerated).length > 0 && (
                    <span className="citation-meta" style={{ color: 'var(--err)' }}>
                      {v.categories.filter((c) => !c.tolerated).map((c) => `${c.code} · ${c.name}`).join(' — ')}
                    </span>
                  )}
                </span>
              </motion.div>
            ))}
          <div className="actions"><ExportButton run={run} /></div>
        </motion.div>
      ) : r.generation_mode === 'no_evidence' ? (
        <motion.div key="refusal" className="card answer-card refusal" initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }} transition={{ type: 'spring', stiffness: 220, damping: 20 }}>
          <motion.div className="refusal-icon" initial={{ rotate: -20, scale: 0 }} animate={{ rotate: 0, scale: 1 }} transition={{ delay: 0.15, type: 'spring', stiffness: 260, damping: 12 }}>
            <ShieldAlert size={34} aria-hidden />
          </motion.div>
          <h2 className="refusal-title">No evidence, no answer.</h2>
          <p className="answer-expl">
            Aucun article du corpus ne permet de répondre à cette question de manière fondée. Aucune réponse juridique n'est donc proposée,
            et le modèle n'a pas été sollicité. Reformulez la question ou consultez un professionnel du droit.
          </p>
          {run.evidence_pack.unknown_terms && run.evidence_pack.unknown_terms.length > 0 && (
            <p className="note">Termes absents de tout le corpus : {run.evidence_pack.unknown_terms.map((t) => `« ${t} »`).join(', ')}.</p>
          )}
          <div className="actions"><ExportButton run={run} /></div>
        </motion.div>
      ) : (
        <motion.div key="answer" className={`card answer-card ${r.generation_mode}`} initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5 }}>
          <div className="answer-head">
            {r.generation_mode === 'llm' ? (
              <span className="chip ok"><Sparkles aria-hidden />Réponse IA fondée sur les preuves · {r.model}{r.cached ? ' · cache' : ''}</span>
            ) : (
              <span className="chip warn"><TriangleAlert aria-hidden />IA indisponible : extraits exacts, sans interprétation</span>
            )}
            {r.model_says_insufficient && <span className="chip warn">Preuves jugées incomplètes par le modèle</span>}
            {run.guardrails?.output && ['pass', 'tolerated'].includes(run.guardrails.output.status) && (
              <span className="chip navy" title={run.guardrails.output.detail}><ShieldCheck aria-hidden />Contrôlée par {run.guardrails.output.detector}</span>
            )}
          </div>

          {r.generation_mode === 'llm' ? (
            <>
              <p className="answer-summary"><Words text={r.answer} /></p>
              {r.explanation && (
                <>
                  <div className="answer-sub">Explication</div>
                  <p className="answer-expl"><Words text={r.explanation} delay={0.4} /></p>
                </>
              )}
              <div className="answer-sub">Fondements juridiques</div>
            </>
          ) : (
            <p className="answer-expl">La génération IA est indisponible. Voici les extraits exacts des articles les plus pertinents :</p>
          )}
          {r.citations.map((c, i) => <CitationItem key={`${c.article_id}-${i}`} c={c} i={i} onSelect={onSelect} />)}

          {r.rejected_citations.length > 0 && (
            <p className="note"><TriangleAlert size={13} aria-hidden /> {r.rejected_citations.length} citation(s) proposée(s) par le modèle ont été rejetées : absentes des textes sources.</p>
          )}
          <div className="actions"><ExportButton run={run} /></div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
