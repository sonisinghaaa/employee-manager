// INTEGRATION test of the whole "session expired" chain, with no shortcuts:
//   page loads data → 401 → interceptor refreshes → refresh FAILS
//   → AuthProvider logs out → login page explains → user logs in → back where they were

import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { expect, test } from 'vitest'
import { renderApp } from '../test/renderApp'
import { normalUser, server } from '../test/server'

test('the session dies while using the app → login with a message → back to the same list', async () => {
  let refreshCalls = 0
  let sessionAlive = true

  server.use(
    // The startup refresh works once (we "had" a cookie); after that the cookie is dead.
    http.post('/api/auth/refresh', () => {
      refreshCalls++
      if (refreshCalls === 1) return HttpResponse.json({ accessToken: 'token-for-u2', user: normalUser })
      return HttpResponse.json({ message: 'Your session has expired. Please log in again.' }, { status: 401 })
    }),
    // The list answers 401 while the session is "dead" (the access token expired).
    http.get('/api/employees', () => {
      if (sessionAlive) return undefined // fall through to the normal fake list
      return HttpResponse.json({ message: 'Invalid or expired token' }, { status: 401 })
    }),
  )

  const user = userEvent.setup()
  renderApp('/employees?search=patel')
  expect(await screen.findByText('2 employees')).toBeInTheDocument()

  // Time passes: the access token expires and the refresh cookie is revoked.
  sessionAlive = false
  await user.click(screen.getByRole('button', { name: /^Salary/ })) // any action that loads data

  // The whole chain runs by itself:
  expect(await screen.findByText('Your session expired. Please log in again.')).toBeInTheDocument()
  expect(refreshCalls).toBe(2) // startup + ONE failed attempt (no loop)

  // Log in again → returned to the same list, search and sort included.
  sessionAlive = true
  await user.type(screen.getByLabelText('Email'), 'user@example.com')
  await user.type(screen.getByLabelText('Password'), 'User@123')
  await user.click(screen.getByRole('button', { name: 'Log in' }))

  expect(await screen.findByText('2 employees')).toBeInTheDocument()
  expect(screen.getByLabelText('Search')).toHaveValue('patel')
  expect(screen.getByRole('columnheader', { name: /Salary/ })).toHaveAttribute('aria-sort', 'ascending')
})
