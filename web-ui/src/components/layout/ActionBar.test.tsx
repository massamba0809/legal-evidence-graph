import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { useUi } from '@/store/ui'
import { ActionBar } from './ActionBar'

describe('ActionBar', () => {
  it('micro indisponible (navigateur sans Web Speech API) : bouton désactivé et explication claire', () => {
    useUi.setState({ avatarVisible: false })
    render(<ActionBar onSubmit={vi.fn()} onCancel={vi.fn()} running={false} />)
    const mic = screen.getByRole('button', { name: /Dicter la question/ })
    expect(mic).toHaveAttribute('aria-disabled', 'true')
    expect(mic).toHaveAttribute('aria-pressed', 'false')
    expect(screen.getByText(/La saisie vocale n'est pas disponible dans ce navigateur/)).toBeInTheDocument()
  })

  it('envoie la question avec Entrée et refuse une question trop courte', () => {
    useUi.setState({ avatarVisible: false })
    const onSubmit = vi.fn()
    render(<ActionBar onSubmit={onSubmit} onCancel={vi.fn()} running={false} />)
    const input = screen.getByLabelText('Votre question')
    fireEvent.change(input, { target: { value: 'Quelle est la durée légale du travail ?' } })
    fireEvent.keyDown(input, { key: 'Enter' })
    expect(onSubmit).toHaveBeenCalledWith('Quelle est la durée légale du travail ?')
    fireEvent.change(input, { target: { value: 'a' } })
    fireEvent.keyDown(input, { key: 'Enter' })
    expect(onSubmit).toHaveBeenCalledTimes(1)
  })
})
