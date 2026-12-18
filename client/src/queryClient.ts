import { QueryClient } from '@tanstack/react-query'
import axios from 'axios'

// Retrying helps with flaky networks (no response) and server crashes (5xx).
// Retrying a 400/403/404 is pointless: the answer won't change.
// (401s never reach here: the interceptor already handled them.)
function shouldRetry(failureCount: number, error: unknown): boolean {
  if (axios.isAxiosError(error) && error.response && error.response.status < 500) {
    return false
  }
  return failureCount < 2
}

export function createQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: {
        retry: shouldRetry,
        staleTime: 30_000, // data counts as fresh for 30s: no refetch when you come back to a page
      },
    },
  })
}
