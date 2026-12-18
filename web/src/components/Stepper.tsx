import { motion } from 'framer-motion'
import { BrainCircuit, CircleAlert, CircleCheck, FileSearch, Layers, LoaderCircle, Network, ShieldCheck, TriangleAlert, Database } from 'lucide-react'
import { useEffect, useState } from 'react'
import type { TraceStep } from '../lib/api'

const STEPS = [
  { title: 'Contrôle de sécurité', icon: ShieldCheck },
  { title: 'Recherche documentaire', icon: Database },
  { title: 'Classement BM25', icon: FileSearch },
  { title: 'Relations du graphe', icon: Network },
  { title: 'Dossier de preuves', icon: Layers },
  { title: 'Analyse de sécurité', icon: ShieldCheck },
  { title: 'Génération de la réponse', icon: BrainCircuit },
  { title: 'Contrôle de sortie', icon: ShieldCheck },
]
const GEN = 5 // première étape de la phase de réponse (analyse de sécurité et génération en parallèle)

function useElapsed(running: boolean) {
  const [s, setS] = useState(0)
  useEffect(() => {
    if (!running) return
    // Le Stepper est remonté à chaque question (clé parente) : le compteur repart de 0.
    const t0 = Date.now()
    const id = setInterval(() => setS(Math.floor((Date.now() - t0) / 1000)), 1000)
    return () => clearInterval(id)
  }, [running])
  return s
}

interface Props {
  trace: TraceStep[]
  running: boolean // une requête est en cours
}

/** Les étapes affichées sont celles réellement terminées (trace du backend), révélées une à une. */
export function Stepper({ trace, running }: Props) {
  const [shown, setShown] = useState(0)
  useEffect(() => {
    if (shown >= trace.length) return
    const id = setTimeout(() => setShown((n) => n + 1), 260)
    return () => clearTimeout(id)
  }, [shown, trace.length])

  const activeIndex = running ? Math.min(shown, STEPS.length - 1) : -1
  const generating = running && shown >= GEN
  const elapsed = useElapsed(generating)

  return (
    <ol className="stepper" aria-label="Étapes de traitement">
      {STEPS.map((s, i) => {
        const done = i < shown ? trace[i] : undefined
        const active = i === activeIndex && !done
        const cls = done ? done.status : active ? 'active' : ''
        const Icon = done ? (done.status === 'ok' ? CircleCheck : done.status === 'warning' ? TriangleAlert : CircleAlert) : active ? LoaderCircle : s.icon
        return (
          <motion.li
            key={s.title} className={`step ${cls}`}
            initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.06 }}
          >
            <motion.div className="step-icon" key={cls} initial={{ scale: 0.6 }} animate={{ scale: 1 }} transition={{ type: 'spring', stiffness: 400, damping: 18 }}>
              <Icon className={active ? 'spin' : undefined} aria-hidden />
            </motion.div>
            <div>
              <div className="step-title">{s.title}</div>
              <div className="step-meta">
                {done ? `${done.ms < 1000 ? `${done.ms} ms` : `${(done.ms / 1000).toFixed(1)} s`}` : active ? (i === GEN ? `${elapsed} s…` : 'en cours…') : running ? 'en attente' : 'non exécutée'}
              </div>
            </div>
            {active && i === GEN && (
              <motion.div
                className="step-progress"
                initial={{ width: '0%' }} animate={{ width: '92%' }}
                transition={{ duration: 75, ease: [0.1, 0.6, 0.3, 1] }}
                aria-hidden
              />
            )}
            {done && <motion.div className="step-progress" initial={{ width: '0%' }} animate={{ width: '100%', opacity: 0 }} transition={{ duration: 0.5 }} aria-hidden />}
            <span className="sr-only">{done ? `terminé : ${done.detail}` : active ? 'en cours' : 'en attente'}</span>
          </motion.li>
        )
      })}
    </ol>
  )
}
