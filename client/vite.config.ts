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
    restoreMocks: true, // undo vi.spyOn(...) after each test
    // Our tests render whole pages and type like a real user. Each takes under
    // 1 s, but on a busy machine (e.g. while screen-sharing) one once took 6 s
    // and hit the default 5 s limit. 15 s stops random ("flaky") failures.
    testTimeout: 15_000,
    coverage: {
      provider: 'v8',
      include: ['src/**/*.{ts,tsx}'],
      exclude: [
        'src/**/*.test.{ts,tsx}', // the tests themselves
        'src/test/**', // test helpers (fake server, setup)
        'src/main.tsx', // only wires providers together
      ],
      reporter: ['text', 'html'], // a table in the terminal + a clickable report in coverage/
    },
  },
})
