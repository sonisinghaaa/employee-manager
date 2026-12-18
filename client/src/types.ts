// The same shapes the server uses (server/src/types.ts), as seen by the browser.

export type Role = 'admin' | 'user'

export interface User {
  id: string
  name: string
  email: string
  role: Role
}

export interface Employee {
  id: string
  name: string
  email: string
  phone: string
  department: string
  position: string
  salary: number
  hireDate: string
  status: string // "Active" | "On leave" | "Inactive"
}
