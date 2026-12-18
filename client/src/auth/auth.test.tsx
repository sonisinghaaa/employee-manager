// Login, signup, reload and logout, tested the way a USER sees them:
// find things by their label or role, type like a person, check what appears.

import { act, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { describe, expect, test } from 'vitest'
import { getAccessToken, notifySessionExpired } from '../api/tokenStore'
import { renderApp } from '../test/renderApp'
import { adminUser, loggedInAs, normalUser, server } from '../test/server'

describe('login', () => {
  test('shows inline errors on blur and on submit, linked to the inputs', async () => {
    const user = userEvent.setup()
    renderApp('/login')

    const email = await screen.findByLabelText('Email') // findBy = wait until it appears
    await user.type(email, 'not-an-email')
    await user.tab() // leave the field → "touched" → validate
    expect(await screen.findByText('Enter a valid email')).toBeInTheDocument()
    expect(email).toHaveAttribute('aria-invalid', 'true')
    expect(email).toHaveAccessibleDescription('Enter a valid email') // via aria-describedby

    await user.click(screen.getByRole('button', { name: 'Log in' }))
    expect(await screen.findByText('Password is required')).toBeInTheDocument()
  })

  test('disables submit while logging in, then redirects to /employees', async () => {
    const user = userEvent.setup()
    renderApp('/login')

    await user.type(await screen.findByLabelText('Email'), 'user@example.com')
    await user.type(screen.getByLabelText('Password'), 'User@123')
    await user.click(screen.getByRole('button', { name: 'Log in' }))

    expect(screen.getByRole('button', { name: 'Logging in…' })).toBeDisabled()
    expect(await screen.findByRole('heading', { name: 'Employees' })).toBeInTheDocument()
    expect(screen.getByText('Normal User')).toBeInTheDocument() // header shows who's logged in
    expect(getAccessToken()).toBe('token-for-u2') // token is in memory
  })

  test('shows the server error for a wrong password', async () => {
    const user = userEvent.setup()
    renderApp('/login')

    await user.type(await screen.findByLabelText('Email'), 'user@example.com')
    await user.type(screen.getByLabelText('Password'), 'wrong-password')
    await user.click(screen.getByRole('button', { name: 'Log in' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('Invalid email or password')
    expect(screen.getByRole('button', { name: 'Log in' })).toBeEnabled() // can try again
  })

  test('returns to the page originally requested', async () => {
    const user = userEvent.setup()
    renderApp('/login', { from: '/employees/7/edit' })

    await user.type(await screen.findByLabelText('Email'), 'admin@example.com')
    await user.type(screen.getByLabelText('Password'), 'Admin@123')
    await user.click(screen.getByRole('button', { name: 'Log in' }))

    expect(await screen.findByRole('heading', { name: 'Edit employee #7' })).toBeInTheDocument()
  })
})

describe('session', () => {
  test('a reload keeps you logged in (startup refresh from the cookie)', async () => {
    loggedInAs(normalUser) // the "browser" has a valid refresh cookie
    renderApp('/employees')

    expect(screen.getByText('Loading…')).toBeInTheDocument() // while asking the server
    expect(await screen.findByText('Normal User')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Log out' })).toBeInTheDocument()
  })

  test('logout calls the server, forgets the token and goes to /login', async () => {
    let logoutCalled = false
    server.use(
      http.post('/api/auth/logout', () => {
        logoutCalled = true
        return new HttpResponse(null, { status: 204 })
      }),
    )
    loggedInAs(normalUser)
    const user = userEvent.setup()
    renderApp('/employees')

    await user.click(await screen.findByRole('button', { name: 'Log out' }))

    expect(await screen.findByRole('heading', { name: 'Log in' })).toBeInTheDocument()
    expect(logoutCalled).toBe(true) // server revoked the refresh token
    expect(getAccessToken()).toBeNull()
    // You chose to leave, so the login page must NOT say "your session expired".
    expect(screen.queryByText(/session expired/i)).not.toBeInTheDocument()
  })

  test('session expired → login page explains why, then returns you to where you were', async () => {
    loggedInAs(adminUser) // the edit page is admin-only
    const user = userEvent.setup()
    renderApp('/employees/3/edit')
    await screen.findByText('Admin')

    // What the interceptor does when the refresh fails (tested in client.test.ts):
    act(() => notifySessionExpired())

    expect(await screen.findByText('Your session expired. Please log in again.')).toBeInTheDocument()

    await user.type(screen.getByLabelText('Email'), 'admin@example.com')
    await user.type(screen.getByLabelText('Password'), 'Admin@123')
    await user.click(screen.getByRole('button', { name: 'Log in' }))
    expect(await screen.findByRole('heading', { name: 'Edit employee #3' })).toBeInTheDocument()
  })
})

describe('signup', () => {
  async function fillSignup(values: { name: string; email: string; password: string; confirm: string }) {
    const user = userEvent.setup()
    await user.type(await screen.findByLabelText('Name'), values.name)
    await user.type(screen.getByLabelText('Email'), values.email)
    await user.type(screen.getByLabelText('Password'), values.password)
    await user.type(screen.getByLabelText('Confirm password'), values.confirm)
    await user.click(screen.getByRole('button', { name: 'Create account' }))
  }

  test('checks that the two passwords match', async () => {
    renderApp('/signup')
    await fillSignup({ name: 'Ann', email: 'ann@example.com', password: 'Strong@123', confirm: 'Strong@124' })
    expect(await screen.findByText('Passwords do not match')).toBeInTheDocument()
  })

  test('shows "email already exists" from the server under the email field', async () => {
    renderApp('/signup')
    await fillSignup({ name: 'Ann', email: 'user@example.com', password: 'Strong@123', confirm: 'Strong@123' })

    const email = screen.getByLabelText('Email')
    await screen.findByRole('alert')
    expect(email).toHaveAccessibleDescription('An account with this email already exists')
    expect(email).toHaveFocus() // cursor moved to the broken field
  })

  test('creates the account and logs you in', async () => {
    renderApp('/signup')
    await fillSignup({ name: 'Ann Lee', email: 'ann@example.com', password: 'Strong@123', confirm: 'Strong@123' })

    expect(await screen.findByRole('heading', { name: 'Employees' })).toBeInTheDocument()
    expect(screen.getByText('Ann Lee')).toBeInTheDocument()
  })
})
