import type { ReactNode } from 'react'
import { hasPermission, type Permission } from './permissions'
import { useAuth } from './useAuth'

// Draws its children ONLY if the logged-in user has the permission.
//   <Can permission="employee:delete"><button>Delete</button></Can>
// For a normal user the button is NOT RENDERED at all. It isn't hidden with
// CSS; it simply doesn't exist in the page (spec requirement 2).
export default function Can({ permission, children }: { permission: Permission; children: ReactNode }) {
  const { user } = useAuth()
  return hasPermission(user, permission) ? <>{children}</> : null
}
