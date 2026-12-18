import { z } from 'zod'
import { DEPARTMENTS, STATUSES } from './departments'

// Same rules as the server's employeeSchema (server/src/validation.ts).

// Phone: digits, spaces and dashes, an optional leading +, and 10 to 15 digits in total.
// "+91 98765 43210" ✅   "98765-43210" ✅   "12345" ❌   "call me" ❌
const phoneRule = z
  .string()
  .trim()
  .min(1, 'Phone is required')
  .regex(/^\+?[0-9][0-9\s-]*$/, 'Use only digits, spaces, dashes and an optional +')
  .refine((value) => {
    const digits = value.replace(/\D/g, '').length
    return digits >= 10 && digits <= 15
  }, 'Phone must have 10 to 15 digits')

// A dropdown holds plain text ("" until something is chosen), so check it against its list.
const oneOf = (options: readonly string[], message: string) =>
  z.string().refine((value) => options.includes(value), message)

export const employeeSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters'),
  email: z.string().trim().min(1, 'Email is required').pipe(z.email('Enter a valid email')),
  phone: phoneRule,
  department: oneOf(DEPARTMENTS, 'Choose a department'),
  position: z.string().trim().min(2, 'Position is required'),
  // The input gives text; z.coerce turns "50000" into 50000 ("" becomes 0, caught by positive()).
  salary: z.coerce.number<string>('Salary must be a number').positive('Salary must be more than 0'),
  hireDate: z.iso.date('Choose a hire date'),
  status: oneOf(STATUSES, 'Choose a status'),
})

export type EmployeeFormInput = z.input<typeof employeeSchema> // what the form holds (salary as text)
export type EmployeeFormValues = z.output<typeof employeeSchema> // what we send (salary as number)
