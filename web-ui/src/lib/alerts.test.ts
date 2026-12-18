import { describe, expect, it } from 'vitest'
import { covered, documentsInfo, outOfCorpus, withRelations } from '@/test/fixtures'
import { deriveAlerts, hasCritical } from './alerts'

describe('deriveAlerts (garde-fous)', () => {
  it('hors corpus : uniquement l’alerte critique, aucune autre information', () => {
    const alerts = deriveAlerts(outOfCorpus())
    expect(alerts).toHaveLength(1)
    expect(alerts[0]).toMatchObject({ level: 'critical', title: 'AUCUNE PREUVE DANS LE CORPUS' })
    expect(alerts[0]!.details?.[0]).toContain('« tva »')
  })

  it('texte possiblement abrogé : alerte critique nommant le texte abrogeant (art. 462)', () => {
    const alerts = deriveAlerts(covered(), { documents: documentsInfo() })
    const repealed = alerts.find((a) => a.id === 'repealed-CODE_TRAVAIL_1997')
    expect(repealed?.level).toBe('critical')
    expect(repealed?.body).toContain('possiblement abrogé par le Code du travail 2026 (art. 462)')
    expect(repealed?.body).toContain('ne pas l\'appliquer sans vérification')
  })

  it('mode extraits, OCR, statut et liens à vérifier, graphe en secours : points d’attention', () => {
    const ids = deriveAlerts(withRelations()).filter((a) => a.level === 'warning').map((a) => a.id)
    expect(ids).toEqual(expect.arrayContaining(['fallback', 'to-verify', 'ocr', 'links', 'graph-fallback']))
  })

  it('critiques d’abord, puis attention, puis information', () => {
    const order = deriveAlerts(covered(), { documents: documentsInfo(), expert: true }).map((a) => a.level)
    const rank = { critical: 0, warning: 1, info: 2 }
    expect(order.map((l) => rank[l])).toEqual([...order.map((l) => rank[l])].sort())
    expect(order.at(-1)).toBe('info')
  })

  it('citations écartées et question bloquée : alertes critiques', () => {
    const run = withRelations()
    run.result.rejected_citations = [{ evidence_id: 'E1', quote: 'citation inventée', reason: 'citation absente du texte original' }]
    expect(deriveAlerts(run).some((a) => a.id === 'rejected-citations' && a.level === 'critical')).toBe(true)

    const blocked = outOfCorpus()
    blocked.result = { ...blocked.result, generation_mode: 'blocked', blocked_stage: 'input' }
    blocked.guardrails = {
      input: [{ detector: 'Prompt Guard 2', stage: 'input', status: 'blocked', label: 'malicious', score: 0.99, categories: [], detail: 'probabilité d’injection 0.99', ms: 3 }],
      output: null,
    }
    const alerts = deriveAlerts(blocked)
    expect(alerts).toHaveLength(1)
    expect(alerts[0]!.title).toBe('QUESTION BLOQUÉE PAR LES CONTRÔLES DE SÉCURITÉ')
    expect(hasCritical(alerts)).toBe(true)
  })
})
