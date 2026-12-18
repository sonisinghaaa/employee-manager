import { Link } from 'react-router-dom'

// The logo + app name. Used in the header and on the login/signup cards.
export default function Brand() {
  return (
    <Link to="/employees" className="brand">
      {/* aria-hidden: screen readers skip the "EM" letters and just read the name */}
      <span className="brand-logo" aria-hidden="true">EM</span>
      <span className="brand-name">Employee Manager</span>
    </Link>
  )
}
