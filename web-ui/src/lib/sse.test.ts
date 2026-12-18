import { describe, expect, it } from 'vitest'
import { createSseParser, type SseMessage } from './sse'

describe('createSseParser', () => {
  it('reconstitue les événements découpés en morceaux, ignore les signes de vie', () => {
    const got: SseMessage[] = []
    const p = createSseParser((m) => got.push(m))
    p.push('event: step_start\ndata: {"step":"se')
    p.push('arch"}\n\n: keep-alive\n\n')
    p.push('event: result\r\ndata: {"ok":true}\r\n\r\n')
    p.end()
    expect(got).toEqual([
      { event: 'step_start', data: '{"step":"search"}' },
      { event: 'result', data: '{"ok":true}' },
    ])
  })

  it('assemble les lignes data multiples', () => {
    const got: SseMessage[] = []
    const p = createSseParser((m) => got.push(m))
    p.push('data: ligne 1\ndata: ligne 2\n\n')
    expect(got).toEqual([{ event: 'message', data: 'ligne 1\nligne 2' }])
  })
})
