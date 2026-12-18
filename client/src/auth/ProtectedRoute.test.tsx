// Protected routes and role-based UI (spec requirement 2).

import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, test } from 'vitest'
import { renderApp } from '../test/renderApp'
import { adminUser, loggedInAs, normalUser } from '../test/server'
import { hasPermission } from './permissions'

describe('route guard', () => {
  test('logged out → sent to login → returned to the requested URL', async () => {
    const user = userEvent.setup()
    renderApp('/employees/5/edit') // nobody logged in (default fake server)

    expect(await screen.findByRole('heading', { name: 'Log in' })).toBeInTheDocument()

    await user.type(screen.getByLabelText('Email'), 'admin@example.com')
    await user.type(screen.getByLabelText('Password'), 'Admin@123')
    await user.click(screen.getByRole('button', { name: 'Log in' }))

    expect(await screen.findByRole('heading', { name: 'Edit employee #5' })).toBeInTheDocument()
  })

  test('normal user on an admin-only route sees Forbidden', async () => {
    loggedInAs(normalUser)
    renderApp('/employees/new')
    expect(await screen.findByRole('heading', { name: '403: Forbidden' })).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Add employee' })).not.toBeInTheDocument()
  })

  test('an unknown URL shows the 404 page', async () => {
    renderApp('/no-such-page')
    expect(await screen.findByRole('heading', { name: '404: Page not found' })).toBeInTheDocument()
    expect(screen.getByText('/no-such-page')).toBeInTheDocument()
  })

  test('admin can open the admin-only route', async () => {
    loggedInAs(adminUser)
    renderApp('/employees/new')
    expect(await screen.findByRole('heading', { name: 'Add employee' })).toBeInTheDocument()
  })
})

describe('role-based UI', () => {
  test('user role: Create and Edit controls are NOT rendered', async () => {
    loggedInAs(normalUser)
    renderApp('/employees')
    const table = await screen.findByRole('table')

    // queryBy... returns null instead of throwing, which is how you check something is absent
    expect(screen.queryByRole('link', { name: 'Add employee' })).not.toBeInTheDocument()
    expect(within(table).queryAllByRole('link', { name: /^Edit/ })).toHaveLength(0)
  })

  test('admin role: Create and Edit controls are rendered', async () => {
    loggedInAs(adminUser)
    renderApp('/employees')
    const table = await screen.findByRole('table')

    expect(screen.getByRole('link', { name: 'Add employee' })).toBeInTheDocument()
    expect(within(table).getAllByRole('link', { name: /^Edit/ }).length).toBeGreaterThan(0)
  })
})

describe('permission map', () => {
  test('admin can do everything, user can only read, nobody logged in can do nothing', () => {
    expect(hasPermission(adminUser, 'employee:delete')).toBe(true)
    expect(hasPermission(normalUser, 'employee:read')).toBe(true)
    expect(hasPermission(normalUser, 'employee:delete')).toBe(false)
    expect(hasPermission(null, 'employee:read')).toBe(false)
  })
})
