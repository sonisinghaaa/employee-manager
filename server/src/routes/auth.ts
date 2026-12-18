// /api/auth/... : signup, login, refresh, logout, me

import bcrypt from 'bcryptjs'
import { Router, type CookieOptions, type Response } from 'express'
import { config } from '../config.js'
import { newUserId, users } from '../db.js'
import { authenticate } from '../middleware/auth.js'
import {
  revokeRefreshToken,
  signAccessToken,
  signRefreshToken,
  verifyRefreshToken,
} from '../tokens.js'
import type { PublicUser, User } from '../types.js'
import { loginSchema, signupSchema, validate } from '../validation.js'

export const authRouter = Router()

// The refresh cookie's safety settings.
const refreshCookie: CookieOptions = {
  httpOnly: true, // JavaScript in the browser can NOT read it (blocks XSS theft)
  sameSite: 'strict', // never sent on requests started by other websites (blocks CSRF)
  secure: config.isProduction, // HTTPS only in production (localhost is plain http)
  path: '/api/auth', // only sent to /api/auth/..., the "ticket counter"
  maxAge: config.refreshTokenTtlMs,
}

// Strip the password hash before anything leaves the server.
const toPublic = ({ passwordHash: _hash, ...user }: User): PublicUser => user

// Used by signup, login and refresh: new 🎟️ in the body, new 💳 in the cookie.
function sendTokens(res: Response, user: User, status = 200) {
  res.cookie(config.refreshCookieName, signRefreshToken(user), refreshCookie)
  res.status(status).json({ accessToken: signAccessToken(user), user: toPublic(user) })
}

// ─── POST /api/auth/signup ─────────────────────────────────────────
authRouter.post('/signup', async (req, res) => {
  const data = validate(signupSchema, req.body, res)
  if (!data) return

  if (users.some((u) => u.email === data.email)) {
    // 409 Conflict. `errors.email` lets the form show it under the email field.
    return res.status(409).json({
      message: 'An account with this email already exists',
      errors: { email: 'An account with this email already exists' },
    })
  }

  const user: User = {
    id: newUserId(),
    name: data.name,
    email: data.email,
    passwordHash: await bcrypt.hash(data.password, 10),
    role: 'user', // everyone who signs up is a normal user. Never trust a role from the body!
  }
  users.push(user)
  sendTokens(res, user, 201) // 201 Created, and they're logged in straight away
})

// ─── POST /api/auth/login ──────────────────────────────────────────
authRouter.post('/login', async (req, res) => {
  const data = validate(loginSchema, req.body, res)
  if (!data) return

  const user = users.find((u) => u.email === data.email)
  const passwordOk = user ? await bcrypt.compare(data.password, user.passwordHash) : false

  if (!user || !passwordOk) {
    // Same message for "no such email" and "wrong password".
    return res.status(401).json({ message: 'Invalid email or password' })
  }
  sendTokens(res, user)
})

// ─── POST /api/auth/refresh ────────────────────────────────────────
// No access token needed. The browser sends the cookie by itself.
authRouter.post('/refresh', (req, res) => {
  const token: string | undefined = req.cookies[config.refreshCookieName]
  const found = token ? verifyRefreshToken(token) : null
  const user = found && users.find((u) => u.id === found.userId)

  if (!found || !user) {
    res.clearCookie(config.refreshCookieName, refreshCookie)
    return res.status(401).json({ message: 'Your session has expired. Please log in again.' })
  }

  // ROTATION: the old membership card is cancelled, a new one is issued.
  revokeRefreshToken(found.jti)
  console.log(`[auth] refresh for ${user.email}`) // handy for checking that parallel 401s cause only ONE refresh
  sendTokens(res, user)
})

// ─── POST /api/auth/logout ─────────────────────────────────────────
authRouter.post('/logout', (req, res) => {
  const token: string | undefined = req.cookies[config.refreshCookieName]
  const found = token ? verifyRefreshToken(token) : null
  if (found) revokeRefreshToken(found.jti) // REVOKE: remove it from the valid list

  res.clearCookie(config.refreshCookieName, refreshCookie)
  res.status(204).end() // 204 No Content: done, nothing to send back
})

// ─── GET /api/auth/me ──────────────────────────────────────────────
// `authenticate` runs first. If we get here, req.user is set.
authRouter.get('/me', authenticate, (req, res) => {
  const user = users.find((u) => u.id === req.user!.id)
  if (!user) return res.status(404).json({ message: 'User not found' })
  res.json({ user: toPublic(user) })
})
