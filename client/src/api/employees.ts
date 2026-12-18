// The employee endpoints, as plain functions (same idea as api/auth.ts).

import type { Employee } from '../types'
import { api } from './client'

export const SORT_FIELDS = ['name', 'email', 'phone', 'department', 'position', 'salary', 'hireDate', 'status'] as const
export type SortField = (typeof SORT_FIELDS)[number] // 'name' | 'email' | ...
export type SortOrder = 'asc' | 'desc'

export interface ListParams {
  page: number
  limit: number
  search: string
  sortBy: SortField
  order: SortOrder
}

// What GET /api/employees returns (see server/src/routes/employees.ts)
export interface EmployeePage {
  data: Employee[]
  page: number
  limit: number
  total: number
  totalPages: number
}

// Everything except the id: what we send when creating or editing.
export type EmployeeInput = Omit<Employee, 'id'>

export async function fetchEmployees(params: ListParams): Promise<EmployeePage> {
  // axios turns `params` into ?page=1&limit=10&search=...
  const { data } = await api.get<EmployeePage>('/employees', { params })
  return data
}

export async function fetchEmployee(id: string): Promise<Employee> {
  const { data } = await api.get<Employee>(`/employees/${id}`)
  return data
}

export async function createEmployee(input: EmployeeInput): Promise<Employee> {
  const { data } = await api.post<Employee>('/employees', input)
  return data
}

export async function updateEmployee(id: string, input: EmployeeInput): Promise<Employee> {
  const { data } = await api.put<Employee>(`/employees/${id}`, input)
  return data
}

export async function deleteEmployee(id: string): Promise<void> {
  await api.delete(`/employees/${id}`)
}
