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
    const security = {
      status: 'refused' as const,
      title: 'Instructions internes non accessibles',
      message: 'Votre demande cherche à accéder à des instructions internes qui ne sont pas accessibles.',
      notices: [],
      incident_id: 'SEC-20261218-ABC123',
    }
    blocked.result = { ...blocked.result, generation_mode: 'blocked', blocked_stage: 'context', security }
    blocked.security = security
    const alerts = deriveAlerts(blocked)
    expect(alerts).toHaveLength(1)
    expect(alerts[0]!.title).toBe('Instructions internes non accessibles')
    expect(alerts[0]!.details).toEqual(["Référence de l'incident : SEC-20261218-ABC123"])
    expect(JSON.stringify(alerts)).not.toMatch(/Prompt Guard|Llama Guard|score|probabilit/i)
    expect(hasCritical(alerts)).toBe(true)
  })

  it('information de sécurité (document écarté) : avertissement, sans accuser l’utilisateur', () => {
    const run = withRelations()
    run.security = {
      status: 'notice', title: 'Information de sécurité', message: '', incident_id: null,
      notices: ["Certaines instructions présentes dans un document consulté n'ont pas été exécutées."],
    }
    const alert = deriveAlerts(run).find((x) => x.id === 'security-notice-0')
    expect(alert?.level).toBe('warning')
    expect(alert?.body).toContain('document consulté')
  })
})
