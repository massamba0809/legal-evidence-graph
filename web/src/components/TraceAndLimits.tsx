import { motion } from 'framer-motion'
import { Info } from 'lucide-react'
import type { AnswerResult, Run } from '../lib/api'

const COLOR = { ok: '#2e8b57', warning: '#c9a227', error: '#b23a48' }

export function Trace({ run }: { run: Run }) {
  return (
    <div className="card">
      {run.trace.map((s, i) => (
        <motion.div key={`${s.step}-${i}`} className="trace-item" initial={{ opacity: 0, x: -8 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: i * 0.08 }}>
          <div className="trace-dot" style={{ background: COLOR[s.status] }}>{i + 1}</div>
          <div>
            <div className="trace-title">{s.step}</div>
            <div className="trace-detail">{s.detail}</div>
          </div>
          <div className="trace-ms">{s.ms < 1000 ? `${s.ms} ms` : `${(s.ms / 1000).toFixed(1)} s`}</div>
        </motion.div>
      ))}
    </div>
  )
}

export function Limits({ result, warnings }: { result: AnswerResult | null; warnings: string[] }) {
  const items = [...new Set(result ? result.limitations : warnings)]
  return (
    <div className="card">
      {!result && <p className="note" style={{ marginTop: 0 }}>Limites provisoires — la liste complète s'affiche avec la réponse.</p>}
      <ul className="limits">
        {items.map((l, i) => (
          <motion.li key={l} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: i * 0.06 }}>
            <Info aria-hidden />{l}
          </motion.li>
        ))}
      </ul>
    </div>
  )
}
