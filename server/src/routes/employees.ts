// /api/employees/... : read for everyone logged in, write for admins only.

import { Router } from 'express'
import { employees, newEmployeeId } from '../db.js'
import { authenticate, authorize } from '../middleware/auth.js'
import type { Employee } from '../types.js'
import { employeeSchema, listQuerySchema, validate } from '../validation.js'

export const employeesRouter = Router()

// Every route in this file needs a logged-in user. One line protects them all.
employeesRouter.use(authenticate)

// ─── GET /api/employees?page=1&limit=10&search=&sortBy=name&order=asc
employeesRouter.get('/', (req, res) => {
  const q = validate(listQuerySchema, req.query, res)
  if (!q) return

  // 1. SEARCH: keep rows where name, email or department contains the text.
  const term = q.search.toLowerCase()
  const filtered = employees.filter((e) =>
    [e.name, e.email, e.department].some((field) => field.toLowerCase().includes(term)),
  )

  // 2. SORT: compare numbers as numbers and text as text.
  const direction = q.order === 'asc' ? 1 : -1
  const sorted = [...filtered].sort((a, b) => {
    const x = a[q.sortBy]
    const y = b[q.sortBy]
    const result = typeof x === 'number' && typeof y === 'number'
      ? x - y
      : String(x).localeCompare(String(y))
    return result * direction
  })

  // 3. PAGINATE: page 2 with limit 10 → rows 10..19.
  const start = (q.page - 1) * q.limit
  res.json({
    data: sorted.slice(start, start + q.limit),
    page: q.page,
    limit: q.limit,
    total: filtered.length,
    totalPages: Math.max(1, Math.ceil(filtered.length / q.limit)),
  })
})

// ─── GET /api/employees/:id ────────────────────────────────────────
employeesRouter.get('/:id', (req, res) => {
  const employee = employees.find((e) => e.id === req.params.id)
  if (!employee) return res.status(404).json({ message: 'Employee not found' })
  res.json(employee)
})

// ─── Admin only from here: authorize('admin') runs before each route ─

employeesRouter.post('/', authorize('admin'), (req, res) => {
  const data = validate(employeeSchema, req.body, res)
  if (!data) return
  if (employees.some((e) => e.email === data.email)) {
    return res.status(409).json({
      message: 'An employee with this email already exists',
      errors: { email: 'An employee with this email already exists' },
    })
  }
  const employee: Employee = { id: newEmployeeId(), ...data }
  employees.push(employee)
  res.status(201).json(employee)
})

employeesRouter.put('/:id', authorize('admin'), (req, res) => {
  const index = employees.findIndex((e) => e.id === req.params.id)
  if (index === -1) return res.status(404).json({ message: 'Employee not found' })

  const data = validate(employeeSchema, req.body, res)
  if (!data) return
  if (employees.some((e) => e.email === data.email && e.id !== req.params.id)) {
    return res.status(409).json({
      message: 'An employee with this email already exists',
      errors: { email: 'An employee with this email already exists' },
    })
  }
  employees[index] = { id: String(req.params.id), ...data }
  res.json(employees[index])
})

employeesRouter.delete('/:id', authorize('admin'), (req, res) => {
  const index = employees.findIndex((e) => e.id === req.params.id)
  if (index === -1) return res.status(404).json({ message: 'Employee not found' })
  employees.splice(index, 1)
  res.status(204).end()
})
