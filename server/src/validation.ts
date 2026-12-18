// Rules for incoming data, written with zod.
// Rule of thumb: NEVER trust data from the browser. The frontend checks too
// (for a nicer experience), but anyone can skip the frontend and call the API.

import type { Response } from 'express'
import { z } from 'zod'
import { DEPARTMENTS, STATUSES } from './db.js'

export const passwordRule = z
  .string()
  .min(8, 'Password must be at least 8 characters')
  .regex(/[A-Z]/, 'Password needs an uppercase letter')
  .regex(/[a-z]/, 'Password needs a lowercase letter')
  .regex(/[0-9]/, 'Password needs a number')
  .regex(/[^A-Za-z0-9]/, 'Password needs a special character')

export const signupSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters'),
  email: z.email('Enter a valid email').trim().toLowerCase(),
  password: passwordRule,
})

export const loginSchema = z.object({
  email: z.email('Enter a valid email').trim().toLowerCase(),
  password: z.string().min(1, 'Password is required'),
})

// Phone: digits, spaces and dashes, an optional leading +, and 10 to 15 digits in total.
// "+91 98765 43210" ✅   "98765-43210" ✅   "12345" ❌   "call me" ❌
export const phoneRule = z
  .string()
  .trim()
  .min(1, 'Phone is required')
  .regex(/^\+?[0-9][0-9\s-]*$/, 'Use only digits, spaces, dashes and an optional +')
  .refine((value) => {
    const digits = value.replace(/\D/g, '').length
    return digits >= 10 && digits <= 15
  }, 'Phone must have 10 to 15 digits')

export const employeeSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters'),
  email: z.email('Enter a valid email').trim().toLowerCase(),
  phone: phoneRule,
  department: z.enum(DEPARTMENTS, 'Choose a department'),
  position: z.string().trim().min(2, 'Position is required'),
  salary: z.number('Salary must be a number').positive('Salary must be more than 0'),
  hireDate: z.iso.date('Use the format YYYY-MM-DD'),
  status: z.enum(STATUSES, 'Choose a status'),
})

// Query string for the list page: /api/employees?page=2&limit=10&search=ann&sortBy=salary&order=desc
// Everything in a URL is text, so z.coerce turns "2" into the number 2.
export const listQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(10),
  search: z.string().trim().default(''),
  sortBy: z
    .enum(['name', 'email', 'phone', 'department', 'position', 'salary', 'hireDate', 'status'])
    .default('name'),
  order: z.enum(['asc', 'desc']).default('asc'),
})

// Checks `data` against `schema`.
// ✅ valid   → returns the cleaned data
// ❌ invalid → replies 400 with an error per field, e.g. { email: "Enter a valid email" },
//              and returns null so the route can stop.
export function validate<T>(schema: z.ZodType<T>, data: unknown, res: Response): T | null {
  const result = schema.safeParse(data)
  if (result.success) return result.data

  const errors: Record<string, string> = {}
  for (const issue of result.error.issues) {
    const field = issue.path.join('.') || 'form'
    errors[field] ??= issue.message // keep the first message per field
  }
  res.status(400).json({ message: 'Please fix the highlighted fields', errors })
  return null
}
