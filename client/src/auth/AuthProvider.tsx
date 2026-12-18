// ════════════════════════════════════════════════════════════════════
//  The ONE place that knows who is logged in.
//  Every component reads it with useAuth().
//
//  It never navigates by itself. When the session ends, it only changes the
//  state; <ProtectedRoute> notices "status: guest" and sends the user to
//  /login, remembering the page they were on. One place decides redirects,
//  so two navigations can never race each other.
// ════════════════════════════════════════════════════════════════════

import { useQueryClient } from '@tanstack/react-query'
import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import { loginRequest, logoutRequest, signupRequest, type SignupInput } from '../api/auth'
import { refreshSession, type Session } from '../api/client'
import { onSessionExpired, setAccessToken } from '../api/tokenStore'
import type { User } from '../types'
import { AuthContext, type AuthContextValue, type AuthStatus } from './authContext'

export default function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [status, setStatus] = useState<AuthStatus>('loading')
  // true when the session died on its own (the refresh failed), so the
  // login page can explain WHY the user has to log in again.
  const [sessionExpired, setSessionExpired] = useState(false)
  const queryClient = useQueryClient()

  // Shared by login, signup and startup: remember the token (memory) and the user (state).
  const startSession = useCallback((session: Session) => {
    setAccessToken(session.accessToken)
    setUser(session.user)
    setStatus('authenticated')
    setSessionExpired(false)
  }, [])

  const endSession = useCallback((reason: 'logout' | 'expired' = 'logout') => {
    setAccessToken(null)
    setUser(null)
    setStatus('guest')
    setSessionExpired(reason === 'expired')
    // Throw away all cached server data, so the next person to log in on this
    // computer can't see the previous user's data, even for a moment.
    queryClient.clear()
  }, [queryClient])

  // ─── 1. On startup: "do I still have a session?" ─────────────────
  // After a reload, the access token (memory) is gone, but the httpOnly
  // refresh cookie survived. Ask the server for a new access token.
  // ✅ → still logged in.  ❌ → guest. (This is how "reload keeps the session".)
  useEffect(() => {
    refreshSession().then(startSession, () => endSession())
  }, [startSession, endSession])

  // ─── 2. The interceptor announced "session expired" ──────────────
  // onSessionExpired returns an "unsubscribe" function; returning it from
  // useEffect makes it the cleanup.
  useEffect(() => onSessionExpired(() => endSession('expired')), [endSession])

  // ─── 3. The actions components can call ──────────────────────────
  const login = useCallback(async (email: string, password: string) => {
    startSession(await loginRequest(email, password)) // errors go up to the form
  }, [startSession])

  const signup = useCallback(async (input: SignupInput) => {
    startSession(await signupRequest(input))
  }, [startSession])

  const logout = useCallback(async () => {
    try {
      await logoutRequest() // server revokes the refresh token + deletes the cookie
    } finally {
      endSession() // even if the server is unreachable, forget everything locally
    }
  }, [endSession])

  // useMemo: build a new object ONLY when something inside changes. Otherwise
  // every render would create a "new" object and re-render every useAuth() user.
  const value = useMemo<AuthContextValue>(
    () => ({ user, status, sessionExpired, login, signup, logout }),
    [user, status, sessionExpired, login, signup, logout],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
