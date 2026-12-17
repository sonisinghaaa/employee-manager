import express from 'express'

const app = express()
const PORT = 4000

// Middleware: runs on EVERY request before it reaches a route.
// express.json() reads the request body and turns JSON text into a JS object (req.body).
app.use(express.json())

// A route: when someone sends GET /api/health, run this function.
app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok' })
})

app.listen(PORT, () => {
  console.log(`API running on http://localhost:${PORT}`)
})
