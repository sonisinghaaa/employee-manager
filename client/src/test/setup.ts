// Runs before every test file (see `setupFiles` in vite.config.ts).

// Adds matchers like expect(el).toBeInTheDocument() and toBeDisabled()
import '@testing-library/jest-dom/vitest'
import { cleanup } from '@testing-library/react'
import { afterAll, afterEach, beforeAll } from 'vitest'
import { setAccessToken } from '../api/tokenStore'
import { resetEmployees, server } from './server'

beforeAll(() => server.listen({ onUnhandledFrame: 'error' })) // fail on any request we didn't plan for
afterEach(() => {
  cleanup() // remove what the test rendered
  server.resetHandlers() // undo any server.use(...) from the test
  setAccessToken(null) // start every test logged out
  resetEmployees() // undo any create/edit/delete from the test
})
afterAll(() => server.close())
