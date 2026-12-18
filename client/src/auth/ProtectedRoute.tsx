// ════════════════════════════════════════════════════════════════════
//  THE reusable route guard (spec: "route protection is one reusable guard").
//
//   <Route element={<ProtectedRoute />}>                          any logged-in user
//   <Route element={<ProtectedRoute permission="employee:create" />}>   admins only
//
//   not logged in      → /login, remembering where you wanted to go
//   missing permission → Forbidden page (the URL stays the same)
//   allowed            → <Outlet /> draws the page inside
// ════════════════════════════════════════════════════════════════════

import { Navigate, Outlet, useLocation } from 'react-router-dom'
import ForbiddenPage from '../pages/ForbiddenPage'
import { hasPermission, type Permission } from './permissions'
import { useAuth } from './useAuth'

export default function ProtectedRoute({ permission }: { permission?: Permission }) {
  const { user, status } = useAuth()
  const location = useLocation()

  // 1. Who are you? (the browser-side "401")
  if (status !== 'authenticated') {
    return (
      <Navigate
        to="/login"
        replace
        // e.g. "/employees?page=2". LoginPage sends you back here afterwards.
        state={{ from: location.pathname + location.search }}
      />
    )
  }

  // 2. Are you allowed? (the browser-side "403")
  if (permission && !hasPermission(user, permission)) {
    return <ForbiddenPage />
  }

  // 3. Come in.
  return <Outlet />
}
