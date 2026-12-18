// CONTEXT: a way to share data with ANY component, however deep,
// without passing props through every level in between ("prop drilling").

import { createContext } from 'react'
import type { SignupInput } from '../api/auth'
import type { User } from '../types'

// 'loading' = we're still asking the server "is there a session?" (just after a reload)
// 'authenticated' = logged in · 'guest' = not logged in
export type AuthStatus = 'loading' | 'authenticated' | 'guest'

export interface AuthContextValue {
  user: User | null
  status: AuthStatus
  sessionExpired: boolean // true = logged out because the session died, not by choice
  login: (email: string, password: string) => Promise<void>
  signup: (input: SignupInput) => Promise<void>
  logout: () => Promise<void>
}

// null = "no AuthProvider above me". useAuth() turns that into a clear error.
export const AuthContext = createContext<AuthContextValue | null>(null)
