import { Link } from 'react-router-dom'

// Shown by <ProtectedRoute permission="..."> when a normal user opens an admin-only page.
// This is the browser-side "403": we know who you are, but you're not allowed here.
export default function ForbiddenPage() {
  return (
    <section className="card empty-state">
      <p className="big-code" aria-hidden="true">🔒</p>
      <h1>403: Forbidden</h1>
      <p>You don't have permission to view this page. Ask an admin if you need access.</p>
      <Link to="/employees" className="button button-primary">Go to the employee list</Link>
    </section>
  )
}
