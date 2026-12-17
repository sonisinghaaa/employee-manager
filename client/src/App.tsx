import { useEffect, useState } from 'react'

// Temporary page: it only proves the client can reach the server through the proxy.
// We replace it with real routes in Phase 3.
export default function App() {
  const [status, setStatus] = useState('checking...')

  useEffect(() => {
    fetch('/api/health')
      .then((res) => res.json())
      .then((data: { status: string }) => setStatus(data.status))
      .catch(() => setStatus('server not reachable'))
  }, [])

  return (
    <main>
      <h1>Employee Manager</h1>
      <p>Server status: {status}</p>
    </main>
  )
}
