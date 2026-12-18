import { QueryClientProvider } from '@tanstack/react-query'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import App from './App.tsx'
import AuthProvider from './auth/AuthProvider.tsx'
import './index.css'
import { createQueryClient } from './queryClient.ts'

const queryClient = createQueryClient()

// The starting point: find <div id="root"> in index.html and draw our app inside it.
// Providers wrap the app like layers of an onion. Each makes something available inside:
createRoot(document.getElementById('root')!).render(
  <StrictMode>
    {/* the server-data cache (TanStack Query) */}
    <QueryClientProvider client={queryClient}>
      {/* routing: watches the URL bar */}
      <BrowserRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
        {/* who is logged in. Inside the router (it navigates) and inside
            the query client (it clears the cache on logout). */}
        <AuthProvider>
          <App />
        </AuthProvider>
      </BrowserRouter>
    </QueryClientProvider>
  </StrictMode>,
)
