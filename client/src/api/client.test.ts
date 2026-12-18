// Tests for the interceptor: the hardest part of the app (spec requirement 3).
// MSW plays the server, so we can count exactly how many calls happen.
// Run: npm test

import { delay, http, HttpResponse } from 'msw'
import { beforeEach, describe, expect, test, vi } from 'vitest'
import { normalUser, server } from '../test/server'
import { api } from './client'
import { getAccessToken, onSessionExpired, setAccessToken } from './tokenStore'

// ─── Fake server routes for these tests ────────────────────────────
// They accept only the token "fresh-token". Anything else gets 401.
let refreshCalls = 0
let employeeCalls = 0
let refreshShouldFail = false

const handlers = [
  http.get('/api/employees', ({ request }) => {
    employeeCalls++
    if (request.headers.get('Authorization') !== 'Bearer fresh-token') {
      return HttpResponse.json({ message: 'Invalid or expired token' }, { status: 401 })
    }
    return HttpResponse.json({ data: [], total: 0 })
  }),
  http.post('/api/auth/refresh', async () => {
    refreshCalls++
    await delay(50) // a slow refresh, so parallel requests really do overlap
    if (refreshShouldFail) {
      return HttpResponse.json({ message: 'Your session has expired' }, { status: 401 })
    }
    return HttpResponse.json({ accessToken: 'fresh-token', user: normalUser })
  }),
  http.delete('/api/employees/:id', () =>
    HttpResponse.json({ message: 'You do not have permission to do this' }, { status: 403 }),
  ),
]

// (The shared server is started in src/test/setup.ts, and these routes are reset after each test.)
beforeEach(() => {
  server.use(...handlers)
  refreshCalls = 0
  employeeCalls = 0
  refreshShouldFail = false
  setAccessToken('expired-token') // start every test with a dead access token
})

describe('api client', () => {
  test('attaches the access token as a Bearer header', async () => {
    setAccessToken('fresh-token')
    const response = await api.get('/employees')
    expect(response.status).toBe(200)
    expect(refreshCalls).toBe(0) // valid token → no refresh needed
  })

  test('on 401 it refreshes, then retries the request once', async () => {
    const response = await api.get('/employees')

    expect(response.status).toBe(200) // the caller never saw the 401
    expect(refreshCalls).toBe(1)
    expect(employeeCalls).toBe(2) // 1st try (401) + retry (200)
    expect(getAccessToken()).toBe('fresh-token')
  })

  test('3 requests failing together share ONE refresh, and all 3 retry', async () => {
    const results = await Promise.all([
      api.get('/employees'),
      api.get('/employees'),
      api.get('/employees'),
    ])

    expect(results.map((r) => r.status)).toEqual([200, 200, 200])
    expect(refreshCalls).toBe(1) // ⭐ the single-flight refresh
    expect(employeeCalls).toBe(6) // 3 × (401 + retry)
  })

  test('if refresh fails: logs out with "session expired", no loop', async () => {
    refreshShouldFail = true
    const sessionExpired = vi.fn()
    const unsubscribe = onSessionExpired(sessionExpired)

    await expect(api.get('/employees')).rejects.toMatchObject({ response: { status: 401 } })

    expect(refreshCalls).toBe(1) // tried once, didn't loop
    expect(employeeCalls).toBe(1) // never retried, since there's no valid token
    expect(getAccessToken()).toBeNull() // token thrown away
    expect(sessionExpired).toHaveBeenCalledTimes(1)
    unsubscribe()
  })

  test('a 403 is NOT refreshed: a new token would not give you permission', async () => {
    setAccessToken('fresh-token')
    await expect(api.delete('/employees/1')).rejects.toMatchObject({ response: { status: 403 } })
    expect(refreshCalls).toBe(0)
  })

  test('a 401 from login means wrong password: no refresh', async () => {
    // The shared fake server answers a wrong login with 401 "Invalid email or password".
    await expect(api.post('/auth/login', { email: 'x@example.com', password: 'nope' }))
      .rejects.toMatchObject({ response: { status: 401 } })
    expect(refreshCalls).toBe(0)
  })
})
