import { defineConfig, devices } from '@playwright/test'

// Parcours principal en mode hors ligne (réponses réelles enregistrées dans src/mocks/) : aucun serveur Python requis.
// Navigateur : Chrome installé sur la machine (channel « chrome »), pour éviter un téléchargement.
export default defineConfig({
  testDir: './e2e',
  timeout: 60_000,
  expect: { timeout: 10_000 },
  fullyParallel: false,
  reporter: [['list']],
  use: {
    baseURL: 'http://127.0.0.1:4174',
    locale: 'fr-FR',
    trace: 'retain-on-failure',
  },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'], channel: 'chrome', viewport: { width: 1440, height: 900 } } },
    { name: 'mobile', use: { ...devices['Pixel 7'], channel: 'chrome', viewport: { width: 360, height: 780 } } },
  ],
  webServer: {
    command: 'npx vite build --mode offline --outDir dist-offline && npx vite preview --mode offline --outDir dist-offline --port 4174 --strictPort',
    url: 'http://127.0.0.1:4174',
    reuseExistingServer: !process.env.CI,
    timeout: 180_000,
  },
})
