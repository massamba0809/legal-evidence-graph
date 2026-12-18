import { screen } from '@testing-library/react'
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

  it('question couverte : article 241, page 66, bouton « Voir dans le texte » et bandeau rouge sur le texte de 1997', async () => {
    dossier(covered())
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
})
