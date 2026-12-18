// WHO can do WHAT, in one table.
// Components ask "may I delete?" instead of "is this an admin?". If tomorrow a
// "manager" role can edit but not delete, we only change this file.
// (The server enforces the same rules with authorize('admin'). This file is for the UI.)

import type { Role, User } from '../types'

export type Permission =
  | 'employee:read'
  | 'employee:create'
  | 'employee:update'
  | 'employee:delete'

const ROLE_PERMISSIONS: Record<Role, readonly Permission[]> = {
  admin: ['employee:read', 'employee:create', 'employee:update', 'employee:delete'],
  user: ['employee:read'],
}

export function hasPermission(user: User | null, permission: Permission): boolean {
  if (!user) return false
  return ROLE_PERMISSIONS[user.role].includes(permission)
}
