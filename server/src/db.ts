// Our "database": plain arrays and a Map that live in memory.
// Restarting the server resets everything to the seed data below.
// A real app would use PostgreSQL or MongoDB, but the ideas are the same.

import bcrypt from 'bcryptjs'
import type { Employee, User } from './types.js'

// ─── Users ──────────────────────────────────────────────────────────
// hashSync = hash right now, while the server starts (only 2 users, so it's quick).
export const users: User[] = [
  {
    id: 'u1',
    name: 'Admin',
    email: 'admin@example.com',
    passwordHash: bcrypt.hashSync('Admin@123', 10),
    role: 'admin',
  },
  {
    id: 'u2',
    name: 'Normal User',
    email: 'user@example.com',
    passwordHash: bcrypt.hashSync('User@123', 10),
    role: 'user',
  },
]

// ─── Refresh tokens (the counter's list of valid membership cards) ─
// key = the token's unique id (jti), value = whose it is and when it dies.
// Logout and rotation DELETE entries from here. That is "revoking".
export const refreshTokens = new Map<string, { userId: string; expiresAt: number }>()

// ─── Employees: 25 seeded rows ─────────────────────────────────────
export const DEPARTMENTS = ['Engineering', 'Sales', 'Marketing', 'HR', 'Finance', 'Support'] as const
export const STATUSES = ['Active', 'On leave', 'Inactive'] as const

const FIRST = ['Aarav', 'Priya', 'Rohan', 'Ananya', 'Vikram', 'Sneha', 'Arjun', 'Kavya', 'Rahul',
  'Isha', 'Karan', 'Meera', 'Aditya', 'Pooja', 'Nikhil', 'Riya', 'Siddharth', 'Neha', 'Varun',
  'Tanvi', 'Manish', 'Divya', 'Harsh', 'Shreya', 'Kunal']
const LAST = ['Sharma', 'Patel', 'Gupta', 'Iyer', 'Reddy', 'Nair', 'Singh', 'Mehta', 'Joshi', 'Kapoor']
const POSITIONS = ['Associate', 'Senior Associate', 'Lead', 'Manager']

const pad = (n: number) => String(n).padStart(2, '0') // 3 → "03"

export const employees: Employee[] = FIRST.map((first, i) => {
  const last = LAST[i % LAST.length]
  const mobile = String(9876500000 + i * 1371) // 10 digits, different for everyone
  return {
    id: String(i + 1),
    name: `${first} ${last}`,
    email: `${first}.${last}@company.com`.toLowerCase(),
    phone: `+91 ${mobile.slice(0, 5)} ${mobile.slice(5)}`, // "+91 98765 00000"
    department: DEPARTMENTS[i % DEPARTMENTS.length],
    position: POSITIONS[i % POSITIONS.length],
    salary: 40000 + ((i * 7919) % 90) * 1000, // "random-looking" but the same every restart
    // Built as plain text on purpose. new Date(...).toISOString() converts to UTC,
    // so in India (UTC+5:30) midnight on 1 Jan became "2017-12-31".
    hireDate: `2018-${pad(i % 12 + 1)}-${pad(i % 27 + 1)}`,
    // Mostly Active, with a few On leave / Inactive so the badges show up
    status: i % 9 === 4 ? 'On leave' : i % 9 === 7 ? 'Inactive' : 'Active',
  }
})

// Simple id generator for new rows.
let nextEmployeeId = employees.length + 1
export const newEmployeeId = () => String(nextEmployeeId++)
let nextUserId = users.length + 1
export const newUserId = () => `u${nextUserId++}`
