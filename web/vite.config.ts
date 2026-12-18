import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// En dev, /api est relayé vers FastAPI (uvicorn api.server:app --port 8000).
// La génération IA peut prendre ~1 min 30 : délais de proxy allongés.
export default defineConfig({
  plugins: [react()],
  server: {
    proxy: {
      '/api': { target: 'http://127.0.0.1:8000', changeOrigin: true, timeout: 240_000, proxyTimeout: 240_000 },
    },
  },
})
