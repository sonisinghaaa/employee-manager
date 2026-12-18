import { Link, useLocation } from 'react-router-dom'

export default function NotFoundPage() {
  const location = useLocation() // information about the current URL

  return (
    <main className="page">
      <section className="card empty-state">
        <p className="big-code" aria-hidden="true">🧭</p>
        <h1>404: Page not found</h1>
        <p>
          Nothing lives at <code>{location.pathname}</code>.
        </p>
        <Link to="/employees" className="button button-primary">Go to the employee list</Link>
      </section>
    </main>
  )
}
