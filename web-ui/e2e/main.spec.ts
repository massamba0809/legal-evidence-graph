import { expect, test, type Page } from '@playwright/test'

// Parcours principal, en mode hors ligne (réponses réelles enregistrées le 18/12/2026, voir src/mocks/).

const COVERED = 'Quelle est la durée légale du travail par semaine ?'
const OUT_OF_CORPUS = 'Quel est le taux de TVA ?'

async function skipSplash(page: Page) {
  const skip = page.getByRole('button', { name: 'Passer' })
  await expect(skip).toBeVisible()
  await skip.click()
  await expect(skip).toBeHidden()
}

async function openHistory(page: Page) {
  const drawerButton = page.getByRole('button', { name: "Ouvrir l'historique" })
  if (await drawerButton.isVisible()) await drawerButton.click()
}

test('question couverte, historique conservé, refus hors corpus', async ({ page }) => {
  await page.goto('/')
  await skipSplash(page)
  await expect(page.getByText(/Mode hors ligne/).first()).toBeVisible()

  // Profil agent (mode expert)
  await page.getByRole('radio', { name: /Je suis un agent/ }).click()
  await expect(page.getByRole('radio', { name: /Je suis un agent/ })).toHaveAttribute('aria-checked', 'true')

  // Question couverte depuis une carte d'exemple
  await page.getByRole('button', { name: new RegExp(COVERED.replace(/[?]/g, '\\?')) }).click()
  await expect(page).toHaveURL(/\/c\//)
  await expect(page.getByRole('heading', { level: 2, name: COVERED })).toBeVisible()
  await expect(page.getByText('Avancement de la recherche')).toBeVisible()

  // Réponse structurée : base juridique, art. 241 p. 66, bandeau rouge « possiblement abrogé »
  await expect(page.getByRole('heading', { name: /Article 241/ })).toBeVisible({ timeout: 20_000 })
  await expect(page.getByText('page 66').first()).toBeVisible()
  await expect(page.getByRole('alert').filter({ hasText: 'TEXTE POSSIBLEMENT ABROGÉ' })).toBeVisible()
  await expect(page.getByText(/possiblement abrogé par le Code du travail 2026 \(art\. 462\)/).first()).toBeVisible()
  await expect(page.getByText('Dispositions liées par le graphe')).toBeVisible()

  // Historique conservé après rechargement (IndexedDB)
  await page.reload()
  await expect(page.getByRole('heading', { name: /Article 241/ })).toBeVisible({ timeout: 20_000 })
  await openHistory(page)
  await expect(page.getByRole('link', { name: new RegExp(COVERED.replace(/[?]/g, '\\?')) })).toBeVisible()
  await page.keyboard.press('Escape')

  // Question hors corpus : alerte critique, aucune réponse juridique
  await page.getByLabel('Votre question').fill(OUT_OF_CORPUS)
  await page.getByLabel('Votre question').press('Enter')
  const refusal = page.getByRole('alert').filter({ hasText: 'AUCUNE PREUVE DANS LE CORPUS' })
  await expect(refusal).toBeVisible({ timeout: 20_000 })
  const lastDossier = page.locator('[data-dossier]').last()
  await expect(lastDossier.getByText('Pour reformuler votre question')).toBeVisible()
  await expect(lastDossier.getByText('Base juridique')).toHaveCount(0)
})

test('micro : bouton rond, centré, au-dessus de la saisie', async ({ page }) => {
  await page.goto('/')
  await skipSplash(page)
  const mic = page.getByRole('button', { name: /Dicter la question/ })
  const input = page.getByLabel('Votre question')
  const [m, i] = [await mic.boundingBox(), await input.boundingBox()]
  expect(m && i).toBeTruthy()
  expect(m!.width).toBeGreaterThanOrEqual(64)
  expect(m!.y + m!.height).toBeLessThanOrEqual(i!.y + 1)
  const viewport = page.viewportSize()!
  expect(Math.abs(m!.x + m!.width / 2 - viewport.width / 2)).toBeLessThan(viewport.width * 0.2)
})

test.describe('mouvement réduit', () => {
  test.use({ reducedMotion: 'reduce' })
  test('l’entrée animée se réduit à un fondu et se ferme seule', async ({ page }) => {
    await page.goto('/')
    const splash = page.getByRole('region', { name: /Présentation animée/ })
    await expect(splash).toBeVisible()
    await expect(splash.locator('svg line')).toHaveCount(0)
    await expect(splash).toBeHidden({ timeout: 3_000 })
  })
})
