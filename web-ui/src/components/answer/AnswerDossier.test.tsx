import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { MessageRow } from '@/lib/db'
import { useUi } from '@/store/ui'
import { covered, outOfCorpus, withRelations } from '@/test/fixtures'
import { renderWithProviders } from '@/test/render'
import type { PipelineResult } from '@/types/api'
import { AnswerDossier } from './AnswerDossier'

const message = (result: PipelineResult, profile: 'agent' | 'citizen' = 'citizen'): MessageRow => ({
  id: 'm1',
  conversationId: 'c1',
  question: result.question,
  createdAt: Date.now(),
  completedAt: Date.now(),
  status: 'done',
  profile,
  result,
})

const dossier = (result: PipelineResult, profile?: 'agent' | 'citizen') =>
  renderWithProviders(<AnswerDossier message={message(result, profile)} onRetry={vi.fn()} onAsk={vi.fn()} />)

describe('AnswerDossier', () => {
  beforeEach(() => useUi.setState({ offline: true }))

  it('hors corpus : alerte critique et suggestions, aucun texte qui ressemble à une réponse', () => {
    dossier(outOfCorpus())
    expect(screen.getByRole('alert')).toHaveTextContent('AUCUNE PREUVE DANS LE CORPUS')
    expect(screen.getByText('Pour reformuler votre question')).toBeInTheDocument()
    expect(screen.queryByText('Réponse')).toBeNull()
    expect(screen.queryByText('Base juridique')).toBeNull()
    expect(screen.queryByText(/NO EVIDENCE, NO ANSWER/)).toBeNull()
  })

  it('question couverte (Agent) : article 241, page 66, bouton « Voir dans le texte » et bandeau rouge sur le texte de 1997', async () => {
    dossier(covered(), 'agent')
    expect(screen.getByText('Base juridique')).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: /Article 241/ })).toBeInTheDocument()
    expect(screen.getAllByText('page 66').length).toBeGreaterThan(0)
    expect(screen.getAllByRole('button', { name: /Voir dans le texte/ }).length).toBeGreaterThan(0)
    expect(await screen.findAllByText(/possiblement abrogé par le Code du travail 2026 \(art\. 462\)/)).not.toHaveLength(0)
  })

  it('relations : chemin « Art. 166 → renvoie à → Art. 149 » et phrase justificative', () => {
    dossier(withRelations(), 'agent')
    expect(screen.getByText('Dispositions liées par le graphe')).toBeInTheDocument()
    const paths = screen.getAllByText('renvoie à')
    expect(paths.length).toBeGreaterThan(0)
    expect(screen.getAllByText('Art. 149').length).toBeGreaterThan(0)
    expect(screen.getAllByText('Phrase du texte qui crée ce lien').length).toBeGreaterThan(0)
  })

  /** a précède b dans le document */
  const before = (a: Node, b: Node) => Boolean(a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING)

  describe('profil Particulier', () => {
    it('la réponse vient avant les points non critiques ; au-dessus, seulement l’alerte critique et le résumé', async () => {
      dossier(covered())
      const answer = screen.getByRole('heading', { name: 'Réponse' })
      const critical = await screen.findByRole('alert')
      expect(critical).toHaveTextContent('Le Code du travail 1997 a peut-être été remplacé par le Code du travail 2026')
      const summary = screen.getByRole('button', { name: /^\d+ points? à vérifier/ })
      const block = screen.getByRole('region', { name: 'À vérifier' })
      expect(before(critical, answer)).toBe(true)
      expect(before(summary, answer)).toBe(true)
      expect(before(answer, block)).toBe(true)
      expect(before(screen.getByText('Base juridique'), block)).toBe(true)
      // Le bloc est replié : aucun point d’attention n’est rendu avant la réponse
      expect(screen.queryByText('Vérifier que les textes sont à jour')).toBeNull()
    })

    it('le résumé « N points à vérifier » ouvre le bloc unique « À vérifier »', async () => {
      dossier(covered())
      await userEvent.click(screen.getByRole('button', { name: /^2 points à vérifier/ }))
      const block = screen.getByRole('region', { name: 'À vérifier' })
      expect(within(block).getByText('Vérifier que les textes sont à jour')).toBeInTheDocument()
      expect(within(block).getByText('Textes lus sur une copie scannée')).toBeInTheDocument()
    })

    it('un seul message quand la réponse rédigée manque, et un seul rappel juridique', async () => {
      dossier(covered())
      await userEvent.click(screen.getByRole('button', { name: /^\d+ points? à vérifier/ }))
      expect(screen.getAllByText(/La réponse rédigée n’est pas disponible/)).toHaveLength(1)
      expect(screen.queryByText(/synthèse automatique est indisponible|Pas de synthèse automatique/)).toBeNull()
      expect(screen.getAllByText('Information générale, à faire confirmer par l’inspection du travail ou un avocat.')).toHaveLength(1)
      expect(screen.queryByText(/ne remplace pas/)).toBeNull()
    })

    it('ni trace technique, ni score, ni identifiant interne, ni statut brut, ni méthode de liaison', async () => {
      const { container } = dossier(withRelations())
      await userEvent.click(screen.getByRole('button', { name: /^\d+ points? à vérifier/ }))
      expect(screen.queryByText('Comment cette réponse a été construite')).toBeNull()
      expect(screen.queryByText('Limites et points à vérifier')).toBeNull()
      const text = container.textContent ?? ''
      for (const forbidden of [/CODE_TRAVAIL_/, /BM25/, /score/i, /to_verify|possibly_repealed|json_fallback/, /confiance/, /citation explicite|regex|rule_cue/, /OCR/, /Neo4j|secours/, /Lien à vérifier/, /ms\b/, /muse-glimmer|Llama|Guard/i]) {
        expect(text).not.toMatch(forbidden)
      }
    })

    it('sources accessibles : article, extrait exact, page et « Voir dans le texte »', () => {
      dossier(covered())
      expect(screen.getByRole('heading', { name: /Article 241/ })).toBeInTheDocument()
      expect(screen.getAllByText('page 66').length).toBeGreaterThan(0)
      expect(screen.getAllByText(/la durée légale du travail ne peut excéder quarante \(40\) heures par semaine/).length).toBeGreaterThan(0)
      expect(screen.getAllByRole('button', { name: /Voir dans le texte/ }).length).toBeGreaterThan(0)
    })

    it('dispositions liées en phrases simples, chaque article ouvrant sa fiche', () => {
      dossier(withRelations())
      expect(screen.getByText(/renvoie aussi aux articles/).closest('li')).toHaveTextContent(
        'L’article 166 du Code du travail 2026 renvoie aussi aux articles 149 et 150.',
      )
      expect(screen.getByRole('button', { name: /Fiche de l’article 149/ })).toBeInTheDocument()
      expect(screen.getByRole('button', { name: /Fiche de l’article 150/ })).toBeInTheDocument()
      expect(screen.queryByText('Phrase du texte qui crée ce lien')).toBeNull()
    })
  })

  describe('profil Agent', () => {
    it('conserve la trace, les identifiants, les scores et toutes les alertes', async () => {
      dossier(covered(), 'agent')
      expect(screen.getByText('Comment cette réponse a été construite')).toBeInTheDocument()
      expect(screen.getByText('Limites et points à vérifier')).toBeInTheDocument()
      expect(screen.getAllByText(/CODE_TRAVAIL_2026_ARTICLE_241/).length).toBeGreaterThan(0)
      expect(screen.getAllByText(/BM25/).length).toBeGreaterThan(0)
      expect(screen.getByText('Graphe en mode secours')).toBeInTheDocument()
      expect(screen.getByText('Texte issu d’une numérisation (OCR)')).toBeInTheDocument()
      expect(await screen.findAllByText(/possiblement abrogé par le Code du travail 2026 \(art\. 462\)/)).not.toHaveLength(0)
    })

    it('refonte : seules les alertes critiques restent au-dessus de la réponse, la vigilance passe dans « Limites et points à vérifier »', () => {
      dossier(covered(), 'agent')
      const answer = screen.getByRole('heading', { name: 'Réponse' })
      const limits = screen.getByRole('heading', { name: 'Limites et points à vérifier' })
      expect(before(answer, limits)).toBe(true)
      expect(before(limits, screen.getByText('Graphe en mode secours'))).toBe(true)
    })
  })
})

