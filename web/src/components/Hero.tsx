import { motion, AnimatePresence } from 'framer-motion'
import { ArrowRight, Cpu, Database, LoaderCircle, Search, ShieldCheck, TriangleAlert } from 'lucide-react'
import { useMemo, useState, type KeyboardEvent } from 'react'
import type { Status } from '../lib/api'

/** Constellation décorative (abstraite, sans étiquette : ce n'est pas une donnée). */
function HeroBackground({ dense }: { dense: boolean }) {
  const { nodes, edges } = useMemo(() => {
    let seed = 7
    const rnd = () => ((seed = (seed * 9301 + 49297) % 233280) / 233280)
    const nodes = Array.from({ length: dense ? 26 : 12 }, () => ({ x: 40 + rnd() * 1120, y: 20 + rnd() * 560, r: 1.5 + rnd() * 3 }))
    const edges: [number, number][] = []
    nodes.forEach((a, i) =>
      nodes.forEach((b, j) => {
        if (j > i && Math.hypot(a.x - b.x, a.y - b.y) < 230) edges.push([i, j])
      }),
    )
    return { nodes, edges }
  }, [dense])

  return (
    <svg className="hero-bg" viewBox="0 0 1200 600" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      {edges.map(([i, j], k) => (
        <motion.line
          key={`e${k}`}
          x1={nodes[i].x} y1={nodes[i].y} x2={nodes[j].x} y2={nodes[j].y}
          stroke="#c9a227" strokeWidth={0.8}
          initial={{ pathLength: 0, opacity: 0 }}
          animate={{ pathLength: 1, opacity: 0.22 }}
          transition={{ duration: 1.6, delay: 0.3 + k * 0.03, ease: 'easeOut' }}
        />
      ))}
      {nodes.map((n, i) => (
        <motion.circle
          key={`n${i}`} cx={n.x} cy={n.y} r={n.r} fill={i % 4 === 0 ? '#c9a227' : '#9fb4dd'}
          initial={{ opacity: 0, scale: 0 }}
          animate={{ opacity: [0.35, 0.8, 0.35], scale: 1 }}
          transition={{ opacity: { duration: 4 + (i % 5), repeat: Infinity, ease: 'easeInOut' }, scale: { duration: 0.6, delay: i * 0.04 } }}
        />
      ))}
    </svg>
  )
}

function BrandMark() {
  return (
    <svg className="brand-mark" viewBox="0 0 64 64" aria-hidden="true">
      <rect width="64" height="64" rx="14" fill="rgba(255,255,255,0.08)" stroke="rgba(201,162,39,0.5)" />
      <g stroke="#c9a227" strokeWidth="2.5">
        <line x1="20" y1="22" x2="44" y2="22" /><line x1="20" y1="22" x2="32" y2="44" /><line x1="44" y1="22" x2="32" y2="44" />
      </g>
      <circle cx="20" cy="22" r="5.5" fill="#fff" /><circle cx="44" cy="22" r="5.5" fill="#fff" /><circle cx="32" cy="44" r="6.5" fill="#c9a227" />
    </svg>
  )
}

export function StatusChips({ status }: { status: Status | null }) {
  if (!status) return null
  const corpus = { processed: ['ok', 'Corpus réel'], demo: ['warn', 'Corpus de démonstration'], empty: ['warn', 'Corpus vide'] }[status.corpus_source]
  return (
    <div className="status-row">
      <span className={`chip glass ${corpus[0]}`}><Database aria-hidden />{corpus[1]} · {status.article_count} articles</span>
      <span className="chip glass"><Search aria-hidden />Recherche {status.search_mode}</span>
      <span className={`chip glass ${status.llm_configured ? 'ok' : 'warn'}`}>
        <Cpu aria-hidden />{status.llm_configured ? `IA : ${status.llm_model}` : 'IA non configurée — extraits seuls'}
      </span>
      {status.guards && (
        <span className={`chip glass ${status.guards.llama_guard && status.guards.prompt_guard ? 'ok' : 'warn'}`}>
          <ShieldCheck aria-hidden />
          {[status.guards.prompt_guard && 'Prompt Guard 2', status.guards.llama_guard && 'Llama Guard 4'].filter(Boolean).join(' + ') || 'Garde-fous non configurés'}
        </span>
      )}
    </div>
  )
}

interface HeroProps {
  compact: boolean
  status: Status | null
  busy: boolean
  onAsk: (q: string) => void
  initial?: string
}

export function Hero({ compact, status, busy, onAsk, initial = '' }: HeroProps) {
  const [q, setQ] = useState(initial)
  const submit = (text = q) => {
    const t = text.trim()
    if (t.length >= 3 && !busy) {
      setQ(t)
      onAsk(t)
    }
  }
  const onKey = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      submit()
    }
  }

  const search = (
    <motion.form
      layoutId="search"
      className="search"
      onSubmit={(e) => { e.preventDefault(); submit() }}
      transition={{ type: 'spring', stiffness: 260, damping: 30 }}
    >
      <label htmlFor="question" className="sr-only">Votre question juridique</label>
      <textarea
        id="question" rows={1} value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={onKey}
        placeholder="Posez une question sur le droit du travail…" maxLength={1000}
      />
      <button className="btn-primary" type="submit" disabled={busy || q.trim().length < 3}>
        {busy ? <LoaderCircle className="spin" aria-hidden /> : <ArrowRight aria-hidden />}
        {compact ? 'Analyser' : 'Analyser la question'}
      </button>
    </motion.form>
  )

  return (
    <motion.header layout className={`hero ${compact ? 'compact' : 'full'}`} transition={{ type: 'spring', stiffness: 200, damping: 30 }}>
      <HeroBackground dense={!compact} />
      <div className="hero-inner">
        {compact ? (
          <div className="topbar">
            <motion.div layoutId="brand" className="brand">
              <BrandMark />
              <span className="brand-name">LEGAL <span>EVIDENCE</span> GRAPH</span>
            </motion.div>
            {search}
          </div>
        ) : (
          <>
            <motion.div layoutId="brand" className="brand" style={{ marginBottom: 36 }}>
              <BrandMark />
              <span className="brand-name">LEGAL <span>EVIDENCE</span> GRAPH</span>
            </motion.div>
            <motion.h1 initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}>
              Explorez les preuves.<br />
              Comprenez les <span className="gold">relations</span>.
            </motion.h1>
            <motion.p className="tagline" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.35, duration: 0.6 }}>
              Vérifiez les fondements juridiques.
            </motion.p>
            <motion.p className="lede" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.5, duration: 0.6 }}>
              Assistant d'information juridique en droit du travail sénégalais. Chaque réponse est construite à partir
              d'articles retrouvés dans le corpus et de leurs relations dans le graphe juridique, avec ses <b>sources exactes</b>.
            </motion.p>
            <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.65, duration: 0.6 }}>
              {search}
            </motion.div>
            <AnimatePresence>
              {status && status.examples.length > 0 && (
                <motion.div className="examples" initial="hidden" animate="show" variants={{ show: { transition: { staggerChildren: 0.08, delayChildren: 0.9 } } }}>
                  <motion.span className="examples-label" variants={{ hidden: { opacity: 0 }, show: { opacity: 1 } }}>
                    Exemples couverts par le corpus actuel
                  </motion.span>
                  {status.examples.map((ex) => (
                    <motion.button
                      key={ex} type="button" className="example" onClick={() => { setQ(ex); submit(ex) }}
                      variants={{ hidden: { opacity: 0, y: 10 }, show: { opacity: 1, y: 0 } }}
                      whileHover={{ y: -2 }} whileTap={{ scale: 0.97 }}
                    >
                      {ex}
                    </motion.button>
                  ))}
                </motion.div>
              )}
            </AnimatePresence>
            {status && status.examples.length === 0 && status.article_count > 0 && (
              <p className="lede"><TriangleAlert size={14} aria-hidden /> Aucun exemple prédéfini n'est couvert par le corpus actuel.</p>
            )}
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 1.2 }}>
              <StatusChips status={status} />
              <div className="principle">No evidence, no answer</div>
            </motion.div>
          </>
        )}
      </div>
    </motion.header>
  )
}
