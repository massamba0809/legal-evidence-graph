/**
 * Lecture incrémentale d'un flux Server-Sent Events (la réponse de POST /api/ask/stream).
 * EventSource ne permet pas de POST : le flux est lu via fetch, morceau par morceau.
 */
export interface SseMessage {
  event: string
  data: string
}

export function createSseParser(onMessage: (m: SseMessage) => void) {
  let buffer = ''
  const flushBlock = (block: string) => {
    let event = 'message'
    const data: string[] = []
    for (const line of block.split('\n')) {
      if (!line || line.startsWith(':')) continue // commentaire (keep-alive)
      const colon = line.indexOf(':')
      const field = colon === -1 ? line : line.slice(0, colon)
      let value = colon === -1 ? '' : line.slice(colon + 1)
      if (value.startsWith(' ')) value = value.slice(1)
      if (field === 'event') event = value
      else if (field === 'data') data.push(value)
    }
    if (data.length) onMessage({ event, data: data.join('\n') })
  }
  return {
    push(chunk: string) {
      buffer = (buffer + chunk).replace(/\r\n?/g, '\n')
      let index = buffer.indexOf('\n\n')
      while (index !== -1) {
        flushBlock(buffer.slice(0, index))
        buffer = buffer.slice(index + 2)
        index = buffer.indexOf('\n\n')
      }
    },
    end() {
      if (buffer.trim()) flushBlock(buffer)
      buffer = ''
    },
  }
}
