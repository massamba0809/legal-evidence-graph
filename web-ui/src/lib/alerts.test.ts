import { describe, expect, it } from 'vitest'
import { covered, documentsInfo, outOfCorpus, withRelations } from '@/test/fixtures'
import type { PipelineResult, SecurityNotice } from '@/types/api'
import { deriveAlerts, hasCritical } from './alerts'

describe('deriveAlerts (garde-fous)', () => {
  it('hors corpus : uniquement l’alerte critique, aucune autre information', () => {
    const alerts = deriveAlerts(outOfCorpus())
    expect(alerts).toHaveLength(1)
    expect(alerts[0]).toMatchObject({ level: 'critical', title: 'AUCUNE PREUVE DANS LE CORPUS' })
    expect(alerts[0]!.details?.[0]).toContain('« tva »')
  })

  it('Agent : texte possiblement abrogé, alerte critique nommant le texte abrogeant (art. 462)', () => {
    const alerts = deriveAlerts(covered(), { documents: documentsInfo(), expert: true })
    const repealed = alerts.find((a) => a.id === 'repealed-CODE_TRAVAIL_1997')
    expect(repealed?.level).toBe('critical')
    expect(repealed?.body).toContain('possiblement abrogé par le Code du travail 2026 (art. 462)')
    expect(repealed?.body).toContain('ne pas l\'appliquer sans vérification')
  })

  it('Agent : mode extraits, OCR, statut et liens à vérifier, graphe en secours : points d’attention', () => {
    const ids = deriveAlerts(withRelations(), { expert: true }).filter((a) => a.level === 'warning').map((a) => a.id)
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

const RESTRICTED =
  'Le contrôle de sécurité approfondi est momentanément indisponible : par précaution, seuls les extraits exacts des textes sont présentés, sans réponse générée.'
const DOCUMENT_NOTICE = "Certaines instructions présentes dans un document consulté n'ont pas été exécutées."

/** Réponse en mode extraits avec les notices de sécurité réellement émises par le moteur. */
function withNotices(run: PipelineResult = covered()): PipelineResult {
  const security: SecurityNotice = { status: 'notice', title: 'Information de sécurité', message: '', incident_id: null, notices: [RESTRICTED, DOCUMENT_NOTICE] }
  run.security = security
  run.result = { ...run.result, security }
  return run
}

const blockedRun = () => {
  const run = outOfCorpus()
  const security: SecurityNotice = {
    status: 'refused',
    title: 'Règles de fonctionnement non modifiables',
    message: 'Je ne peux pas modifier mes règles de fonctionnement.',
    notices: [],
    incident_id: 'SEC-20261218-100922',
  }
  run.result = { ...run.result, generation_mode: 'blocked', blocked_stage: 'input', security }
  run.security = security
  return run
}

describe('deriveAlerts — profil Particulier', () => {
  const TECHNICAL = /OCR|BM25|Neo4j|secours|graphe|déduits automatiquement|to_verify|possibly_repealed|json_fallback|CODE_TRAVAIL_/

  it('ni graphe en secours, ni liens déduits, ni score, ni OCR technique', () => {
    for (const run of [covered(), withRelations()]) {
      const alerts = deriveAlerts(run, { documents: documentsInfo() })
      const ids = alerts.map((a) => a.id)
      expect(ids).not.toContain('graph-fallback')
      expect(ids).not.toContain('links')
      expect(ids).not.toContain('bm25')
      expect(ids).not.toContain('ocr')
      const shown = alerts.flatMap((x) => [x.title, x.body, ...(x.details ?? [])]).join('\n')
      expect(shown).not.toMatch(TECHNICAL)
    }
  })

  it('la numérisation devient un point à vérifier en langage simple', () => {
    const scanned = deriveAlerts(covered()).find((a) => a.id === 'scanned')
    expect(scanned?.level).toBe('warning')
    expect(scanned?.body).toContain('copie scannée')
  })

  it('l’abrogation reste une alerte critique, formulée simplement', () => {
    const repealed = deriveAlerts(covered(), { documents: documentsInfo() }).find((a) => a.id === 'repealed-CODE_TRAVAIL_1997')
    expect(repealed?.level).toBe('critical')
    expect(repealed?.body).toBe('Le Code du travail 1997 a peut-être été remplacé par le Code du travail 2026. Ne l’appliquez pas sans vérification.')
    expect(repealed?.details).toEqual(['Articles concernés : art. L.135, art. L.3, art. L.166, art. L.149, art. L.150'])
  })

  it('les refus restent affichés : hors corpus et demande bloquée avec sa référence d’incident', () => {
    expect(deriveAlerts(outOfCorpus())[0]).toMatchObject({ id: 'no-evidence', level: 'critical' })
    const blocked = deriveAlerts(blockedRun())
    expect(blocked).toHaveLength(1)
    expect(blocked[0]).toMatchObject({ id: 'blocked-input', level: 'critical', title: 'Règles de fonctionnement non modifiables' })
    expect(blocked[0]!.details).toEqual(["Référence de l'incident : SEC-20261218-100922"])
  })

  it('les citations écartées restent une alerte critique', () => {
    const run = covered()
    run.result.rejected_citations = [{ evidence_id: 'E1', quote: 'citation inventée', reason: 'citation absente du texte original' }]
    expect(deriveAlerts(run).find((a) => a.id === 'rejected-citations')?.level).toBe('critical')
  })

  it('un seul message pour la réponse rédigée manquante, fusionné avec la notice « contrôle approfondi indisponible »', () => {
    const alerts = deriveAlerts(withNotices())
    const missing = alerts.filter((a) => /indisponible|n’est pas disponible/.test(`${a.title} ${a.body}`))
    expect(missing).toHaveLength(1)
    expect(missing[0]).toMatchObject({ id: 'fallback', body: 'La réponse rédigée n’est pas disponible : voici les extraits exacts des textes.' })
    expect(JSON.stringify(alerts)).not.toMatch(/contr[ôo]le de sécurité|approfondi/i)
  })

  it('même sans réponse de repli, la notice « contrôle approfondi indisponible » n’est jamais montrée', () => {
    const run = withNotices()
    run.result = { ...run.result, generation_mode: 'llm' }
    expect(JSON.stringify(deriveAlerts(run))).not.toMatch(/approfondi/i)
  })

  it('les autres notices de sécurité restent présentes (document écarté, consignes ignorées)', () => {
    const notices = deriveAlerts(withNotices()).filter((a) => a.id.startsWith('security-notice-'))
    expect(notices).toHaveLength(1)
    expect(notices[0]!.body).toBe(DOCUMENT_NOTICE)
  })

  it('un seul rappel juridique, en langage simple', () => {
    const advice = deriveAlerts(covered()).filter((a) => a.level === 'info')
    expect(advice).toHaveLength(1)
    expect(advice[0]!.body).toBe('Information générale, à faire confirmer par l’inspection du travail ou un avocat.')
  })
})

describe('deriveAlerts — profil Agent', () => {
  it('conserve les informations techniques : liens déduits, graphe en secours, OCR, score de recherche', () => {
    const ids = deriveAlerts(withRelations(), { expert: true }).map((a) => a.id)
    expect(ids).toEqual(expect.arrayContaining(['fallback', 'to-verify', 'ocr', 'links', 'graph-fallback', 'bm25', 'advice']))
  })

  it('la notice « mode restreint » est rattachée au message « pas de synthèse », sans doublon', () => {
    const alerts = deriveAlerts(withNotices(), { expert: true })
    expect(alerts.find((a) => a.id === 'fallback')?.details).toEqual([RESTRICTED])
    const notices = alerts.filter((a) => a.id.startsWith('security-notice-'))
    expect(notices.map((n) => n.body)).toEqual([DOCUMENT_NOTICE])
  })

  it('aucun nom de modèle ni de détecteur de sécurité, même pour l’Agent', () => {
    const run = withNotices()
    const security: SecurityNotice = {
      status: 'notice',
      title: 'Information de sécurité',
      message: '',
      incident_id: null,
      notices: ['Llama Guard 4 indisponible : le contrôle de sécurité approfondi est momentanément indisponible.', 'Prompt Guard 2 a signalé un document écarté.'],
    }
    run.security = security
    run.result = { ...run.result, generation_mode: 'llm', model: 'muse-glimmer', security }
    const text = JSON.stringify(deriveAlerts(run, { expert: true }))
    expect(text).not.toMatch(/Llama|Prompt Guard|muse-glimmer/i)
  })
})
