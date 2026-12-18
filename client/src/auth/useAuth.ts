import { useContext } from 'react'
import { AuthContext, type AuthContextValue } from './authContext'

// A CUSTOM HOOK: a function starting with "use" that calls other hooks.
// Any component can now write:   const { user, logout } = useAuth()
export function useAuth(): AuthContextValue {
  const value = useContext(AuthContext)
  if (!value) {
    // Fail loudly if someone forgets the provider, instead of a confusing "cannot read user of null".
    throw new Error('useAuth() must be used inside <AuthProvider>')
  }
  return value
}
