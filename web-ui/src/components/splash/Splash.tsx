import { AnimatePresence, m } from 'framer-motion'
import { lazy, Suspense, useCallback, useEffect, useState } from 'react'
import { fr } from '@/i18n/fr'
import { useReducedMotion } from '@/hooks/useMotion'
import { useUi } from '@/store/ui'

const AvatarFigure = lazy(() => import('@/components/avatar/Avatar').then((mod) => ({ default: mod.AvatarFigure })))

const KEY = 'leg-entree-vue'
const DURATION_MS = 2400
const NODES = [
  { x: 60, y: 40 },
  { x: 150, y: 22 },
  { x: 236, y: 54 },
  { x: 40, y: 128 },
  { x: 250, y: 140 },
  { x: 146, y: 168 },
]
const LINKS: [number, number][] = [
  [0, 1],
  [1, 2],
  [0, 3],
  [2, 4],
  [3, 5],
  [4, 5],
  [1, 5],
]

/** Entrée animée (≤ 2,4 s), passable, jouée une fois par session ; simple fondu en mouvement réduit. */
export function Splash() {
  const reduced = useReducedMotion()
  const character = useUi((s) => s.character)
  const [visible, setVisible] = useState(() => {
    try {
      return sessionStorage.getItem(KEY) !== '1'
    } catch {
      return false
    }
  })
  const close = useCallback(() => {
    try {
      sessionStorage.setItem(KEY, '1')
    } catch {
      /* stockage indisponible : l'entrée ne sera simplement pas mémorisée */
    }
    setVisible(false)
  }, [])

  useEffect(() => {
    if (!visible) return
    const t = setTimeout(close, reduced ? 900 : DURATION_MS)
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && close()
    window.addEventListener('keydown', onKey)
    return () => {
      clearTimeout(t)
      window.removeEventListener('keydown', onKey)
    }
  }, [visible, reduced, close])

  return (
    <AnimatePresence>
      {visible && (
        <m.div
          data-splash
          key="splash"
          className="fixed inset-0 z-[90] grid place-items-center bg-bg"
          initial={{ opacity: 1 }}
          exit={{ opacity: 0, transition: { duration: 0.3 } }}
          aria-label={fr.splash.label}
          role="region"
        >
          <div className="lisere absolute inset-x-0 top-0" aria-hidden />
          <button type="button" onClick={close} className="absolute right-4 top-4 min-h-11 rounded-lg border border-border-strong bg-surface px-4 font-semibold text-ink shadow-sm hover:border-primary">
            {fr.splash.skip}
          </button>
          {reduced ? (
            <m.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.3 }} className="text-center">
              <Title />
            </m.div>
          ) : (
            <div className="flex flex-col items-center gap-2 sm:flex-row sm:gap-8">
              <svg viewBox="0 0 290 200" className="h-48 w-72" aria-hidden>
                {LINKS.map(([a, b], i) => (
                  <m.line
                    key={`${a}-${b}`}
                    x1={NODES[a]!.x}
                    y1={NODES[a]!.y}
                    x2={NODES[b]!.x}
                    y2={NODES[b]!.y}
                    stroke="var(--primary)"
                    strokeWidth={1.6}
                    initial={{ pathLength: 0, opacity: 0.9 }}
                    animate={{ pathLength: [0, 1, 1], opacity: [0.9, 0.9, 0] }}
                    transition={{ duration: 1.3, times: [0, 0.5, 1], delay: 0.25 + i * 0.06 }}
                  />
                ))}
                {NODES.map((n, i) => (
                  <m.circle
                    key={i}
                    r={7}
                    fill={i === 1 ? 'var(--sn-yellow)' : 'var(--surface)'}
                    stroke="var(--primary)"
                    strokeWidth={2.4}
                    initial={{ cx: n.x, cy: n.y, scale: 0, opacity: 1 }}
                    animate={{ cx: [n.x, n.x, 145], cy: [n.y, n.y, 100], scale: [0, 1, 1, 0.4], opacity: [1, 1, 1, 0] }}
                    transition={{ duration: 1.45, times: [0, 0.3, 0.75, 1], delay: i * 0.05 }}
                  />
                ))}
                <m.g initial={{ opacity: 0, scale: 0.6 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay: 1.15, duration: 0.4, ease: 'easeOut' }} style={{ originX: 0.5, originY: 0.5 }}>
                  <rect x={118} y={62} width={56} height={74} rx={6} fill="var(--surface)" stroke="var(--primary)" strokeWidth={3} />
                  {[82, 94, 106, 118].map((y) => (
                    <line key={y} x1={128} x2={y === 118 ? 152 : 164} y1={y} y2={y} stroke="var(--muted)" strokeWidth={2.4} strokeLinecap="round" />
                  ))}
                  <circle cx={164} cy={128} r={9} fill="var(--primary)" />
                  <path d="M160 128 l3 3 l6 -6" stroke="var(--primary-fg)" strokeWidth={2.2} fill="none" strokeLinecap="round" />
                </m.g>
              </svg>
              <div className="flex items-end gap-4">
                <m.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 1.3, duration: 0.45 }} className="text-center sm:text-left">
                  <Title />
                </m.div>
                <m.div initial={{ opacity: 0, x: 40 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 1.45, duration: 0.5, ease: 'easeOut' }} className="hidden h-40 w-32 sm:block">
                  <Suspense fallback={null}>
                    <AvatarFigure state="intro" character={character} className="h-40 w-32" title={fr.avatar.alt} />
                  </Suspense>
                </m.div>
              </div>
            </div>
          )}
        </m.div>
      )}
    </AnimatePresence>
  )
}

function Title() {
  return (
    <>
      <p className="text-2xl font-bold tracking-tight text-ink sm:text-3xl">{fr.app.name}</p>
      <p className="text-[1.05rem] text-muted">{fr.app.subtitle}</p>
    </>
  )
}
