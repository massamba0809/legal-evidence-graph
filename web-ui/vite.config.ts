/// <reference types="vitest/config" />
import { fileURLToPath, URL } from 'node:url'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// Développement : /api est relayé vers l'API FastAPI (uvicorn api.main:app --reload, port 8000).
// La génération par LLM peut durer plus d'une minute : délais de proxy allongés.
// `vite --mode offline` active le mode hors ligne (réponses enregistrées, voir src/mocks/).
export default defineConfig({
  plugins: [react()],
  resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
  server: {
    port: 5173,
    proxy: {
      '/api': { target: process.env.API_TARGET ?? 'http://127.0.0.1:8000', changeOrigin: true, timeout: 300_000, proxyTimeout: 300_000 },
    },
  },
  preview: {
    port: 4173,
    proxy: {
      '/api': { target: process.env.API_TARGET ?? 'http://127.0.0.1:8000', changeOrigin: true, timeout: 300_000, proxyTimeout: 300_000 },
    },
  },
  build: {
    target: 'es2022',
    sourcemap: false,
    chunkSizeWarningLimit: 900,
  },
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: ['./src/test/setup.ts'],
    include: ['src/**/*.test.{ts,tsx}'],
    css: false,
  },
})
