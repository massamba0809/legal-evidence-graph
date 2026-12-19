import { ArrowUp, Square } from 'lucide-react'
import { lazy, Suspense, useCallback, useEffect, useId, useRef, useState, type FormEvent, type KeyboardEvent } from 'react'
import { MicButton } from '@/components/mic/MicButton'
import { Button } from '@/components/ui/button'
import { useDictation } from '@/hooks/useDictation'
import { useIsDesktop } from '@/hooks/useMotion'
import { fr } from '@/i18n/fr'
import { cn } from '@/lib/utils'
import { useSession } from '@/store/session'
import { useUi } from '@/store/ui'

const AvatarMedallion = lazy(() => import('@/components/avatar/Avatar').then((m) => ({ default: m.AvatarMedallion })))

/**
 * Zone de question : micro centré au-dessus de la saisie.
 *  - « dock » : fixée en bas d'une conversation ;
 *  - « hero » : au centre de l'accueil, plus grande, dans le flux de la page.
 */
export function ActionBar({
  onSubmit,
  onCancel,
  running,
  variant = 'dock',
}: {
  onSubmit: (q: string) => void
  onCancel: () => void
  running: boolean
  variant?: 'dock' | 'hero'
}) {
  const hero = variant === 'hero'
  const [text, setText] = useState('')
  const [notice, setNotice] = useState<string | null>(null)
  const ref = useRef<HTMLTextAreaElement>(null)
  const hintId = useId()
  const autoSend = useUi((s) => s.autoSend)
  const avatarVisible = useUi((s) => s.avatarVisible)
  const desktop = useIsDesktop()
  const setAvatar = useSession((s) => s.setAvatar)

  const submit = useCallback(
    (value = text) => {
      const q = value.replace(/\s+/g, ' ').trim()
      if (q.length < 3) {
        setNotice(fr.ask.tooShort)
        ref.current?.focus()
        return
      }
      if (running) {
        setNotice(fr.ask.busy)
        return
      }
      setNotice(null)
      setText('')
      onSubmit(q)
    },
    [text, running, onSubmit],
  )

  const dictation = useDictation(
    (t) => setText(t),
    (t) => {
      setAvatar('idle')
      if (autoSend) submit(t)
      else {
        setNotice(fr.ask.reviewDictation)
        requestAnimationFrame(() => ref.current?.focus())
      }
    },
  )

  useEffect(() => {
    if (dictation.status === 'listening') setAvatar('listening')
  }, [dictation.status, setAvatar])

  // Ctrl + Espace : démarrer / arrêter la dictée, où que soit le focus
  useEffect(() => {
    const onKey = (e: globalThis.KeyboardEvent) => {
      if (e.ctrlKey && e.code === 'Space') {
        e.preventDefault()
        dictation.toggle()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [dictation])

  // Hauteur automatique de la zone de saisie
  useEffect(() => {
    const el = ref.current
    if (!el) return
    el.style.height = 'auto'
    el.style.height = `${Math.min(el.scrollHeight, 180)}px`
  }, [text])

  const onKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault()
      submit()
    }
  }

  const message = dictation.status === 'listening' || dictation.status === 'error' || dictation.status === 'unsupported' ? dictation.message : notice

  return (
    <div
      data-action-bar
      className={cn(
        'no-print',
        hero
          ? 'w-full'
          : 'sticky bottom-0 z-20 border-t border-border bg-bg/95 px-2.5 pb-[max(0.5rem,env(safe-area-inset-bottom))] pt-1.5 backdrop-blur supports-[backdrop-filter]:bg-bg/85 sm:px-6 sm:pt-2',
      )}
    >
      <div className={cn('mx-auto w-full', hero ? 'max-w-2xl' : 'max-w-3xl')}>
        {!hero && !desktop && avatarVisible && (
          <Suspense fallback={null}>
            <AvatarMedallion />
          </Suspense>
        )}
        <div className={cn('mb-1.5 flex justify-center sm:mb-2', desktop && !hero && '-mt-10', hero && 'mb-3 sm:mb-3')}>
          <MicButton listening={dictation.status === 'listening'} supported={dictation.supported} level={dictation.level} onToggle={dictation.toggle} disabled={running} />
        </div>
        <form
          onSubmit={(e: FormEvent) => {
            e.preventDefault()
            submit()
          }}
          className={cn(
            'flex items-end gap-2 rounded-2xl border border-border-strong bg-surface p-1.5 shadow-md transition-[border-color,box-shadow] duration-200 focus-within:border-primary focus-within:shadow-lg',
            hero && 'p-2 sm:p-2.5',
          )}
        >
          <label htmlFor="question" className="sr-only">
            {fr.ask.label}
          </label>
          <textarea
            id="question"
            ref={ref}
            rows={1}
            value={text}
            maxLength={1000}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={onKeyDown}
            placeholder={fr.ask.placeholder}
            aria-describedby={hintId}
            className={cn(
              'max-h-44 min-h-11 flex-1 resize-none bg-transparent px-3 py-2.5 text-[1rem] leading-snug text-ink outline-none placeholder:text-muted focus-visible:outline-none',
              hero && 'text-[1.08rem]',
            )}
          />
          {running ? (
            <Button type="button" variant="outline" size="icon" onClick={onCancel} aria-label={fr.ask.cancel}>
              <Square className="fill-current" aria-hidden />
            </Button>
          ) : (
            <Button type="submit" size={hero ? 'icon' : 'icon'} className={cn(hero && 'size-12')} aria-label={fr.ask.send} disabled={text.trim().length < 3}>
              <ArrowUp aria-hidden strokeWidth={2.5} />
            </Button>
          )}
        </form>
        <p aria-live="polite" className={cn('mt-1.5 min-h-5 text-center', message ? 'text-sm font-semibold text-primary' : 'text-xs text-muted')}>
          {message ?? <span id={hintId} className="hidden sm:inline">{fr.ask.hint}</span>}
        </p>
      </div>
    </div>
  )
}
