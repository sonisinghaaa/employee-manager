// Phase 1 playground: see a real JWT and a real password hash.
// Run it from the server folder:  npx tsx playground/auth-demo.ts
// This file is only for learning. The real app doesn't use it.

import jwt from 'jsonwebtoken'
import bcrypt from 'bcryptjs'

const SECRET = 'my-secret-key' // only the server knows this

// ─── 1. MAKE A TOKEN (what the server does at login) ───────────────
const token = jwt.sign(
  { sub: 'u1', role: 'admin' }, // payload: who you are + your role
  SECRET,                       // signed with the secret
  { expiresIn: '60s' },         // valid for 60 seconds
)
console.log('\n1️⃣  The token (3 parts separated by dots):\n')
console.log(token)

// ─── 2. ANYONE CAN READ IT (signed ≠ encrypted) ────────────────────
const [header, payload, signature] = token.split('.')
console.log('\n2️⃣  Decoding the parts. No secret needed!\n')
console.log('header   :', Buffer.from(header, 'base64url').toString())
console.log('payload  :', Buffer.from(payload, 'base64url').toString())
console.log('signature:', signature, '(just a stamp, not readable)')

// ─── 3. THE SERVER CHECKS THE STAMP ───────────────────────────────
console.log('\n3️⃣  Server verifies the real token:')
console.log('   ✅', jwt.verify(token, SECRET))

// ─── 4. A HACKER CHANGES role:"user" → role:"admin" ────────────────
const fakePayload = Buffer.from(
  JSON.stringify({ sub: 'u2', role: 'admin' }),
).toString('base64url')
const forged = `${header}.${fakePayload}.${signature}` // old stamp, new data
console.log('\n4️⃣  Server verifies a token someone edited:')
try {
  jwt.verify(forged, SECRET)
} catch (err) {
  console.log('   ❌ rejected:', (err as Error).message)
}

// ─── 5. PASSWORDS: never store them, store a hash ──────────────────
const hash = await bcrypt.hash('Admin@123', 10)
console.log('\n5️⃣  bcrypt hash of "Admin@123" (this is what the database stores):')
console.log('  ', hash)
console.log('   correct password? ', await bcrypt.compare('Admin@123', hash))
console.log('   wrong password?   ', await bcrypt.compare('admin123', hash))
console.log('   hash again → different text every time (salt):')
console.log('  ', await bcrypt.hash('Admin@123', 10), '\n')
