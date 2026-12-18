import { Navigate, Route, Routes } from 'react-router-dom'
import ProtectedRoute from './auth/ProtectedRoute'
import { useAuth } from './auth/useAuth'
import AppLayout from './layouts/AppLayout'
import EmployeeFormPage from './pages/EmployeeFormPage'
import EmployeesPage from './pages/EmployeesPage'
import LoginPage from './pages/LoginPage'
import NotFoundPage from './pages/NotFoundPage'
import SignupPage from './pages/SignupPage'

// The map of the whole app: "this URL shows that page".
export default function App() {
  const { status } = useAuth()

  // Just after a reload we don't know yet if you're logged in (the startup
  // refresh is still running). Show a short loading screen instead of
  // flashing the login page at someone who IS logged in.
  if (status === 'loading') {
    return (
      <p className="splash" role="status">
        <span className="spinner" aria-hidden="true" />
        Loading…
      </p>
    )
  }

  return (
    <Routes>
      {/* "/" on its own just sends you to the employee list */}
      <Route path="/" element={<Navigate to="/employees" replace />} />

      {/* PUBLIC: anyone can open these */}
      <Route path="/login" element={<LoginPage />} />
      <Route path="/signup" element={<SignupPage />} />

      {/* PROTECTED: every route inside needs a logged-in user. One guard, many pages. */}
      <Route element={<ProtectedRoute />}>
        <Route element={<AppLayout />}>
          <Route path="/employees" element={<EmployeesPage />} />

          {/* The SAME guard, now also checking a permission → admins only */}
          <Route element={<ProtectedRoute permission="employee:create" />}>
            <Route path="/employees/new" element={<EmployeeFormPage />} />
          </Route>
          <Route element={<ProtectedRoute permission="employee:update" />}>
            <Route path="/employees/:id/edit" element={<EmployeeFormPage />} />
          </Route>
        </Route>
      </Route>

      {/* "*" matches anything not listed above */}
      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  )
}
