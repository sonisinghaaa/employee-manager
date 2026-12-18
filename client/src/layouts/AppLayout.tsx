import { NavLink, Outlet } from 'react-router-dom'
import { useAuth } from '../auth/useAuth'
import Brand from '../components/Brand'

// The frame around every logged-in page: a header on top, the page below.
// It only appears inside <ProtectedRoute>, so a user is always logged in here.
export default function AppLayout() {
  const { user, logout } = useAuth() // read the logged-in user from Context

  return (
    <>
      <header className="app-header">
        <Brand />
        <nav>
          {/* NavLink = Link that knows if it's the current page (adds class "active") */}
          <NavLink to="/employees" end>Employees</NavLink>
        </nav>

        {user && (
          <div className="user-box">
            {/* The first letter of the name in a circle */}
            <span className="avatar" aria-hidden="true">{user.name.charAt(0).toUpperCase()}</span>
            <span className="user-name">{user.name}</span>
            <span className={`role-badge ${user.role}`}>{user.role}</span>
            <button type="button" onClick={logout}>Log out</button>
          </div>
        )}
      </header>

      <main className="page">
        {/* The matching child route (EmployeesPage, EmployeeFormPage, ...) is drawn HERE */}
        <Outlet />
      </main>
    </>
  )
}
