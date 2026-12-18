// Checks the running API the way an interviewer would poke at it.
// 1. start the server:   npm run dev
// 2. in another terminal: npm run check

import jwt from 'jsonwebtoken'
import { config } from '../src/config.js'

const BASE = `http://localhost:${config.port}/api`
let passed = 0
let failed = 0

function check(name: string, ok: boolean, detail = '') {
  if (ok) passed++
  else failed++
  console.log(`${ok ? '✅' : '❌'} ${name}${ok || !detail ? '' : `\n     → ${detail}`}`)
}

async function call(method: string, path: string, opts: { token?: string; cookie?: string; body?: unknown } = {}) {
  const headers: Record<string, string> = {}
  if (opts.token) headers.Authorization = `Bearer ${opts.token}`
  if (opts.cookie) headers.Cookie = `${config.refreshCookieName}=${opts.cookie}`
  if (opts.body !== undefined) headers['Content-Type'] = 'application/json'
  const res = await fetch(BASE + path, {
    method,
    headers,
    body: opts.body === undefined ? undefined : JSON.stringify(opts.body),
  })
  const text = await res.text()
  const setCookie = res.headers.getSetCookie().find((c) => c.startsWith(`${config.refreshCookieName}=`))
  return {
    status: res.status,
    body: text ? JSON.parse(text) : null,
    setCookie,
    cookie: setCookie?.split(';')[0].split('=')[1] || undefined,
  }
}

const got = (r: { status: number; body: unknown }) => `got ${r.status} ${JSON.stringify(r.body)}`

try {
  await fetch(`${BASE}/health`)
} catch {
  console.log(`❌ Can't reach ${BASE}. Start the server first: npm run dev`)
  process.exit(1)
}

console.log('\n── 401: who are you? (authenticate) ──')
let r = await call('GET', '/employees')
check('no token → 401', r.status === 401, got(r))
r = await call('GET', '/employees', { token: 'not-a-real-token' })
check('fake token → 401', r.status === 401, got(r))
const expired = jwt.sign({ sub: 'u2', role: 'user', exp: Math.floor(Date.now() / 1000) - 10 }, config.accessSecret)
r = await call('GET', '/employees', { token: expired })
check('expired token → 401', r.status === 401, got(r))

console.log('\n── Login ──')
r = await call('POST', '/auth/login', { body: { email: 'not-an-email', password: 'x' } })
check('bad email format → 400 with errors.email', r.status === 400 && !!r.body?.errors?.email, got(r))
r = await call('POST', '/auth/login', { body: { email: 'user@example.com', password: 'wrong' } })
check('wrong password → 401 "Invalid email or password"', r.status === 401 && r.body?.message === 'Invalid email or password', got(r))
const userLogin = await call('POST', '/auth/login', { body: { email: 'user@example.com', password: 'User@123' } })
check('user login → 200 with accessToken', userLogin.status === 200 && !!userLogin.body?.accessToken, got(userLogin))
check('refresh cookie is HttpOnly + SameSite=Strict', !!userLogin.setCookie?.includes('HttpOnly') && !!userLogin.setCookie?.includes('SameSite=Strict'), String(userLogin.setCookie))
check('password hash is never sent', !JSON.stringify(userLogin.body).includes('passwordHash'))
const userToken = userLogin.body?.accessToken

console.log('\n── Normal user: can read ──')
r = await call('GET', '/auth/me', { token: userToken })
check('GET /auth/me → role "user"', r.status === 200 && r.body?.user?.role === 'user', got(r))
r = await call('GET', '/employees', { token: userToken })
check('GET /employees → 200, 25 total, 10 on page 1', r.status === 200 && r.body?.total === 25 && r.body?.data?.length === 10, got(r))
r = await call('GET', '/employees?search=sharma&sortBy=salary&order=desc', { token: userToken })
const salaries: number[] = r.body?.data?.map((e: { salary: number }) => e.salary) ?? []
check('search + sort by salary desc', r.status === 200 && r.body.total > 0 && salaries.every((s, i) => i === 0 || salaries[i - 1] >= s), got(r))
r = await call('GET', '/employees/1', { token: userToken })
check('GET /employees/1 → 200', r.status === 200 && r.body?.id === '1', got(r))
const fields = ['name', 'email', 'phone', 'department', 'position', 'salary', 'hireDate', 'status']
check('employee has all 8 fields from the spec', fields.every((f) => r.body?.[f] !== undefined), got(r))

console.log('\n── 403: normal user can NOT write (authorize) ──')
const newEmployee = { name: 'Test Person', email: `test${Date.now()}@company.com`, phone: '+91 98765 43210', department: 'HR', position: 'Lead', salary: 50000, hireDate: '2024-01-15', status: 'Active' }
r = await call('POST', '/employees', { token: userToken, body: newEmployee })
check('user POST /employees → 403', r.status === 403, got(r))
r = await call('PUT', '/employees/1', { token: userToken, body: newEmployee })
check('user PUT /employees/1 → 403', r.status === 403, got(r))
r = await call('DELETE', '/employees/1', { token: userToken })
check('user DELETE /employees/1 → 403', r.status === 403, got(r))

console.log('\n── Admin: can write ──')
const adminLogin = await call('POST', '/auth/login', { body: { email: 'admin@example.com', password: 'Admin@123' } })
const adminToken = adminLogin.body?.accessToken
r = await call('POST', '/employees', { token: adminToken, body: { ...newEmployee, salary: 'lots' } })
check('admin POST with bad salary → 400 with errors.salary', r.status === 400 && !!r.body?.errors?.salary, got(r))
r = await call('POST', '/employees', { token: adminToken, body: { ...newEmployee, phone: '12345', status: 'Retired' } })
check('admin POST with bad phone + status → 400 with errors.phone + errors.status', r.status === 400 && !!r.body?.errors?.phone && !!r.body?.errors?.status, got(r))
r = await call('POST', '/employees', { token: adminToken, body: newEmployee })
check('admin POST /employees → 201', r.status === 201 && !!r.body?.id, got(r))
const createdId = r.body?.id
r = await call('PUT', `/employees/${createdId}`, { token: adminToken, body: { ...newEmployee, salary: 60000 } })
check('admin PUT → 200 with new salary', r.status === 200 && r.body?.salary === 60000, got(r))
r = await call('DELETE', `/employees/${createdId}`, { token: adminToken })
check('admin DELETE → 204', r.status === 204, got(r))
r = await call('DELETE', `/employees/${createdId}`, { token: adminToken })
check('DELETE again → 404', r.status === 404, got(r))

console.log('\n── Refresh: rotation ──')
r = await call('POST', '/auth/refresh')
check('refresh with no cookie → 401', r.status === 401, got(r))
const refreshed = await call('POST', '/auth/refresh', { cookie: adminLogin.cookie })
check('refresh with cookie → 200 + new accessToken', refreshed.status === 200 && !!refreshed.body?.accessToken, got(refreshed))
check('refresh gives a NEW cookie', !!refreshed.cookie && refreshed.cookie !== adminLogin.cookie)
r = await call('POST', '/auth/refresh', { cookie: adminLogin.cookie })
check('OLD cookie used again → 401 (rotation)', r.status === 401, got(r))

console.log('\n── Logout: revocation ──')
r = await call('POST', '/auth/logout', { cookie: refreshed.cookie })
check('logout → 204', r.status === 204, got(r))
r = await call('POST', '/auth/refresh', { cookie: refreshed.cookie })
check('refresh after logout → 401 (revoked)', r.status === 401, got(r))

console.log('\n── Signup ──')
const email = `new${Date.now()}@example.com`
r = await call('POST', '/auth/signup', { body: { name: 'New Person', email, password: 'weak' } })
check('weak password → 400 with errors.password', r.status === 400 && !!r.body?.errors?.password, got(r))
r = await call('POST', '/auth/signup', { body: { name: 'New Person', email, password: 'Strong@123', role: 'admin' } })
check('signup → 201, role is "user" even if body says admin', r.status === 201 && r.body?.user?.role === 'user', got(r))
r = await call('POST', '/auth/signup', { body: { name: 'New Person', email, password: 'Strong@123' } })
check('same email again → 409 with errors.email', r.status === 409 && !!r.body?.errors?.email, got(r))

console.log(`\n${failed === 0 ? '🎉' : '⚠️ '} ${passed} passed, ${failed} failed\n`)
process.exit(failed === 0 ? 0 : 1)
