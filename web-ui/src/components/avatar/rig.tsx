/**
 * Personnage du guide : illustration vectorielle originale (agent d'accueil / juriste), animée par états.
 * Une seule ossature (bras articulés épaule + coude, tête, yeux, bouche, accessoires) ; plusieurs apparences.
 *
 * Astuce de pivot : chaque groupe animé contient un carré invisible centré sur son articulation ;
 * l'origine de transformation par défaut (centre de la boîte englobante) tombe ainsi sur l'articulation.
 */
import { m, type Transition } from 'framer-motion'
import type { ReactNode } from 'react'
import type { AvatarState } from '@/store/session'

export type CharacterId = 'awa' | 'moussa' | 'khady'

interface Look {
  skin: string
  skinShade: string
  jacket: string
  jacketShade: string
  shirt: string
  hair: string
  accent: string
  accent2: string
  headwear: 'wrap' | 'short' | 'bun'
  beard?: boolean
  glasses?: boolean
  earrings?: boolean
}

export const LOOKS: Record<CharacterId, Look> = {
  // Agente d'accueil, foulard (musoor) vert et sable, veste bleu nuit
  awa: { skin: '#7a4a2c', skinShade: '#653a21', jacket: '#1f2f4f', jacketShade: '#172540', shirt: '#f4efe4', hair: '#1c1512', accent: '#0b5d3b', accent2: '#e8d9b0', headwear: 'wrap', earrings: true },
  // Agent d'accueil, costume bleu nuit, chemise vert pâle
  moussa: { skin: '#5e3a22', skinShade: '#4c2e1a', jacket: '#1f2f4f', jacketShade: '#172540', shirt: '#d5ead9', hair: '#16110e', accent: '#c9a227', accent2: '#0b5d3b', headwear: 'short', beard: true },
  // Juriste, chignon tressé, lunettes, veste sable
  khady: { skin: '#8a5634', skinShade: '#744628', jacket: '#cdb88f', jacketShade: '#b9a37a', shirt: '#0b5d3b', hair: '#1a1410', accent: '#fdef42', accent2: '#0b5d3b', headwear: 'bun', glasses: true, earrings: true },
}

interface ArmPose {
  upper: number
  fore: number
}
interface Pose {
  left: ArmPose
  right: ArmPose
  head: number
  body: number
  brows: 'neutral' | 'raised' | 'sorry'
  mouth: 'smile' | 'neutral' | 'sorry' | 'open' | 'o'
}

/** Angles en degrés (sens horaire). Bras gauche (à gauche de l'écran) : positif = vers l'extérieur. */
export const POSES: Record<AvatarState, Pose> = {
  idle: { left: { upper: 10, fore: -58 }, right: { upper: -10, fore: 58 }, head: 0, body: 0, brows: 'neutral', mouth: 'smile' },
  intro: { left: { upper: 10, fore: -58 }, right: { upper: -148, fore: -22 }, head: -3, body: 0, brows: 'raised', mouth: 'open' },
  listening: { left: { upper: 10, fore: -58 }, right: { upper: -150, fore: -72 }, head: 7, body: 0, brows: 'raised', mouth: 'neutral' },
  searching: { left: { upper: 16, fore: -78 }, right: { upper: -24, fore: 92 }, head: 4, body: 0, brows: 'neutral', mouth: 'neutral' },
  exploring: { left: { upper: 10, fore: -58 }, right: { upper: -122, fore: -8 }, head: -6, body: 0, brows: 'raised', mouth: 'o' },
  assembling: { left: { upper: 12, fore: -66 }, right: { upper: -18, fore: 54 }, head: 3, body: 0, brows: 'neutral', mouth: 'neutral' },
  answering: { left: { upper: 10, fore: -58 }, right: { upper: -52, fore: -38 }, head: -3, body: 0, brows: 'raised', mouth: 'smile' },
  refusing: { left: { upper: 10, fore: -58 }, right: { upper: -142, fore: 8 }, head: 0, body: 0, brows: 'sorry', mouth: 'sorry' },
  warning: { left: { upper: 84, fore: -6 }, right: { upper: -10, fore: 58 }, head: -8, body: 0, brows: 'raised', mouth: 'o' },
  error: { left: { upper: 42, fore: -100 }, right: { upper: -42, fore: 100 }, head: 5, body: -3, brows: 'sorry', mouth: 'neutral' },
}

/** Gestes en boucle (désactivés en mouvement réduit). */
const LOOPS: Partial<Record<AvatarState, { arm: 'left' | 'right'; part: 'upper' | 'fore'; values: number[] } | { head: number[] }>> = {
  intro: { arm: 'right', part: 'fore', values: [-40, -6, -40, -6, -22] },
  searching: { arm: 'right', part: 'fore', values: [92, 70, 92, 70, 92] },
  assembling: { arm: 'right', part: 'upper', values: [-18, -40, -18, -40, -18] },
  refusing: { head: [0, -7, 7, -5, 0] },
}

const SHOULDER_L = { x: 86, y: 190 }
const SHOULDER_R = { x: 154, y: 190 }

/** Groupe animé pivotant autour de (px, py) dans le repère courant. */
function Pivot({ px, py, r = 130, rotate, transition, children, className }: { px: number; py: number; r?: number; rotate: number | number[]; transition: Transition; children: ReactNode; className?: string }) {
  return (
    <m.g initial={false} animate={{ rotate }} transition={transition} className={className}>
      <rect x={px - r} y={py - r} width={r * 2} height={r * 2} fill="none" stroke="none" />
      {children}
    </m.g>
  )
}

function Arm({ side, look, pose, loop, transition, loopTransition, hand }: { side: 'left' | 'right'; look: Look; pose: ArmPose; loop?: { part: 'upper' | 'fore'; values: number[] }; transition: Transition; loopTransition: Transition; hand: ReactNode }) {
  const s = side === 'left' ? SHOULDER_L : SHOULDER_R
  const elbow = { x: s.x, y: s.y + 52 }
  const upper = loop?.part === 'upper' ? loop.values : pose.upper
  const fore = loop?.part === 'fore' ? loop.values : pose.fore
  return (
    <Pivot px={s.x} py={s.y} rotate={upper} transition={loop?.part === 'upper' ? loopTransition : transition}>
      <rect x={s.x - 12} y={s.y - 8} width={24} height={64} rx={12} fill={look.jacket} />
      <Pivot px={elbow.x} py={elbow.y} r={90} rotate={fore} transition={loop?.part === 'fore' ? loopTransition : transition}>
        <rect x={elbow.x - 11} y={elbow.y - 6} width={22} height={50} rx={11} fill={look.jacketShade} />
        <rect x={elbow.x - 10} y={elbow.y + 36} width={20} height={9} rx={3} fill={look.shirt} />
        <g transform={`translate(${elbow.x} ${elbow.y + 54})`}>{hand}</g>
      </Pivot>
    </Pivot>
  )
}

function Hand({ look, open = false }: { look: Look; open?: boolean }) {
  return open ? (
    <g>
      <ellipse cx={0} cy={2} rx={11} ry={12} fill={look.skin} />
      {[-7, -2.5, 2, 6.5].map((x) => (
        <rect key={x} x={x - 2.2} y={-16} width={4.4} height={12} rx={2.2} fill={look.skin} />
      ))}
      <ellipse cx={-11} cy={2} rx={3.4} ry={6} fill={look.skin} transform="rotate(-25 -11 2)" />
    </g>
  ) : (
    <g>
      <circle cx={0} cy={0} r={10.5} fill={look.skin} />
      <ellipse cx={-7} cy={-3} rx={3.4} ry={5} fill={look.skinShade} opacity={0.5} />
    </g>
  )
}

function Brows({ kind }: { kind: Pose['brows'] }) {
  const d = {
    neutral: ['M98 92 Q106 88 114 91', 'M126 91 Q134 88 142 92'],
    raised: ['M98 88 Q106 83 114 87', 'M126 87 Q134 83 142 88'],
    sorry: ['M98 93 Q106 92 114 87', 'M126 87 Q134 92 142 93'],
  }[kind]
  return (
    <g stroke="#17110d" strokeWidth={3.2} strokeLinecap="round" fill="none">
      {d.map((p) => (
        <m.path key={p.slice(0, 6)} initial={false} animate={{ d: p }} transition={{ duration: 0.35 }} />
      ))}
    </g>
  )
}

function Mouth({ kind }: { kind: Pose['mouth'] }) {
  if (kind === 'open') return <path d="M110 122 Q120 134 130 122 Q120 127 110 122 Z" fill="#5a1f1a" />
  if (kind === 'o') return <ellipse cx={120} cy={125} rx={4.5} ry={5.2} fill="#5a1f1a" />
  const d = { smile: 'M110 122 Q120 131 130 122', neutral: 'M111 125 Q120 127 129 125', sorry: 'M111 128 Q120 122 129 128' }[kind]
  return <m.path initial={false} animate={{ d }} transition={{ duration: 0.35 }} stroke="#5a1f1a" strokeWidth={3} strokeLinecap="round" fill="none" />
}

function HeadWear({ look, part }: { look: Look; part: 'back' | 'front' }) {
  if (look.headwear === 'wrap') {
    return part === 'back' ? (
      <path d="M80 98 Q78 56 120 52 Q162 56 160 98 Q150 80 120 78 Q90 80 80 98 Z" fill={look.accent} />
    ) : (
      <g>
        <path d="M82 92 Q84 58 120 54 Q156 58 158 92 Q146 74 120 72 Q94 74 82 92 Z" fill={look.accent} />
        <path d="M92 70 Q120 60 148 70" stroke={look.accent2} strokeWidth={3} fill="none" strokeDasharray="2 6" strokeLinecap="round" />
        <path d="M86 84 Q120 70 154 84" stroke={look.accent2} strokeWidth={2.4} fill="none" strokeDasharray="1 7" strokeLinecap="round" />
        <path d="M140 58 Q166 40 170 62 Q160 70 146 66 Z" fill={look.accent} />
        <circle cx={152} cy={58} r={6} fill={look.accent} stroke={look.accent2} strokeWidth={1.6} />
      </g>
    )
  }
  if (look.headwear === 'bun') {
    return part === 'back' ? (
      <g>
        <circle cx={120} cy={54} r={17} fill={look.hair} />
        <path d="M104 50 Q120 40 136 50" stroke={look.accent} strokeWidth={3} fill="none" />
        <path d="M84 104 Q80 62 120 60 Q160 62 156 104 Q150 80 120 78 Q90 80 84 104 Z" fill={look.hair} />
      </g>
    ) : (
      <path d="M86 92 Q90 66 120 64 Q150 66 154 92 Q140 76 120 76 Q100 76 86 92 Z" fill={look.hair} />
    )
  }
  return part === 'back' ? null : <path d="M86 94 Q86 64 120 62 Q154 64 154 94 Q146 76 120 75 Q94 76 86 94 Z" fill={look.hair} />
}

function Props({ state, look }: { state: AvatarState; look: Look }) {
  return (
    <>
      {/* Classeur ouvert (recherche) */}
      <m.g initial={false} animate={{ opacity: state === 'searching' ? 1 : 0, y: state === 'searching' ? 0 : 8 }} transition={{ duration: 0.35 }}>
        <path d="M78 246 L118 240 L118 276 L78 282 Z" fill="#fffdf7" stroke="#cbbfa6" strokeWidth={1.5} />
        <path d="M162 246 L122 240 L122 276 L162 282 Z" fill="#fffdf7" stroke="#cbbfa6" strokeWidth={1.5} />
        {[251, 258, 265].map((y) => (
          <g key={y} stroke="#9fa7b8" strokeWidth={1.6} strokeLinecap="round">
            <path d={`M85 ${y} L111 ${y - 4}`} />
            <path d={`M129 ${y - 4} L155 ${y}`} />
          </g>
        ))}
        <rect x={117} y={238} width={6} height={44} rx={2} fill={look.accent2} />
      </m.g>
      {/* Loupe dans la main droite (recherche) : dessinée dans le repère de l'avant-bras, voir Arm */}
      {/* Points reliés (exploration du graphe) */}
      <m.g initial={false} animate={{ opacity: state === 'exploring' ? 1 : 0 }} transition={{ duration: 0.3 }}>
        {[
          ['M188 40 L214 62', 0.1],
          ['M214 62 L196 96', 0.35],
          ['M188 40 L172 74', 0.6],
          ['M172 74 L196 96', 0.85],
        ].map(([d, delay]) => (
          <m.path
            key={d as string}
            d={d as string}
            stroke="#0b5d3b"
            strokeWidth={2.2}
            strokeLinecap="round"
            initial={false}
            animate={{ pathLength: state === 'exploring' ? 1 : 0 }}
            transition={{ duration: 0.5, delay: state === 'exploring' ? (delay as number) : 0 }}
          />
        ))}
        {[
          [188, 40],
          [214, 62],
          [172, 74],
          [196, 96],
        ].map(([x, y], i) => (
          <m.circle
            key={`${x}-${y}`}
            cx={x}
            cy={y}
            r={7}
            fill={i === 0 ? '#fdef42' : '#ffffff'}
            stroke="#0b5d3b"
            strokeWidth={2.4}
            initial={false}
            animate={{ scale: state === 'exploring' ? 1 : 0 }}
            transition={{ duration: 0.3, delay: state === 'exploring' ? i * 0.18 : 0 }}
          />
        ))}
      </m.g>
      {/* Pile de documents + marque de vérification (assemblage) */}
      <m.g initial={false} animate={{ opacity: state === 'assembling' ? 1 : 0, x: state === 'assembling' ? 0 : -6 }} transition={{ duration: 0.35 }}>
        {[0, 1, 2].map((i) => (
          <rect key={i} x={60 + i * 2} y={252 - i * 6} width={46} height={30} rx={3} fill="#fffdf7" stroke="#cbbfa6" strokeWidth={1.4} />
        ))}
        <circle cx={92} cy={250} r={8} fill="none" stroke="#0b5d3b" strokeWidth={2.4} />
        <path d="M88 250 l3 3 l6 -6" stroke="#0b5d3b" strokeWidth={2.4} fill="none" strokeLinecap="round" strokeLinejoin="round" />
      </m.g>
    </>
  )
}

/** Dessin complet du guide dans un état donné. */
export function Character({ character, state, reduced, title }: { character: CharacterId; state: AvatarState; reduced: boolean; title?: string }) {
  const look = LOOKS[character]
  const pose = POSES[state]
  const loopDef = reduced ? undefined : LOOPS[state]
  const transition: Transition = reduced ? { duration: 0 } : { type: 'spring', stiffness: 120, damping: 16, mass: 0.9 }
  const loopTransition: Transition = { duration: 1.6, ease: 'easeInOut', repeat: Infinity, repeatType: 'loop' }
  const armLoop = (side: 'left' | 'right') => (loopDef && 'arm' in loopDef && loopDef.arm === side ? { part: loopDef.part, values: loopDef.values } : undefined)
  const headLoop = loopDef && 'head' in loopDef ? loopDef.head : undefined
  const rightHandOpen = state === 'refusing' || state === 'answering' || state === 'intro' || state === 'error'
  const leftHandOpen = state === 'warning' || state === 'error'

  return (
    <svg viewBox="0 0 240 300" role="img" aria-label={title} className="h-full w-full overflow-visible">
      {/* Bureau d'accueil */}
      <ellipse cx={120} cy={292} rx={96} ry={8} fill="#13213c" opacity={0.08} />
      {/* Corps (respiration) */}
      <m.g
        initial={false}
        animate={reduced ? { y: pose.body } : { y: [pose.body, pose.body - 1.6, pose.body], scaleY: [1, 1.012, 1] }}
        transition={reduced ? { duration: 0 } : { duration: 3.6, repeat: Infinity, ease: 'easeInOut' }}
      >
        <rect x={0} y={150} width={240} height={300} fill="none" />
        <HeadWear look={look} part="back" />
        <path d="M108 136 L132 136 L134 168 L106 168 Z" fill={look.skinShade} />
        <path d="M62 300 Q60 196 92 180 Q106 174 120 178 Q134 174 148 180 Q180 196 178 300 Z" fill={look.jacket} />
        <path d="M104 178 L120 214 L136 178 Q128 172 120 176 Q112 172 104 178 Z" fill={look.shirt} />
        <path d="M104 178 L120 214 L112 232 L96 186 Z" fill={look.jacketShade} />
        <path d="M136 178 L120 214 L128 232 L144 186 Z" fill={look.jacketShade} />
        <rect x={140} y={222} width={18} height={12} rx={2} fill="#ffffff" opacity={0.92} />
        <rect x={143} y={226} width={12} height={2} rx={1} fill={look.accent2} />
        {/* Tête */}
        <Pivot px={120} py={150} r={110} rotate={headLoop ?? pose.head} transition={headLoop ? { duration: 1.4, ease: 'easeInOut', repeat: Infinity, repeatDelay: 0.6 } : transition}>
          <ellipse cx={84} cy={108} rx={7} ry={10} fill={look.skinShade} />
          <ellipse cx={156} cy={108} rx={7} ry={10} fill={look.skinShade} />
          {look.earrings && (
            <>
              <circle cx={84} cy={121} r={3.2} fill="#d4a92a" />
              <circle cx={156} cy={121} r={3.2} fill="#d4a92a" />
            </>
          )}
          <ellipse cx={120} cy={104} rx={35} ry={41} fill={look.skin} />
          <HeadWear look={look} part="front" />
          {look.beard && <path d="M90 112 Q92 146 120 148 Q148 146 150 112 Q142 132 120 134 Q98 132 90 112 Z" fill={look.hair} opacity={0.92} />}
          <ellipse cx={104} cy={118} rx={6} ry={3.5} fill="#c96a4a" opacity={0.18} />
          <ellipse cx={136} cy={118} rx={6} ry={3.5} fill="#c96a4a" opacity={0.18} />
          <Brows kind={pose.brows} />
          <m.g
            initial={false}
            animate={reduced ? { scaleY: 1 } : { scaleY: [1, 1, 0.1, 1, 1] }}
            transition={reduced ? { duration: 0 } : { duration: 4.2, times: [0, 0.9, 0.93, 0.96, 1], repeat: Infinity }}
          >
            <ellipse cx={106} cy={103} rx={3.6} ry={4.6} fill="#17110d" />
            <ellipse cx={134} cy={103} rx={3.6} ry={4.6} fill="#17110d" />
            <circle cx={107.2} cy={101.5} r={1.2} fill="#fff" />
            <circle cx={135.2} cy={101.5} r={1.2} fill="#fff" />
          </m.g>
          {look.glasses && (
            <g stroke="#2a221d" strokeWidth={2} fill="none">
              <rect x={95} y={95} width={22} height={16} rx={6} />
              <rect x={123} y={95} width={22} height={16} rx={6} />
              <path d="M117 102 L123 102" />
            </g>
          )}
          <path d="M118 108 Q121 114 117 116" stroke={look.skinShade} strokeWidth={2.2} fill="none" strokeLinecap="round" />
          <Mouth kind={pose.mouth} />
        </Pivot>
      </m.g>
      {/* Bras (dessinés après le corps) */}
      <Arm side="left" look={look} pose={pose.left} loop={armLoop('left')} transition={transition} loopTransition={loopTransition} hand={<Hand look={look} open={leftHandOpen} />} />
      <Arm
        side="right"
        look={look}
        pose={pose.right}
        loop={armLoop('right')}
        transition={transition}
        loopTransition={loopTransition}
        hand={
          state === 'searching' ? (
            <g>
              <Hand look={look} />
              <circle cx={-2} cy={18} r={11} fill="#e8f2ff" fillOpacity={0.55} stroke="#33415c" strokeWidth={3} />
              <path d="M-2 6 L-2 -2" stroke="#33415c" strokeWidth={4} strokeLinecap="round" />
            </g>
          ) : state === 'assembling' ? (
            <g>
              <rect x={-6} y={-22} width={12} height={16} rx={4} fill="#8a5a2b" />
              <rect x={-12} y={-8} width={24} height={8} rx={2} fill="#33415c" />
              <Hand look={look} />
            </g>
          ) : (
            <Hand look={look} open={rightHandOpen} />
          )
        }
      />
      <Props state={state} look={look} />
      {/* Comptoir d'accueil */}
      <path d="M20 268 L220 268 L226 300 L14 300 Z" className="fill-[var(--bg-subtle)] stroke-[var(--border-strong)]" strokeWidth={1.5} />
      <path d="M20 268 L220 268" stroke="#0b5d3b" strokeWidth={3} />
    </svg>
  )
}
