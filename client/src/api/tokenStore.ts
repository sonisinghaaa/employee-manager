// 🎟️ Where the access token lives: a plain variable, in memory.
// NOT localStorage: a malicious script can read localStorage at any time.
// A reload wipes this variable. That's fine: the app gets a new token from
// the refresh cookie on startup (see AuthProvider).

let accessToken: string | null = null

export function getAccessToken(): string | null {
  return accessToken
}

export function setAccessToken(token: string | null): void {
  accessToken = token
}

// ─── "Your session expired" announcements ──────────────────────────
// The interceptor (client.ts) knows WHEN the session dies, but it isn't a React
// component, so it can't change the screen. Instead it announces it, and anyone
// who subscribed (the AuthProvider) reacts: log out, go to /login.
// This is the "observer" pattern, like subscribing to a YouTube channel.

type Listener = () => void
const listeners = new Set<Listener>()

// Returns an "unsubscribe" function, which is handy for useEffect cleanup.
export function onSessionExpired(listener: Listener): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export function notifySessionExpired(): void {
  listeners.forEach((listener) => listener())
}
