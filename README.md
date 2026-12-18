# Employee Manager: Auth + Role-Based Access

A small employee manager focused on **authentication quality**: signup and login with real JWTs, silent token refresh, role-based access enforced on both the client and the server, and an employee list with server-side pagination, search, sorting and optimistic delete.

| | |
|---|---|
| **Client** | React 18 + TypeScript, Vite, React Router 6, TanStack Query 5, axios, react-hook-form + zod |
| **Server** | Express 5 + TypeScript, jsonwebtoken, bcryptjs, zod (in-memory data) |
| **Tests** | Vitest, React Testing Library, user-event, MSW (46 client tests) + an API check script (31 checks) |

---

## Quick start

Developed and tested on **Node.js 26**.

```bash
# 1. Install
cd server && npm install
cd ../client && npm install

# 2. Run the API (terminal 1) → http://localhost:4000
cd server && npm run dev

# 3. Run the app (terminal 2) → http://localhost:5173 (or the next free port Vite prints)
cd client && npm run dev
```

**Demo accounts** (seeded on every server start, together with 25 employees):

| Email | Password | Role |
|---|---|---|
| admin@example.com | Admin@123 | admin: read, create, edit, delete |
| user@example.com | User@123 | user: read only |

New signups always get the `user` role.

### Scripts

| Where | Command | What it does |
|---|---|---|
| client | `npm test` / `npm run test:run` | Tests in watch mode / once |
| client | `npm run coverage` | Tests + coverage report (`coverage/index.html`) |
| client | `npm run typecheck`, `npm run lint`, `npm run build` | Type check, lint, production build |
| server | `npm run dev` | API with auto-reload |
| server | `npm run check` | 31 checks against the **running** API (401/403, rotation, revocation, validation…) |
| server | `npm run typecheck` | Type check |

---

## Project structure

```
server/src/
  index.ts              app setup: JSON + cookies, request log, routes, 404 + error handler
  config.ts             secrets (env vars with dev fallbacks), token lifetimes
  db.ts                 in-memory users, employees, refresh-token store
  tokens.ts             sign/verify access + refresh tokens
  validation.ts         zod schemas + per-field 400 errors
  middleware/auth.ts    authenticate (401) and authorize(...roles) (403)
  routes/auth.ts        signup, login, refresh, logout, me
  routes/employees.ts   list (page/search/sort), get, create, update, delete

client/src/
  api/                  axios client + interceptors, token store, endpoint functions
  auth/                 AuthProvider/useAuth, ProtectedRoute, permissions + <Can>, form schemas
  employees/            TanStack Query hooks (incl. optimistic delete), employee schema
  components/           EmployeeTable, EmployeeForm, FormField, Pagination
  pages/                Login, Signup, Employees, EmployeeForm, Forbidden, NotFound
  test/                 MSW fake API, test setup, renderApp helper
```

---

## Design decisions

### Tokens and where they live

| | Access token | Refresh token |
|---|---|---|
| Lifetime | 60 seconds | 7 days |
| Stored in | **JS memory only** (`api/tokenStore.ts`) | **httpOnly, SameSite=Strict cookie**, `path=/api/auth` |
| Sent | `Authorization: Bearer …` on every API call | Automatically, only to `/api/auth/*` |
| Revocable | No (expires quickly instead) | Yes: each one has a `jti` kept in a server-side store |

- **Not in localStorage:** any script running on the page (XSS) can read localStorage. Memory is harder to reach, and the token dies in 60 s anyway. The refresh cookie can't be read by JavaScript at all.
- **Reload keeps the session:** on startup `AuthProvider` calls `POST /auth/refresh`. The browser sends the cookie, and the server returns a new access token and the user. A three-value `status` (`loading | authenticated | guest`) avoids flashing the login page during this check.
- **Rotation:** every refresh revokes the old refresh token and issues a new one, so a stolen refresh token stops working the next time the real user refreshes.
- **Logout** revokes the refresh token on the server, clears the cookie, clears the in-memory token, and clears the TanStack Query cache, so the next user on the same machine never sees cached data.
- **Same origin:** the Vite dev server proxies `/api` to Express, so the browser sees one origin. That allows `SameSite=Strict` (which blocks CSRF) and removes the need for CORS.
- Passwords are hashed with **bcrypt** (cost 10). Login returns the same "Invalid email or password" for an unknown email and for a wrong password.

### The HTTP layer (`client/src/api/client.ts`)

All calls go through one axios instance:

1. **Request interceptor:** attaches the current access token.
2. **Response interceptor:** on a `401`, refreshes the token and **retries the original request once** (`_retry` flag).
3. **Single-flight refresh:** concurrent 401s share one refresh promise. This matters because of rotation: parallel refreshes would invalidate each other and log the user out.
4. **No loops:** the refresh call uses a separate axios instance without interceptors, and 401s from `/auth/login|signup|refresh|logout` are never refreshed.
5. **Late responses:** if a request left with an old token but a refresh has already finished, it simply retries with the new token instead of refreshing again.
6. **Refresh fails:** the token is cleared and a `sessionExpired` event fires. `AuthProvider` ends the session and marks it as *expired*, but it does not navigate. The route guard sees the logged-out state and sends the user to `/login`, remembering the current URL, and the login page shows "Your session expired". All redirects happen in one place (the guard), so two navigations can never race each other.

`403` is never refreshed, because a new token would not grant a permission.

### Role-based access, two layers

- **Server (security):** `authenticate` → 401, `authorize('admin')` → 403 on POST/PUT/DELETE `/api/employees`. It runs before validation, so an unauthorized request never has its body inspected.
- **Client (usability):**
  - One reusable guard, `<ProtectedRoute permission?>`. Logged-out users (never logged in, logged out, or expired) are redirected to `/login` with `state.from` (path **and** query string) and returned there after login. A missing permission renders the Forbidden page in place (the URL is kept).
  - A **permission map** (`auth/permissions.ts`) plus `<Can permission="employee:delete">`. Controls are **not rendered** for the `user` role; they are not merely hidden. Adding a role means changing one table.

### Data layer

- **Employee fields:** name, email, phone, department, position, salary, hire date and status (Active, On leave, Inactive).
- **TanStack Query** for server state, with query keys from one `employeeKeys` factory and invalidation after create/update.
- **List state lives in the URL** (`?page=2&search=patel&sortBy=salary&order=desc`), so it survives reload, works with Back, is shareable, and is restored after re-login. Search is debounced (300 ms) and resets to page 1.
- **Optimistic delete with rollback:** `onMutate` cancels in-flight list queries, snapshots every cached list page, and removes the row. `onError` restores the snapshot and shows a message. `onSettled` refetches.
- Explicit **loading, error (with retry), empty and success** states. `keepPreviousData` avoids blank tables while paging.
- Retry policy: never retry 4xx; retry 5xx and network errors up to twice.

### Forms and accessibility

- `react-hook-form` + `zod`, validation on blur then on change (`mode: 'onTouched'`). The same rules are re-checked by the server.
- Rules: required fields; valid email; phone with only digits, spaces, dashes and an optional leading `+`, and 10 to 15 digits; salary a number above 0; department and status from fixed lists; password of 8+ characters with an uppercase letter, a lowercase letter, a number and a special character, confirmed twice on signup.
- Server errors are mapped back to fields, e.g. 409 "An account with this email already exists" appears under the email input, which receives focus. Other errors appear in a `role="alert"` box.
- A reusable `FormField` wires `label htmlFor`, `aria-invalid` and `aria-describedby`. Sortable headers expose `aria-sort`. Submit buttons are disabled while submitting.

---

## Testing

```bash
cd client && npm run coverage   # 46 tests, ~99% statement coverage
cd server && npm run check      # with the server running: 31 checks against the real API
```

Tests find elements the way users do (role, label, text; no test ids), and MSW fakes the **network** rather than axios, so the real interceptor, query cache and router all run.

| Requirement | Test |
|---|---|
| Inline + server errors, submit disabled while loading | `auth/auth.test.tsx` |
| Reload keeps the session; logout calls the server, forgets the token, shows no "expired" message | `auth/auth.test.tsx` |
| Redirect to login and back; Forbidden; controls not rendered for `user` | `auth/ProtectedRoute.test.tsx`, `employees/employees.test.tsx` |
| Bearer header, refresh + retry once, **3 parallel 401s → 1 refresh**, failed refresh → logout without looping, no refresh on 403 | `api/client.test.ts` |
| Whole expiry chain: 401 → failed refresh → login with a message → back to the same list | `auth/session.test.tsx` |
| Pagination, search, sort, loading/empty/error, **optimistic delete + rollback**, create/edit, field validation (phone, salary, duplicate email → email field) | `employees/employees.test.tsx` |
| User token gets 403 on writes; rotation; revocation; all 8 fields; per-field 400 errors | `server/scripts/check-api.ts` |

---

## Trade-offs and what I would do next

- **In-memory data:** a restart resets users, employees and refresh tokens. Next step: a real database (e.g. PostgreSQL) with hashed refresh-token storage.
- **Refresh-token reuse detection:** a rotated-out token presented again is rejected, but it doesn't yet revoke the user's other sessions. Detecting reuse and revoking that whole token family is the next hardening step.
- **Multiple tabs:** each tab refreshes independently, and with rotation two tabs refreshing at the same instant can log one of them out. A `BroadcastChannel` (or Web Locks) to share one refresh across tabs would fix this.
- **CSRF:** covered here by `SameSite=Strict` plus a single origin. A cross-site deployment would need a CSRF token (double-submit) and explicit CORS.
- **Rate limiting / lockout** on `/auth/login` and `/auth/signup` against brute force.
- **Secrets:** read from `ACCESS_TOKEN_SECRET` / `REFRESH_TOKEN_SECRET` with development fallbacks. Production should fail to start without them. `Secure` cookies are enabled when `NODE_ENV=production`.
- **E2E tests:** Playwright against the real server and browser, the only layer that would catch cookie or proxy misconfiguration.
- **Session-expiry modal (bonus):** not built. Expiry currently redirects to login with a message and returns the user afterwards.
- **Delete confirmation** uses `window.confirm`; an accessible custom dialog would look better.

`server/playground/auth-demo.ts` is a small standalone script (`npx tsx playground/auth-demo.ts`) that signs, decodes and tampers with a JWT and shows bcrypt hashing. It isn't used by the app.
