// The employee manager: list (pagination, search, sort, states), delete, create, edit.

import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { delay, http, HttpResponse } from 'msw'
import { describe, expect, test, vi } from 'vitest'
import { renderApp } from '../test/renderApp'
import { adminUser, employees, loggedInAs, normalUser, server } from '../test/server'

// All rows of the table except the header row
const bodyRows = (table: HTMLElement) => within(table).getAllByRole('row').slice(1)

describe('employee list', () => {
  test('loads page 1 from the server, then page 2', async () => {
    loggedInAs(normalUser)
    const user = userEvent.setup()
    renderApp('/employees')

    expect(await screen.findByText('Loading employees…')).toBeInTheDocument() // LOADING state
    const table = await screen.findByRole('table')
    expect(bodyRows(table)).toHaveLength(10)
    expect(screen.getByText('12 employees')).toBeInTheDocument()
    expect(screen.getByText('Page 1 of 2')).toBeInTheDocument()
    const priya = within(table).getByText('Priya Patel').closest('tr')!
    expect(within(priya).getByText('+91 98765 10001')).toBeInTheDocument() // phone column
    expect(within(priya).getByText('On leave')).toBeInTheDocument() // status column
    expect(screen.getByRole('button', { name: '← Previous' })).toBeDisabled()

    await user.click(screen.getByRole('button', { name: 'Next →' }))

    expect(await screen.findByText('Page 2 of 2')).toBeInTheDocument()
    expect(bodyRows(screen.getByRole('table'))).toHaveLength(2)
    expect(screen.getByRole('button', { name: 'Next →' })).toBeDisabled() // last page

    await user.click(screen.getByRole('button', { name: '← Previous' }))
    expect(await screen.findByText('Page 1 of 2')).toBeInTheDocument()
  })

  test('search goes to the server, resets to page 1, and shows an EMPTY state', async () => {
    loggedInAs(normalUser)
    const user = userEvent.setup()
    renderApp('/employees?page=2')
    await screen.findByText('Page 2 of 2')

    await user.type(screen.getByLabelText('Search'), 'patel')
    expect(await screen.findByText('2 employees')).toBeInTheDocument() // Priya Patel, Meera Patel
    expect(screen.getByText('Page 1 of 1')).toBeInTheDocument()

    await user.clear(screen.getByLabelText('Search'))
    await user.type(screen.getByLabelText('Search'), 'zzz')
    expect(await screen.findByText('No employees match "zzz".')).toBeInTheDocument()
  })

  test('clicking a column header sorts by it; clicking again flips the order', async () => {
    loggedInAs(normalUser)
    const user = userEvent.setup()
    renderApp('/employees')
    await screen.findByRole('table')

    await user.click(screen.getByRole('button', { name: /^Salary/ })) // ascending
    await user.click(screen.getByRole('button', { name: /^Salary/ })) // descending

    await waitFor(() => expect(bodyRows(screen.getByRole('table'))[0]).toHaveTextContent('Meera Patel'))
    expect(screen.getByRole('columnheader', { name: /Salary/ })).toHaveAttribute('aria-sort', 'descending')
  })

  test('shows an ERROR state with a working "Try again" button', async () => {
    let failNext = true
    server.use(
      http.get('/api/employees', () => {
        if (!failNext) return undefined // undefined = "not me", fall through to the normal handler
        failNext = false
        return HttpResponse.json({ message: 'Database is down' }, { status: 500 })
      }),
    )
    loggedInAs(normalUser)
    const user = userEvent.setup()
    renderApp('/employees')

    expect(await screen.findByRole('alert')).toHaveTextContent('Could not load employees: Database is down')
    await user.click(screen.getByRole('button', { name: 'Try again' }))
    expect(await screen.findByRole('table')).toBeInTheDocument()
  })
})

describe('delete', () => {
  test('OPTIMISTIC: the row disappears before the server even answers', async () => {
    vi.spyOn(window, 'confirm').mockReturnValue(true) // click "OK" in the confirm dialog
    loggedInAs(adminUser)
    const user = userEvent.setup()
    renderApp('/employees')

    await user.click(await screen.findByRole('button', { name: 'Delete Aarav Sharma' }))

    expect(window.confirm).toHaveBeenCalledWith('Delete Aarav Sharma? This cannot be undone.')
    // The server takes 50ms, but the row is ALREADY gone:
    expect(screen.queryByText('Aarav Sharma')).not.toBeInTheDocument()
    expect(screen.getByText('11 employees')).toBeInTheDocument()

    // ...and once the server answers, it really is deleted there too.
    await waitFor(() => expect(employees.some((e) => e.name === 'Aarav Sharma')).toBe(false))
    expect(screen.queryByText('Aarav Sharma')).not.toBeInTheDocument()
  })

  test('ROLLBACK: if the server refuses, the row comes back with a message', async () => {
    server.use(
      http.delete('/api/employees/:id', async () => {
        await delay(50)
        return HttpResponse.json({ message: 'Database is down' }, { status: 500 })
      }),
    )
    vi.spyOn(window, 'confirm').mockReturnValue(true)
    loggedInAs(adminUser)
    const user = userEvent.setup()
    renderApp('/employees')

    await user.click(await screen.findByRole('button', { name: 'Delete Aarav Sharma' }))
    expect(screen.queryByText('Aarav Sharma')).not.toBeInTheDocument() // optimistic

    expect(await screen.findByText('Aarav Sharma')).toBeInTheDocument() // rolled back
    expect(screen.getByRole('alert')).toHaveTextContent(
      'Could not delete Aarav Sharma: Database is down. The row was restored.',
    )
    expect(screen.getByText('12 employees')).toBeInTheDocument()
  })

  test('pressing "Cancel" in the confirm dialog deletes nothing', async () => {
    vi.spyOn(window, 'confirm').mockReturnValue(false)
    loggedInAs(adminUser)
    const user = userEvent.setup()
    renderApp('/employees')

    await user.click(await screen.findByRole('button', { name: 'Delete Aarav Sharma' }))
    expect(screen.getByText('Aarav Sharma')).toBeInTheDocument()
    expect(employees).toHaveLength(12)
  })

  test('user role: no Delete buttons are rendered', async () => {
    loggedInAs(normalUser)
    renderApp('/employees')
    await screen.findByRole('table')
    expect(screen.queryAllByRole('button', { name: /^Delete/ })).toHaveLength(0)
  })
})

describe('create and edit', () => {
  test('shows inline errors when submitting an empty form', async () => {
    loggedInAs(adminUser)
    const user = userEvent.setup()
    renderApp('/employees/new')

    await user.click(await screen.findByRole('button', { name: 'Create employee' }))

    expect(await screen.findByText('Name must be at least 2 characters')).toBeInTheDocument()
    expect(screen.getByText('Phone is required')).toBeInTheDocument()
    expect(screen.getByText('Choose a department')).toBeInTheDocument()
    expect(screen.getByText('Salary must be more than 0')).toBeInTheDocument()
    expect(screen.getByText('Choose a hire date')).toBeInTheDocument()
  })

  async function fillEmployeeForm(user: ReturnType<typeof userEvent.setup>, email: string) {
    await user.type(await screen.findByLabelText('Name'), 'Aaa Tester')
    await user.type(screen.getByLabelText('Email'), email)
    await user.type(screen.getByLabelText('Phone'), '+91 99999 88888')
    await user.selectOptions(screen.getByLabelText('Department'), 'Finance')
    await user.type(screen.getByLabelText('Position'), 'Lead')
    await user.type(screen.getByLabelText('Salary (₹ per month)'), '75000')
    await user.type(screen.getByLabelText('Hire date'), '2024-05-01')
    await user.selectOptions(screen.getByLabelText('Status'), 'On leave')
    await user.click(screen.getByRole('button', { name: 'Create employee' }))
  }

  test('creates an employee and returns to the list', async () => {
    loggedInAs(adminUser)
    const user = userEvent.setup()
    renderApp('/employees/new')

    await fillEmployeeForm(user, 'aaa@company.com')

    expect(await screen.findByRole('heading', { name: 'Employees' })).toBeInTheDocument()
    expect(await screen.findByText('Aaa Tester')).toBeInTheDocument() // first by name
    expect(screen.getByText('13 employees')).toBeInTheDocument()

    const row = screen.getByText('Aaa Tester').closest('tr')!
    expect(within(row).getByText('+91 99999 88888')).toBeInTheDocument()
    expect(within(row).getByText('On leave')).toBeInTheDocument()
    expect(employees.find((e) => e.name === 'Aaa Tester')).toMatchObject({
      phone: '+91 99999 88888', status: 'On leave', salary: 75000, // salary arrived as a NUMBER
    })
  })

  test('phone is validated on blur: digits only, 10 to 15 of them', async () => {
    loggedInAs(adminUser)
    const user = userEvent.setup()
    renderApp('/employees/new')

    const phone = await screen.findByLabelText('Phone')
    await user.type(phone, '12345')
    await user.tab() // leave the field → validate
    expect(await screen.findByText('Phone must have 10 to 15 digits')).toBeInTheDocument()
    expect(phone).toHaveAttribute('aria-invalid', 'true')

    await user.clear(phone)
    await user.type(phone, 'call me')
    expect(await screen.findByText('Use only digits, spaces, dashes and an optional +')).toBeInTheDocument()

    await user.clear(phone)
    await user.type(phone, '+91 98765 43210')
    await waitFor(() => expect(phone).not.toHaveAttribute('aria-invalid'))
  })

  test('a duplicate email from the server shows under the email field', async () => {
    loggedInAs(adminUser)
    const user = userEvent.setup()
    renderApp('/employees/new')

    await fillEmployeeForm(user, 'priya.patel@company.com')

    await screen.findByRole('alert')
    expect(screen.getByLabelText('Email')).toHaveAccessibleDescription('An employee with this email already exists')
  })

  test('edit: the form is pre-filled, and saving updates the list', async () => {
    loggedInAs(adminUser)
    const user = userEvent.setup()
    renderApp('/employees/2/edit')

    expect(await screen.findByLabelText('Name')).toHaveValue('Priya Patel')
    const salary = screen.getByLabelText('Salary (₹ per month)')
    await user.clear(salary)
    await user.type(salary, '99999')
    await user.click(screen.getByRole('button', { name: 'Save changes' }))

    expect(await screen.findByRole('heading', { name: 'Employees' })).toBeInTheDocument()
    expect(await screen.findByText('₹99,999')).toBeInTheDocument()
  })

  test('edit: an id that does not exist shows an error', async () => {
    loggedInAs(adminUser)
    renderApp('/employees/999/edit')
    expect(await screen.findByRole('heading', { name: 'Could not load employee #999' })).toBeInTheDocument()
    expect(screen.getByText('Employee not found')).toBeInTheDocument()
  })
})
