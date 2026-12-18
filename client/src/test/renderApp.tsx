import { QueryClientProvider } from '@tanstack/react-query'
import { render } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import App from '../App'
import AuthProvider from '../auth/AuthProvider'
import { createQueryClient } from '../queryClient'

// Render the WHOLE app, starting at a given URL, like typing it in the address bar.
// MemoryRouter = a router that keeps the URL in memory (there's no real address bar in tests).
// Each test gets a NEW query client, so no cached data leaks from one test into another.
export function renderApp(path = '/', state?: unknown) {
  const queryClient = createQueryClient()
  queryClient.setDefaultOptions({ queries: { retry: false } }) // fail fast in tests
  const [pathname, search = ''] = path.split('?')

  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter
        initialEntries={[{ pathname, search: search && `?${search}`, state }]}
        future={{ v7_startTransition: true, v7_relativeSplatPath: true }}
      >
        <AuthProvider>
          <App />
        </AuthProvider>
      </MemoryRouter>
    </QueryClientProvider>,
  )
}
