import { describe, expect, it } from 'vitest'
import { fr } from './fr'

function strings(value: unknown): string[] {
  if (typeof value === 'string') return [value]
  if (typeof value === 'function') return [String((value as (...a: unknown[]) => unknown)('X', 'Y'))]
  if (Array.isArray(value)) return value.flatMap(strings)
  if (value && typeof value === 'object') return Object.values(value).flatMap(strings)
  return []
}

describe('chaînes de l’interface', () => {
  it('n’emploient jamais « garanti », « certain » ni « conforme à la loi »', () => {
    const bad = strings(fr).filter((s) => /garanti|\bcertain|conforme à la loi/i.test(s))
    expect(bad).toEqual([])
  })

  it('ne contiennent aucun emoji', () => {
    expect(strings(fr).filter((s) => /\p{Extended_Pictographic}/u.test(s))).toEqual([])
  })
})
