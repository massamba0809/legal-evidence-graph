// Captures authentiques de Legal Evidence Graph pour la vidéo de démonstration d'1 minute.
//
//   node docs/presentation/video/capture.mjs [http://127.0.0.1:5173] [scene1,scene2…]
//
// Prérequis : API (`python -m uvicorn api.main:app --port 8000`) et interface (`npm run dev` dans web-ui).
// Pilote le vrai Chrome avec Playwright et filme chaque scène avec `recordVideo` (1920 × 1080).
// Seulement de vrais clics, une vraie frappe au clavier et du défilement : l'application n'est pas modifiée.
// Pour chaque scène : raw/<scène>.webm + raw/<scène>.json (instants des événements observés et position,
// en pixels de la vidéo, des zones clés — utilisées au montage pour les zooms et le halo).
import fs from 'node:fs'
import { createRequire } from 'node:module'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const ROOT = path.resolve(HERE, '../../..')
const require = createRequire(import.meta.url)
const { chromium } = require(path.join(ROOT, 'web-ui/node_modules/playwright'))

const BASE = process.argv[2] || 'http://127.0.0.1:5173'
const ONLY = (process.argv[3] || '').split(',').filter(Boolean)
const RAW = path.join(HERE, 'raw')
const STATE = path.join(RAW, 'profil-agent.json')
const DSF = 1 // recordVideo filme en pixels CSS : fenêtre de 1920 × 1080 à l’échelle 1
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

export const Q_A = 'Quelle est la durée légale du travail par semaine ?'
export const Q_B = 'Quelles dispositions du corpus encadrent la rupture du contrat de travail et quelles autres dispositions doivent être consultées ?'
export const Q_C = 'Quelle est la procédure pour obtenir un passeport ?'

const lastDossier = (page) => page.locator('[data-dossier]').last()

async function boxOf(locator) {
  const b = await locator.boundingBox()
  return b ? [b.x, b.y, b.width, b.height].map((v) => Math.round(v * DSF)) : null
}

async function smoothScrollTo(locator, block = 'center') {
  await locator.evaluate((el, b) => el.scrollIntoView({ behavior: 'smooth', block: b }), block)
  await sleep(1300)
}

/** Frappe « humaine » : rythme irrégulier, petites pauses après les espaces et la ponctuation. */
async function typeLikeHuman(page, text) {
  for (const ch of text) {
    await page.keyboard.type(ch)
    let d = 42 + Math.random() * 55
    if (ch === ' ') d += Math.random() * 70
    if (',?'.includes(ch)) d += 180
    await sleep(d)
  }
}

async function ask(page, question) {
  const input = page.getByLabel('Votre question')
  await input.click()
  await sleep(350)
  await typeLikeHuman(page, question)
  await sleep(600)
  await page.keyboard.press('Enter')
}

/** Filme une scène dans son propre contexte : vidéo + journal des événements. */
async function scene(browser, name, fn, { storageState } = {}) {
  const context = await browser.newContext({
    viewport: { width: 1920, height: 1080 },
    deviceScaleFactor: DSF,
    locale: 'fr-FR',
    reducedMotion: 'no-preference',
    storageState,
    recordVideo: { dir: path.join(RAW, `.tmp-${name}`), size: { width: 1920, height: 1080 } },
  })
  const page = await context.newPage()
  const t0 = Date.now()
  const log = { scene: name, events: {}, boxes: {} }
  const mark = async (key, locator) => {
    log.events[key] = (Date.now() - t0) / 1000
    if (locator) log.boxes[key] = await boxOf(locator)
    console.log(`  [${name}] ${key} +${log.events[key].toFixed(1)} s${log.boxes[key] ? ' ' + JSON.stringify(log.boxes[key]) : ''}`)
  }
  try {
    await fn(page, mark, context)
  } finally {
    await sleep(500)
    log.events.end = (Date.now() - t0) / 1000
    await context.close()
    await page.video().saveAs(path.join(RAW, `${name}.webm`))
    fs.rmSync(path.join(RAW, `.tmp-${name}`), { recursive: true, force: true })
    fs.writeFileSync(path.join(RAW, `${name}.json`), JSON.stringify(log, null, 1))
  }
  return log
}

async function main() {
  fs.mkdirSync(RAW, { recursive: true })
  const health = await (await fetch(`${BASE}/api/health`)).json()
  fs.writeFileSync(path.join(RAW, 'health.json'), JSON.stringify({ capturedAt: new Date().toISOString(), base: BASE, health }, null, 1))
  console.log('Statut du serveur filmé :', JSON.stringify(health))

  const browser = await chromium.launch({
    channel: 'chrome',
    headless: true,
    env: { ...process.env, DBUS_SESSION_BUS_ADDRESS: 'disabled:' },
    args: ['--hide-scrollbars', '--lang=fr-FR', '--password-store=basic', '--use-mock-keychain'],
  })
  const want = (n) => !ONLY.length || ONLY.includes(n)
  const observed = fs.existsSync(path.join(RAW, 'observe.json')) ? JSON.parse(fs.readFileSync(path.join(RAW, 'observe.json'), 'utf8')) : {}

  // 1. Entrée animée, accueil, choix du profil (l'état du profil est réutilisé par les autres scènes)
  if (want('entree') || !fs.existsSync(STATE)) {
    await scene(browser, 'entree', async (page, mark, context) => {
      await page.goto(BASE, { waitUntil: 'domcontentloaded' })
      await mark('page')
      await sleep(3400) // entrée animée puis accueil
      await mark('home')
      await sleep(1800)
      const profile = page.getByRole('radiogroup', { name: 'Qui êtes-vous ?' })
      await smoothScrollTo(profile)
      const agent = page.getByRole('radio', { name: /Je suis un agent/ })
      await agent.hover()
      await sleep(700)
      await agent.click()
      await mark('profil', agent)
      await sleep(1800)
      await context.storageState({ path: STATE })
    })
  }

  // 2. Scénario A : saisie, étapes en direct, carte de preuve, PDF ; bouton micro
  if (want('a')) {
    await scene(
      browser,
      'a',
      async (page, mark) => {
        await page.goto(BASE, { waitUntil: 'domcontentloaded' })
        await page.getByLabel('Votre question').waitFor()
        await sleep(2600)
        const mic = page.getByRole('button', { name: /Dicter la question/ })
        await mic.hover()
        await mark('micro', mic)
        await sleep(1900)
        await page.mouse.move(700, 600, { steps: 12 })
        await mark('saisie', page.getByLabel('Votre question'))
        await ask(page, Q_A)
        await mark('envoi')
        const steps = lastDossier(page).getByText('Avancement de la recherche').locator('xpath=ancestor::*[contains(@class,"card")][1]')
        await steps.waitFor({ timeout: 60_000 }).catch(() => {})
        if (await steps.count()) await mark('etapes', steps)
        await lastDossier(page).locator('[data-citation]').first().waitFor({ timeout: 300_000 })
        await mark('resultat')
        observed.a = { dossier: (await lastDossier(page).innerText()).slice(0, 2500) }
        await sleep(2200)
        const card = lastDossier(page).locator('[data-citation]').filter({ hasText: 'Article 241' }).first()
        await smoothScrollTo(card)
        await mark('carte241', card)
        observed.a.carte241 = await card.innerText()
        await sleep(4200)
        const btn = card.getByRole('button', { name: /Voir dans le texte/ })
        await btn.hover()
        await sleep(500)
        await btn.click()
        await mark('clic_pdf', btn)
        const dialog = page.locator('[role="dialog"]').filter({ has: page.locator('canvas') }).first()
        await page.locator('[role="dialog"] canvas').first().waitFor({ timeout: 120_000 })
        await sleep(800)
        await mark('pdf', dialog)
        observed.a.pdf = (await dialog.innerText()).slice(0, 300)
        await sleep(5200)
      },
      { storageState: STATE },
    )
  }

  // 3. Scénario B : le graphe ajoute les dispositions liées, avec la phrase source de chaque lien
  if (want('b')) {
    await scene(
      browser,
      'b',
      async (page, mark) => {
        await page.goto(BASE, { waitUntil: 'domcontentloaded' })
        await page.getByLabel('Votre question').waitFor()
        await sleep(1500)
        await ask(page, Q_B)
        await mark('envoi')
        await lastDossier(page).locator('[data-citation]').first().waitFor({ timeout: 300_000 })
        await mark('resultat')
        const flow = page.locator('[data-right-panel] .react-flow').first()
        await flow.waitFor({ timeout: 30_000 }).catch(() => {})
        await sleep(1200)
        if (await flow.count()) await mark('graphe', flow)
        await sleep(3500)
        const heading = lastDossier(page).getByRole('heading', { name: /Dispositions liées par le graphe/ })
        await smoothScrollTo(heading, 'start')
        await mark('liees', heading)
        observed.b = { liees: [] }
        await sleep(1500)
        for (const art of ['131', '149', '150']) {
          const item = lastDossier(page).locator('li').filter({ hasText: new RegExp(`Art\\.\\s*${art}(?!\\d)`) }).filter({ hasText: 'Phrase du texte qui crée ce lien' }).first()
          if (!(await item.count())) {
            observed.b.liees.push({ art, trouve: false })
            continue
          }
          await smoothScrollTo(item)
          await mark(`lien${art}`, item)
          observed.b.liees.push({ art, trouve: true, texte: (await item.innerText()).slice(0, 600) })
          await sleep(3000)
        }
      },
      { storageState: STATE },
    )
  }

  // 4. Scénario C : question hors corpus → alerte rouge, aucune référence
  if (want('c')) {
    await scene(
      browser,
      'c',
      async (page, mark) => {
        await page.goto(BASE, { waitUntil: 'domcontentloaded' })
        await page.getByLabel('Votre question').waitFor()
        await sleep(1500)
        await ask(page, Q_C)
        await mark('envoi')
        const alert = lastDossier(page).locator('[data-alert="critical"]').first()
        await alert.waitFor({ timeout: 180_000 })
        await sleep(600)
        await mark('refus', alert)
        observed.c = {
          alerte: await alert.innerText(),
          citations: await lastDossier(page).locator('[data-citation]').count(),
        }
        await sleep(5500)
      },
      { storageState: STATE },
    )
  }

  fs.writeFileSync(path.join(RAW, 'observe.json'), JSON.stringify(observed, null, 1))
  await browser.close()
}

main().catch((e) => {
  console.error(e)
  process.exit(1)
})
