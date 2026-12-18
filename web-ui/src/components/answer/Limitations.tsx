import { CircleAlert } from 'lucide-react'
import { stripEmoji } from '@/lib/utils'
import { markdownToText } from '@/lib/markdown'

export function Limitations({ items }: { items: string[] }) {
  const unique = [...new Set(items.map((l) => markdownToText(stripEmoji(l))))].filter(Boolean)
  return (
    <ul className="space-y-2">
      {unique.map((l) => (
        <li key={l} className="flex gap-2.5 text-[0.95rem] leading-relaxed text-ink-2">
          <CircleAlert className="mt-0.5 size-[1.05rem] shrink-0 text-muted" aria-hidden />
          <span>{l}</span>
        </li>
      ))}
    </ul>
  )
}
