// The two security guards of our API.
//
//   request → authenticate → authorize('admin') → route
//                 ↓ no             ↓ no
//                401              403

import type { NextFunction, Request, Response } from 'express'
import { verifyAccessToken } from '../tokens.js'
import type { Role } from '../types.js'

// ─── GUARD 1: authenticate, "Who are you?" ──────────────────────────
// The browser sends the token in a header like this:
//     Authorization: Bearer eyJhbGciOi...
export function authenticate(req: Request, res: Response, next: NextFunction) {
  // 1. Read the header. It's `undefined` if the browser didn't send one.
  const header = req.headers.authorization

  // 2. No header, or not the "Bearer <token>" format → we don't know who this is.
  //    `return` is important: it stops this function, so we never ALSO call next().
  if (!header || !header.startsWith('Bearer ')) {
    return res.status(401).json({ message: 'Not logged in' })
  }

  // 3. "Bearer eyJhbGci..." → "eyJhbGci..." (cut off the first 7 characters).
  const token = header.slice('Bearer '.length)

  try {
    // 4. Check the stamp and the expiry time. verifyAccessToken THROWS if either is bad,
    //    which jumps straight to `catch` below.
    //    If it's fine, remember who the caller is for every later guard and route.
    req.user = verifyAccessToken(token)

    // 5. Let the request continue down the corridor.
    next()
  } catch {
    // 6. Fake, edited or expired token. Still 401: we don't know who you are.
    //    (The React app's interceptor sees this 401 and silently refreshes the token.)
    return res.status(401).json({ message: 'Invalid or expired token' })
  }
}

// ─── GUARD 2: authorize, "Are you allowed?" ─────────────────────────
// A FACTORY: calling authorize('admin') builds and returns a middleware.
// `...allowedRoles` gathers all the arguments into an array:
//     authorize('admin')          → allowedRoles = ['admin']
//     authorize('admin', 'user')  → allowedRoles = ['admin', 'user']
export function authorize(...allowedRoles: Role[]) {
  // This inner function is the actual middleware Express will run.
  // It can still "see" allowedRoles from the outer function (a closure).
  return (req: Request, res: Response, next: NextFunction) => {
    // 1. Safety net: authorize only works AFTER authenticate has set req.user.
    if (!req.user) {
      return res.status(401).json({ message: 'Not logged in' })
    }

    // 2. We know who you are, but your role isn't on the list → 403.
    //    ['admin'].includes('user') → false → Forbidden.
    if (!allowedRoles.includes(req.user.role)) {
      return res.status(403).json({ message: 'You do not have permission to do this' })
    }

    // 3. Allowed: on to the route.
    next()
  }
}
