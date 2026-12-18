/**
 * Rendu Markdown minimal et sûr (aucun HTML injecté) pour la réponse du moteur :
 * paragraphes, gras, italique, citations, listes, liens http(s), retours à la ligne.
 * Les emoji éventuels sont retirés (l'interface n'en affiche aucun).
 */
import { Fragment, type ReactNode } from 'react'
import { stripEmoji } from './utils'

type Block =
  | { kind: 'p'; lines: string[] }
  | { kind: 'quote'; lines: string[] }
  | { kind: 'ul'; items: string[] }
  | { kind: 'ol'; items: string[] }
  | { kind: 'h'; level: number; text: string }

export function parseBlocks(source: string): Block[] {
  const blocks: Block[] = []
  const lines = stripEmoji(source).replace(/\r\n?/g, '\n').split('\n')
  let current: Block | null = null
  const push = () => {
    if (current) blocks.push(current)
    current = null
  }
  for (const raw of lines) {
    const line = raw.trimEnd()
    if (!line.trim()) {
      push()
      continue
    }
    const heading = /^(#{1,4})\s+(.*)$/.exec(line)
    const quote = /^>\s?(.*)$/.exec(line)
    const bullet = /^\s*[-*]\s+(.*)$/.exec(line)
    const ordered = /^\s*\d+[.)]\s+(.*)$/.exec(line)
    if (heading) {
      push()
      blocks.push({ kind: 'h', level: heading[1]!.length, text: heading[2] ?? '' })
    } else if (quote) {
      if (current?.kind !== 'quote') push()
      current ??= { kind: 'quote', lines: [] }
      if (current.kind === 'quote') current.lines.push(quote[1] ?? '')
    } else if (bullet) {
      if (current?.kind !== 'ul') push()
      current ??= { kind: 'ul', items: [] }
      if (current.kind === 'ul') current.items.push(bullet[1] ?? '')
    } else if (ordered) {
      if (current?.kind !== 'ol') push()
      current ??= { kind: 'ol', items: [] }
      if (current.kind === 'ol') current.items.push(ordered[1] ?? '')
    } else {
      if (current?.kind !== 'p') push()
      current ??= { kind: 'p', lines: [] }
      if (current.kind === 'p') current.lines.push(line.trim())
    }
  }
  push()
  return blocks
}

const INLINE = /(\*\*[^*]+\*\*|__[^_]+__|\*[^*\s][^*]*\*|_[^_\s][^_]*_|`[^`]+`|\[[^\]]+\]\([^)\s]+\))/g

export function renderInline(text: string, keyPrefix = 'i'): ReactNode[] {
  const out: ReactNode[] = []
  let last = 0
  let n = 0
  for (const match of text.matchAll(INLINE)) {
    const token = match[0]
    const start = match.index ?? 0
    if (start > last) out.push(text.slice(last, start))
    const key = `${keyPrefix}-${n++}`
    if (token.startsWith('**') || token.startsWith('__')) out.push(<strong key={key}>{token.slice(2, -2)}</strong>)
    else if (token.startsWith('`')) out.push(<code key={key}>{token.slice(1, -1)}</code>)
    else if (token.startsWith('[')) {
      const m = /^\[([^\]]+)\]\(([^)\s]+)\)$/.exec(token)
      const href = m?.[2] ?? ''
      out.push(
        /^https?:\/\//.test(href) ? (
          <a key={key} href={href} target="_blank" rel="noopener noreferrer">
            {m?.[1]}
          </a>
        ) : (
          m?.[1]
        ),
      )
    } else out.push(<em key={key}>{token.slice(1, -1)}</em>)
    last = start + token.length
  }
  if (last < text.length) out.push(text.slice(last))
  return out
}

function lines(ls: string[], key: string): ReactNode {
  return ls.map((l, i) => (
    <Fragment key={`${key}-${i}`}>
      {i > 0 && <br />}
      {renderInline(l, `${key}-${i}`)}
    </Fragment>
  ))
}

export function Markdown({ source, className }: { source: string; className?: string }) {
  const blocks = parseBlocks(source)
  return (
    <div className={className}>
      {blocks.map((b, i) => {
        const key = `b${i}`
        switch (b.kind) {
          case 'h':
            return <p key={key} className="font-semibold">{renderInline(b.text, key)}</p>
          case 'quote':
            return <blockquote key={key}>{lines(b.lines, key)}</blockquote>
          case 'ul':
            return <ul key={key}>{b.items.map((it, j) => <li key={`${key}-${j}`}>{renderInline(it, `${key}-${j}`)}</li>)}</ul>
          case 'ol':
            return <ol key={key}>{b.items.map((it, j) => <li key={`${key}-${j}`}>{renderInline(it, `${key}-${j}`)}</li>)}</ol>
          default:
            return <p key={key}>{lines(b.lines, key)}</p>
        }
      })}
    </div>
  )
}

/** Texte brut sans marqueurs Markdown (pour la copie et les lecteurs d'écran). */
export function markdownToText(source: string): string {
  return stripEmoji(source)
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/__([^_]+)__/g, '$1')
    .replace(/(^|\s)[*_]([^*_]+)[*_]/g, '$1$2')
    .replace(/^>\s?/gm, '')
    .replace(/`([^`]+)`/g, '$1')
    .trim()
}
