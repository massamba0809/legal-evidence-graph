import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { AlertStack } from './AlertStack'
import { GuardrailAlert } from './GuardrailAlert'

describe('GuardrailAlert', () => {
  it('critique : rôle alert, titre visible, aucun bouton pour la masquer', () => {
    render(
      <GuardrailAlert level="critical" title="TEXTE POSSIBLEMENT ABROGÉ">
        Ne pas l’appliquer sans vérification.
      </GuardrailAlert>,
    )
    const alert = screen.getByRole('alert')
    expect(alert).toHaveAttribute('aria-live', 'assertive')
    expect(alert).toHaveTextContent('TEXTE POSSIBLEMENT ABROGÉ')
    expect(screen.queryByRole('button')).toBeNull()
  })

  it('points d’attention repliables avec badge de rappel, critiques toujours visibles', () => {
    render(
      <AlertStack
        defaultOpen={false}
        alerts={[
          { id: 'c', level: 'critical', title: 'AUCUNE PREUVE DANS LE CORPUS', body: 'Aucun article.' },
          { id: 'w1', level: 'warning', title: 'Texte OCR', body: 'Comparer avec le PDF.' },
          { id: 'w2', level: 'warning', title: 'Liens à vérifier', body: '2 liens.' },
          { id: 'i', level: 'info', title: 'Information', body: 'Ne remplace pas un avocat.' },
        ]}
      />,
    )
    expect(screen.getByRole('alert')).toHaveTextContent('AUCUNE PREUVE DANS LE CORPUS')
    const toggle = screen.getByRole('button', { name: /2 points d’attention/ })
    expect(screen.queryByText('Comparer avec le PDF.')).toBeNull()
    fireEvent.click(toggle)
    expect(screen.getByText('Comparer avec le PDF.')).toBeInTheDocument()
    expect(screen.getByText('Ne remplace pas un avocat.')).toBeInTheDocument()
  })
})
