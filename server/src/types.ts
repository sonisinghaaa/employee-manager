// The "shapes" of our data. TypeScript checks we always use them correctly.

export type Role = 'admin' | 'user'

// A user account as stored in our fake database.
export interface User {
  id: string
  name: string
  email: string
  passwordHash: string // never the real password
  role: Role
}

// What we're allowed to send to the browser: everything EXCEPT the hash.
export type PublicUser = Omit<User, 'passwordHash'>

export interface Employee {
  id: string
  name: string
  email: string
  phone: string // "+91 98765 43210"
  department: string // one of DEPARTMENTS (db.ts)
  position: string
  salary: number
  hireDate: string // "2024-03-15"
  status: string // one of STATUSES (db.ts): "Active" | "On leave" | "Inactive"
}

// What `authenticate` attaches to the request once the token is valid.
export interface AuthUser {
  id: string
  role: Role
}

// Teach Express that `req.user` can exist. Without this, TypeScript would
// complain "Property 'user' does not exist on type 'Request'".
declare global {
  namespace Express {
    interface Request {
      user?: AuthUser
    }
  }
}
