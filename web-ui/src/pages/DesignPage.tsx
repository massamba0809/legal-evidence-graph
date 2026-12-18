import { ArrowLeft, Search } from 'lucide-react'
import { Link } from 'wouter'
import { AvatarFigure } from '@/components/avatar/Avatar'
import { LOOKS, type CharacterId } from '@/components/avatar/rig'
import { TextileMotif } from '@/components/brand/TextileMotif'
import { GuardrailAlert } from '@/components/guardrails/GuardrailAlert'
import { StatusBadge, type BadgeKind } from '@/components/guardrails/StatusBadge'
import { Button } from '@/components/ui/button'
import { Segmented } from '@/components/ui/segmented'
import { fr } from '@/i18n/fr'
import type { AvatarState } from '@/store/session'
import { useUi } from '@/store/ui'

const TOKENS = [
  ['--primary', 'Vert institutionnel', 'Actions, liens, état actif'],
  ['--ink', 'Encre bleu nuit', 'Texte principal'],
  ['--muted', 'Encre atténuée', 'Texte secondaire'],
  ['--bg', 'Ivoire', 'Fond de page'],
  ['--bg-subtle', 'Sable', 'Fonds secondaires'],
  ['--surface', 'Surface', 'Cartes'],
  ['--border', 'Bordure', 'Séparateurs'],
  ['--crit', 'Alerte critique', 'Réservé aux alertes'],
  ['--warn', 'Attention', 'Points à vérifier'],
  ['--info', 'Information', 'Messages discrets'],
  ['--ok', 'Vérifié', 'Citation ou lien vérifié'],
  ['--sn-green', 'Vert national', 'Liseré, motif (accent discret)'],
  ['--sn-yellow', 'Jaune national', 'Liseré, état actif (accent discret)'],
] as const

const BADGES: BadgeKind[] = ['possibly_repealed', 'to_verify', 'ocr', 'verified', 'demo', 'retrieved', 'related', 'linkVerified', 'linkToVerify']
const STATES = Object.keys(fr.avatar.captions) as AvatarState[]
const CHARACTER_LABELS: Record<CharacterId, string> = {
  awa: 'A — agente d’accueil, foulard',
  moussa: 'B — agent d’accueil, costume',
  khady: 'C — juriste, chignon et lunettes',
}

export default function DesignPage() {
  const character = useUi((s) => s.character)
  const update = useUi((s) => s.update)
  return (
    <div data-scroll className="h-dvh overflow-y-auto bg-bg">
      <div className="lisere" aria-hidden />
      <main id="contenu" className="mx-auto max-w-6xl space-y-12 px-4 py-8 sm:px-6">
        <header className="space-y-2">
          <Link href="/" className="inline-flex min-h-11 items-center gap-2 font-semibold">
            <ArrowLeft className="size-4" aria-hidden />
            {fr.nav.home}
          </Link>
          <h1 className="text-3xl font-bold text-ink">{fr.design.title}</h1>
          <p className="max-w-2xl text-ink-2">{fr.design.intro}</p>
        </header>

        <section aria-labelledby="d-colors" className="space-y-4">
          <h2 id="d-colors" className="text-xl font-bold">{fr.design.colors}</h2>
          <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {TOKENS.map(([token, name, usage]) => (
              <li key={token} className="card flex items-center gap-3 p-3">
                <span aria-hidden className="size-12 shrink-0 rounded-lg border border-border" style={{ background: `var(${token})` }} />
                <span className="min-w-0 text-sm">
                  <span className="block font-semibold text-ink">{name}</span>
                  <code className="text-xs text-muted">{token}</code>
                  <span className="block text-xs text-ink-2">{usage}</span>
                </span>
              </li>
            ))}
          </ul>
        </section>

        <section aria-labelledby="d-type" className="space-y-4">
          <h2 id="d-type" className="text-xl font-bold">{fr.design.typography}</h2>
          <div className="grid gap-4 md:grid-cols-2">
            <div className="card space-y-2 p-5">
              <p className="text-xs font-bold uppercase tracking-wider text-muted">Source Sans 3 — interface</p>
              <p className="text-3xl font-bold">Trouver la règle</p>
              <p className="text-lg font-semibold">Titre de section</p>
              <p className="text-base">Texte courant, lisible sur mobile. {fr.home.lead}</p>
            </div>
            <div className="card space-y-2 p-5">
              <p className="text-xs font-bold uppercase tracking-wider text-muted">Source Serif 4 — citations d’articles</p>
              <blockquote className="legal-text">{fr.design.sample}</blockquote>
            </div>
          </div>
        </section>

        <section aria-labelledby="d-alerts" className="space-y-4">
          <h2 id="d-alerts" className="text-xl font-bold">{fr.design.alerts}</h2>
          <p className="max-w-3xl text-ink-2">
            Critique : rouge, non masquable, annoncée immédiatement, secousse à l’apparition (sauf mouvement réduit). Attention : ambre, repliable avec un badge de rappel.
            Information : bleu, discrète.
          </p>
          <GuardrailAlert level="critical" title={fr.refusal.title}>
            {fr.refusal.body}
          </GuardrailAlert>
          <GuardrailAlert level="critical" title={fr.alerts.repealedTitle} details={['Code du travail 1997 : art. L.135, L.3']}>
            {fr.alerts.repealedBody('Code du travail 1997', 'le Code du travail 2026 (art. 462)')}
          </GuardrailAlert>
          <GuardrailAlert level="warning" title={fr.alerts.ocrTitle}>
            {fr.alerts.ocrBody('Code du travail 2026')}
          </GuardrailAlert>
          <GuardrailAlert level="info" title={fr.alerts.levels.info}>
            {fr.alerts.adviceInfo}
          </GuardrailAlert>
        </section>

        <section aria-labelledby="d-badges" className="space-y-4">
          <h2 id="d-badges" className="text-xl font-bold">{fr.design.badges}</h2>
          <div className="flex flex-wrap gap-2">
            {BADGES.map((b) => (
              <StatusBadge key={b} kind={b} />
            ))}
          </div>
        </section>

        <section aria-labelledby="d-buttons" className="space-y-4">
          <h2 id="d-buttons" className="text-xl font-bold">{fr.design.buttons}</h2>
          <div className="flex flex-wrap items-center gap-2">
            <Button>
              <Search aria-hidden />
              {fr.ask.send}
            </Button>
            <Button variant="secondary">{fr.answer.viewInText}</Button>
            <Button variant="outline">{fr.answer.copy}</Button>
            <Button variant="ghost">{fr.answer.report}</Button>
            <Button variant="danger">{fr.history.clearAll}</Button>
          </div>
        </section>

        <section aria-labelledby="d-avatar" className="space-y-4">
          <h2 id="d-avatar" className="text-xl font-bold">{fr.design.avatar}</h2>
          <Segmented<CharacterId>
            label="Personnage"
            value={character}
            onChange={(c) => update({ character: c })}
            options={(Object.keys(LOOKS) as CharacterId[]).map((c) => ({ value: c, label: CHARACTER_LABELS[c] }))}
          />
          <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
            {STATES.map((state) => (
              <li key={state} className="card flex flex-col items-center gap-2 p-3">
                <AvatarFigure state={state} character={character} className="h-40 w-32" title={fr.avatar.captions[state]} />
                <p className="text-center">
                  <code className="text-xs font-bold text-primary">{state}</code>
                  <span className="block text-xs text-ink-2">{fr.avatar.captions[state]}</span>
                </p>
              </li>
            ))}
          </ul>
        </section>

        <section aria-labelledby="d-motif" className="space-y-4">
          <h2 id="d-motif" className="text-xl font-bold">{fr.design.motif}</h2>
          <div className="relative h-40 overflow-hidden rounded-2xl border border-border bg-surface">
            <TextileMotif />
            <p className="relative p-4 text-sm text-ink-2">Motif géométrique original inspiré des textiles ouest-africains, opacité ≤ 6 %.</p>
          </div>
        </section>
      </main>
    </div>
  )
}
