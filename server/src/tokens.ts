// Making and checking tokens. Compare with the demo in playground/auth-demo.ts.

import { randomUUID } from 'node:crypto'
import jwt from 'jsonwebtoken'
import { config } from './config.js'
import { refreshTokens } from './db.js'
import type { AuthUser, User } from './types.js'

// 🎟️ Access token: who you are + your role, valid 60 seconds.
export function signAccessToken(user: User): string {
  return jwt.sign({ sub: user.id, role: user.role }, config.accessSecret, {
    expiresIn: config.accessTokenTtl,
  })
}

// Returns the user inside the token, or THROWS if the token is fake or expired.
export function verifyAccessToken(token: string): AuthUser {
  const payload = jwt.verify(token, config.accessSecret) as jwt.JwtPayload
  return { id: payload.sub as string, role: payload.role }
}

// 💳 Refresh token: a JWT with a unique id (jti) that we ALSO write in our list.
// The signature proves we made it; the list lets us cancel it.
export function signRefreshToken(user: User): string {
  const jti = randomUUID()
  refreshTokens.set(jti, {
    userId: user.id,
    expiresAt: Date.now() + config.refreshTokenTtlMs,
  })
  return jwt.sign({ sub: user.id, jti }, config.refreshSecret, {
    expiresIn: Math.floor(config.refreshTokenTtlMs / 1000),
  })
}

// Checks the stamp AND that the token is still on our list.
// Returns the token's id and owner, or null if it must be rejected.
export function verifyRefreshToken(token: string): { jti: string; userId: string } | null {
  try {
    const payload = jwt.verify(token, config.refreshSecret) as jwt.JwtPayload
    const jti = payload.jti as string
    const entry = refreshTokens.get(jti)
    if (!entry || entry.expiresAt < Date.now()) return null // revoked or already used
    return { jti, userId: entry.userId }
  } catch {
    return null // bad signature or expired
  }
}

export function revokeRefreshToken(jti: string): void {
  refreshTokens.delete(jti)
}
