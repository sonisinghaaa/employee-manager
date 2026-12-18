// ════════════════════════════════════════════════════════════════════
//  The ONE door every API call goes through (spec requirement 3).
//
//   request interceptor:  attach "Authorization: Bearer <token>"
//   response interceptor: on 401 → refresh ONCE → retry the request ONCE
//                         refresh failed → log out with "session expired"
// ════════════════════════════════════════════════════════════════════

import axios, { type AxiosError } from 'axios'
import type { User } from '../types'
import { getAccessToken, notifySessionExpired, setAccessToken } from './tokenStore'

// Teach TypeScript about our own "_retry" sticker on a request (see step 3 below).
declare module 'axios' {
  interface InternalAxiosRequestConfig {
    _retry?: boolean
  }
}

// What /auth/login, /auth/signup and /auth/refresh all return.
export interface Session {
  accessToken: string
  user: User
}

// ─── The main client: use `api` for EVERY call in the app ──────────
// baseURL '/api' → api.get('/employees') calls /api/employees
// (and the Vite proxy forwards it to Express).
export const api = axios.create({
  baseURL: '/api',
  withCredentials: true, // send cookies (only matters if the API were on another origin)
})

// ─── A SEPARATE client just for refreshing ─────────────────────────
// It has NO interceptors. If the refresh call used `api` and got a 401, the
// interceptor would try to refresh... to fix the refresh... forever. Infinite loop.
export const refreshClient = axios.create({
  baseURL: '/api',
  withCredentials: true,
})

// ─── Single-flight refresh ─────────────────────────────────────────
// 3 requests fail with 401 at the same moment. Without this, we'd send
// 3 refresh calls, and with rotation, 2 of them would FAIL (they'd use a
// refresh token the first call already cancelled). So: the first caller
// starts the refresh, and everyone else waits for that same Promise.
let refreshPromise: Promise<Session> | null = null

export function refreshSession(): Promise<Session> {
  if (!refreshPromise) {
    refreshPromise = refreshClient
      .post<Session>('/auth/refresh')
      .then((response) => {
        setAccessToken(response.data.accessToken)
        return response.data
      })
      .finally(() => {
        refreshPromise = null // done (worked or failed), so the next expiry starts a new one
      })
  }
  return refreshPromise
}

// ─── REQUEST interceptor: runs before every request leaves ─────────
api.interceptors.request.use((config) => {
  const token = getAccessToken()
  if (token) {
    config.headers.Authorization = `Bearer ${token}`
  }
  return config
})

// A 401 from these means "wrong password" or "refresh failed", NOT "token expired".
// Refreshing would be pointless, or loop forever.
const NO_REFRESH_URLS = ['/auth/login', '/auth/signup', '/auth/refresh', '/auth/logout']

// ─── RESPONSE interceptor: runs when an answer comes back ──────────
api.interceptors.response.use(
  // 1. Success (2xx): pass the response straight through.
  (response) => response,

  // 2. Error: maybe we can fix it.
  async (error: AxiosError) => {
    const original = error.config

    const shouldRefresh =
      error.response?.status === 401 && // only "who are you?" errors, never 403
      original !== undefined &&
      !original._retry && // 3. RETRY ONCE: already retried? give up
      !NO_REFRESH_URLS.includes(original.url ?? '')

    if (!shouldRefresh) {
      return Promise.reject(error) // not ours to fix: the caller sees the error
    }

    original._retry = true // stick the "already retried" sticker on it

    // 4. Did someone else ALREADY refresh while this request was travelling?
    //    (It left with the old token, and a new one has arrived since.)
    //    Then just retry with the new token, with no extra refresh call.
    const sentWith = original.headers.Authorization
    const current = getAccessToken()
    const alreadyRefreshed = current !== null && sentWith !== `Bearer ${current}`

    if (!alreadyRefreshed) {
      try {
        await refreshSession() // shared by every request that fails right now
      } catch {
        // 5. Refresh failed: the 7-day card is expired or revoked. Truly logged out.
        setAccessToken(null)
        notifySessionExpired() // the AuthProvider sends the user to /login with a message
        return Promise.reject(error)
      }
    }

    // 6. Send the ORIGINAL request again. The request interceptor attaches the new token.
    return api(original)
  },
)
