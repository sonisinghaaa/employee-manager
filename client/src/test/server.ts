// A fake API for tests (MSW). It behaves like our Express server for the
// cases tests need. A test can override any route with server.use(...).

import { delay, http, HttpResponse } from 'msw'
import { setupServer } from 'msw/node'

export const adminUser = { id: 'u1', name: 'Admin', email: 'admin@example.com', role: 'admin' } as const
export const normalUser = { id: 'u2', name: 'Normal User', email: 'user@example.com', role: 'user' } as const

const accounts = [
  { ...adminUser, password: 'Admin@123' },
  { ...normalUser, password: 'User@123' },
]

// ─── A small fake employee table (12 rows → 2 pages of 10) ──────────
type FakeEmployee = {
  id: string; name: string; email: string; phone: string; department: string
  position: string; salary: number; hireDate: string; status: string
}
const NAMES = ['Aarav Sharma', 'Priya Patel', 'Rohan Gupta', 'Ananya Iyer', 'Vikram Reddy', 'Sneha Nair',
  'Arjun Singh', 'Kavya Mehta', 'Rahul Joshi', 'Isha Kapoor', 'Karan Sharma', 'Meera Patel']
const seedEmployees = (): FakeEmployee[] =>
  NAMES.map((name, i) => ({
    id: String(i + 1),
    name,
    email: `${name.toLowerCase().replace(' ', '.')}@company.com`,
    phone: `+91 98765 ${String(10000 + i)}`,
    department: ['Engineering', 'Sales', 'HR'][i % 3],
    position: 'Associate',
    salary: 40000 + i * 5000, // Meera Patel (id 12) earns the most: 95000
    hireDate: `2020-01-${String(i + 1).padStart(2, '0')}`,
    status: i === 1 ? 'On leave' : 'Active', // Priya Patel is on leave
  }))

export let employees = seedEmployees()
export function resetEmployees() {
  employees = seedEmployees()
}

export const handlers = [
  http.get('/api/employees', ({ request }) => {
    const url = new URL(request.url)
    const page = Number(url.searchParams.get('page') ?? 1)
    const limit = Number(url.searchParams.get('limit') ?? 10)
    const search = (url.searchParams.get('search') ?? '').toLowerCase()
    const sortBy = (url.searchParams.get('sortBy') ?? 'name') as keyof FakeEmployee
    const direction = url.searchParams.get('order') === 'desc' ? -1 : 1

    const filtered = employees
      .filter((e) => [e.name, e.email, e.department].some((f) => f.toLowerCase().includes(search)))
      .sort((a, b) => (a[sortBy] > b[sortBy] ? 1 : a[sortBy] < b[sortBy] ? -1 : 0) * direction)
    const start = (page - 1) * limit
    return HttpResponse.json({
      data: filtered.slice(start, start + limit),
      page,
      limit,
      total: filtered.length,
      totalPages: Math.max(1, Math.ceil(filtered.length / limit)),
    })
  }),

  http.get('/api/employees/:id', ({ params }) => {
    const employee = employees.find((e) => e.id === params.id)
    return employee
      ? HttpResponse.json(employee)
      : HttpResponse.json({ message: 'Employee not found' }, { status: 404 })
  }),

  http.post('/api/employees', async ({ request }) => {
    const body = (await request.json()) as Omit<FakeEmployee, 'id'>
    if (employees.some((e) => e.email === body.email)) {
      return HttpResponse.json(
        { message: 'An employee with this email already exists', errors: { email: 'An employee with this email already exists' } },
        { status: 409 },
      )
    }
    const employee = { id: String(employees.length + 100), ...body }
    employees.push(employee)
    return HttpResponse.json(employee, { status: 201 })
  }),

  http.put('/api/employees/:id', async ({ params, request }) => {
    const body = (await request.json()) as Omit<FakeEmployee, 'id'>
    const index = employees.findIndex((e) => e.id === params.id)
    if (index === -1) return HttpResponse.json({ message: 'Employee not found' }, { status: 404 })
    employees[index] = { id: String(params.id), ...body }
    return HttpResponse.json(employees[index])
  }),

  http.delete('/api/employees/:id', async ({ params }) => {
    await delay(50) // slow on purpose: lets a test see the row vanish BEFORE the server answers
    employees = employees.filter((e) => e.id !== params.id)
    return new HttpResponse(null, { status: 204 })
  }),

  // By default nobody is logged in: the startup refresh fails.
  http.post('/api/auth/refresh', () =>
    HttpResponse.json({ message: 'Your session has expired. Please log in again.' }, { status: 401 }),
  ),

  http.post('/api/auth/login', async ({ request }) => {
    const { email, password } = (await request.json()) as { email: string; password: string }
    await delay(20) // a little wait, so tests can see the "submitting" state
    const account = accounts.find((a) => a.email === email && a.password === password)
    if (!account) {
      return HttpResponse.json({ message: 'Invalid email or password' }, { status: 401 })
    }
    const { password: _password, ...user } = account
    return HttpResponse.json({ accessToken: `token-for-${user.id}`, user })
  }),

  http.post('/api/auth/signup', async ({ request }) => {
    const { name, email } = (await request.json()) as { name: string; email: string }
    if (accounts.some((a) => a.email === email)) {
      return HttpResponse.json(
        {
          message: 'An account with this email already exists',
          errors: { email: 'An account with this email already exists' },
        },
        { status: 409 },
      )
    }
    return HttpResponse.json(
      { accessToken: 'token-for-new', user: { id: 'u9', name, email, role: 'user' } },
      { status: 201 },
    )
  }),

  http.post('/api/auth/logout', () => new HttpResponse(null, { status: 204 })),
]

export const server = setupServer(...handlers)

// Helper: make the startup refresh succeed, i.e. "this browser has a valid cookie".
export function loggedInAs(user: typeof adminUser | typeof normalUser) {
  server.use(
    http.post('/api/auth/refresh', () =>
      HttpResponse.json({ accessToken: `token-for-${user.id}`, user }),
    ),
  )
}
