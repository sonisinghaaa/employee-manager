import cookieParser from 'cookie-parser'
import express, { type NextFunction, type Request, type Response } from 'express'
import { config } from './config.js'
import { authRouter } from './routes/auth.js'
import { employeesRouter } from './routes/employees.js'

const app = express()

// ─── Middleware: runs on EVERY request, top to bottom ──────────────
app.use(express.json()) // JSON body text → req.body object
app.use(cookieParser()) // Cookie header text → req.cookies object

// A tiny logger: prints "POST /api/auth/login → 200 (85ms)" for each request.
app.use((req, res, next) => {
  const start = Date.now()
  res.on('finish', () => {
    console.log(`${req.method} ${req.originalUrl} → ${res.statusCode} (${Date.now() - start}ms)`)
  })
  next()
})

// ─── Routes ────────────────────────────────────────────────────────
app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok' })
})
app.use('/api/auth', authRouter) // /api/auth/login, /api/auth/refresh, ...
app.use('/api/employees', employeesRouter) // /api/employees, /api/employees/:id

// Nothing matched → 404 in JSON (Express would send HTML otherwise).
app.use((_req, res) => {
  res.status(404).json({ message: 'Route not found' })
})

// Error handler: it has FOUR parameters, which is how Express recognises it.
// Any crash in a route ends up here instead of killing the server.
app.use((err: Error & { status?: number }, _req: Request, res: Response, _next: NextFunction) => {
  // Broken JSON in the body: the client's fault, so 400 and not 500.
  if (err.status === 400) {
    return res.status(400).json({ message: 'Request body is not valid JSON' })
  }
  console.error(err)
  res.status(500).json({ message: 'Something went wrong on the server' })
})

app.listen(config.port, () => {
  console.log(`API running on http://localhost:${config.port}`)
})
