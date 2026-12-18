import { motion } from 'framer-motion'
import { BookOpen, ExternalLink, FileText, Link2 } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { articleLabel, normalize, type Evidence, type EvidencePack } from '../lib/api'

/** Surligne les mots dont la forme normalisée commence par un terme trouvé par BM25 (racines). */
function highlight(text: string, stems: string[]): ReactNode {
  const roots = stems.filter((s) => !s.startsWith('article ') && s.length >= 3)
  if (!roots.length) return text
  return text.split(/([A-Za-zÀ-ÿ'’]+)/).map((part, i) => {
    const n = normalize(part)
    return roots.some((r) => n.startsWith(r)) ? <mark key={i}>{part}</mark> : part
  })
}

function statusChip(ev: Evidence) {
  if (ev.is_repealed) return <span className="chip err">Possiblement abrogé{ev.repealed_by ? ` par ${ev.repealed_by}` : ''}</span>
  if (ev.is_demo) return <span className="chip warn">Démo — non officiel</span>
  if (ev.source_verified) return <span className="chip ok">Source vérifiée</span>
  return <span className="chip warn">Statut : {ev.status || 'inconnu'} — à vérifier</span>
}

function originChip(ev: Evidence) {
  if (ev.origin === 'related') {
    return <span className="chip gold"><Link2 size={12} aria-hidden />Lié via {ev.linked_via} ({ev.link_verified ? 'vérifiée' : 'non vérifiée'})</span>
  }
  const parts = [ev.bm25_score != null ? `BM25 ${ev.bm25_score}` : null, ev.semantic_score != null ? `sim. ${ev.semantic_score}` : null].filter(Boolean)
  const label = ev.retrieval_method === 'semantic' ? 'Sémantique seule' : 'Retrouvé'
  return <span className={`chip ${ev.retrieval_method === 'semantic' ? 'warn' : 'navy'}`}>{label} · {parts.join(' · ')}</span>
}

function EvidenceCard({ ev, i, flash }: { ev: Evidence; i: number; flash: boolean }) {
  const [full, setFull] = useState(false)
  const text = full ? ev.content : ev.excerpt + (ev.excerpt_truncated ? '…' : '')
  const url = ev.source_url ?? ''
  return (
    <motion.article
      id={`ev-${ev.article_id}`} className={`card ev-card${flash ? ' flash' : ''}`}
      initial={{ opacity: 0, y: 24 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, margin: '-40px' }}
      transition={{ delay: (i % 3) * 0.08, duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
      whileHover={{ y: -3 }}
    >
      <div className="ev-head">
        <div className="ev-num">Article {ev.article_number}</div>
        <div className="ev-badges">{originChip(ev)}{statusChip(ev)}</div>
      </div>
      <div className="ev-doc">{ev.document_title}</div>
      <blockquote className="ev-quote">{highlight(text, ev.matched_terms)}</blockquote>
      {ev.excerpt_truncated && (
        <button type="button" className="link-btn" onClick={() => setFull((f) => !f)}>{full ? 'Réduire' : 'Texte intégral'}</button>
      )}
      <div className="ev-meta">
        <span><FileText aria-hidden />Page PDF {ev.pdf_page ?? '?'}</span>
        {ev.source_quality === 'ocr' && <span title="Texte issu d'une reconnaissance optique : comparer avec le PDF">Texte OCR</span>}
        <span>
          <BookOpen aria-hidden />
          {url.startsWith('http') ? <a href={url} target="_blank" rel="noreferrer">Source <ExternalLink size={11} aria-hidden /></a> : url || '—'}
        </span>
      </div>
      {ev.relations.length > 0 && (
        <div className="ev-rels">
          {ev.relations.map((r, k) => {
            const out = r.source_article_id === ev.article_id
            return (
              <span key={k} className="chip navy">
                {r.relation_type} {out ? '→' : '←'} {articleLabel(null, out ? r.target_article_id : r.source_article_id)}
              </span>
            )
          })}
        </div>
      )}
    </motion.article>
  )
}

export function EvidenceList({ pack, flashId }: { pack: EvidencePack; flashId: string | null }) {
  if (!pack.evidence.length) {
    return <div className="card graph-empty">Aucune preuve documentaire n'a été retrouvée pour cette question.</div>
  }
  return (
    <>
      <div className="evidence-grid">
        {pack.evidence.map((ev, i) => <EvidenceCard key={ev.article_id} ev={ev} i={i} flash={flashId === ev.article_id} />)}
      </div>
      <p className="note">
        Les scores BM25 et de similarité mesurent une proximité avec la question. Ni eux ni le nombre de preuves ne sont des indicateurs de validité juridique.
      </p>
    </>
  )
}
