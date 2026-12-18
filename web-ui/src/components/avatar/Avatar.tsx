import { AnimatePresence, m } from 'framer-motion'
import { EyeOff } from 'lucide-react'
import { useReducedMotion } from '@/hooks/useMotion'
import { fr } from '@/i18n/fr'
import { cn } from '@/lib/utils'
import { useSession, type AvatarState } from '@/store/session'
import { useUi } from '@/store/ui'
import { Character, type CharacterId } from './rig'

/** Guide animé dans un état donné ; en mouvement réduit : poses fixes avec fondu. */
export function AvatarFigure({ state, character, className, title }: { state: AvatarState; character: CharacterId; className?: string; title?: string }) {
  const reduced = useReducedMotion()
  return (
    <div data-avatar className={cn('relative', className)}>
      {reduced ? (
        <AnimatePresence mode="wait" initial={false}>
          <m.div key={state} className="h-full w-full" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.2 }}>
            <Character character={character} state={state} reduced title={title} />
          </m.div>
        </AnimatePresence>
      ) : (
        <Character character={character} state={state} reduced={false} title={title} />
      )}
    </div>
  )
}

function useAvatar() {
  const state = useSession((s) => s.avatar)
  const caption = useSession((s) => s.caption)
  const character = useUi((s) => s.character)
  return { state, character, caption: caption ?? fr.avatar.captions[state] }
}

/** Grand format, panneau droit (écran large). */
export function AvatarPanel() {
  const { state, character, caption } = useAvatar()
  return (
    <figure className="flex flex-col items-center">
      <AvatarFigure state={state} character={character} className="h-56 w-44" title={fr.avatar.alt} />
      <figcaption aria-live="polite" className="mt-2 min-h-10 max-w-64 text-center text-[0.95rem] font-semibold leading-snug text-ink-2">
        {caption}
      </figcaption>
    </figure>
  )
}

/** Médaillon compact au-dessus de la barre d'action (mobile et tablette). */
export function AvatarMedallion() {
  const { state, character, caption } = useAvatar()
  const update = useUi((s) => s.update)
  return (
    <div className="mb-1.5 flex items-center gap-2.5 rounded-xl border border-border bg-surface px-1.5 py-1 shadow-sm">
      <div className="relative size-11 shrink-0 overflow-hidden rounded-full border-2 border-primary-soft-2 bg-primary-soft">
        <AvatarFigure state={state} character={character} className="absolute left-1/2 top-[-6%] h-[230%] w-[230%] -translate-x-1/2" title={fr.avatar.alt} />
      </div>
      <p aria-live="polite" className="line-clamp-2 min-w-0 flex-1 text-[0.85rem] font-semibold leading-snug text-ink-2">
        {caption}
      </p>
      <button type="button" onClick={() => update({ avatarVisible: false })} className="inline-flex size-11 shrink-0 items-center justify-center rounded-lg text-muted hover:bg-bg-subtle hover:text-ink" aria-label={fr.avatar.hide}>
        <EyeOff className="size-5" aria-hidden />
      </button>
    </div>
  )
}
