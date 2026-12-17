/// <reference types="vitest/config" />
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

export default defineConfig({
  plugins: [react()],
  server: {
    // Any request to /api/... is forwarded to the Express server.
    // The browser thinks everything comes from ONE origin (localhost:5173),
    // so there are no CORS problems and our refresh-token cookie just works.
    proxy: {
      '/api': 'http://localhost:4000',
    },
  },
  test: {
    environment: 'jsdom', // fake browser DOM inside Node, so tests can render React
    globals: true,
    setupFiles: './src/test/setup.ts',
  },
})
