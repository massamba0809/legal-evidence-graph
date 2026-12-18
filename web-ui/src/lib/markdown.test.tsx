import { render } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { Markdown, markdownToText } from './markdown'

describe('Markdown', () => {
  it('rend gras, citations et listes, sans emoji', () => {
    const { container } = render(<Markdown source={'⚠️ **Important**\n\n> extrait\n\n- un\n- deux'} />)
    expect(container.querySelector('strong')?.textContent).toBe('Important')
    expect(container.querySelector('blockquote')?.textContent).toBe('extrait')
    expect(container.querySelectorAll('li')).toHaveLength(2)
    expect(container.textContent).not.toMatch(/\p{Extended_Pictographic}/u)
  })

  it('n’interprète jamais de HTML', () => {
    const { container } = render(<Markdown source={'<img src=x onerror="alert(1)"> [lien](javascript:alert(1))'} />)
    expect(container.querySelector('img')).toBeNull()
    expect(container.querySelector('a')).toBeNull()
    expect(container.textContent).toContain('<img src=x')
  })

  it('produit un texte brut pour la copie', () => {
    expect(markdownToText('**Article 241** — > « texte »')).toBe('Article 241 — > « texte »')
  })
})
