import bcrypt from 'bcryptjs'
import { Router } from 'express'
import jwt from 'jsonwebtoken'
import { pool } from '../db/pool.js'
import { requireAuth } from '../middleware/auth.js'

const router = Router()

const MIN_PASSWORD_LENGTH = 8
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

// Creates a signed token that identifies the user (sub = user id).
function createToken(userId) {
  return jwt.sign({ sub: userId }, process.env.JWT_SECRET, { expiresIn: '7d' })
}

// Normalizes the e-mail so "Jan@Mail.com " and "jan@mail.com" are the same account.
function normalizeEmail(email) {
  return typeof email === 'string' ? email.trim().toLowerCase() : ''
}

// POST /api/auth/register - create a user and log them in.
router.post('/register', async (req, res) => {
  const email = normalizeEmail(req.body?.email)
  const password = req.body?.password

  if (!EMAIL_PATTERN.test(email)) {
    return res.status(400).json({ error: 'Podaj poprawny adres e-mail' })
  }
  if (typeof password !== 'string' || password.length < MIN_PASSWORD_LENGTH) {
    return res.status(400).json({ error: `Hasło musi mieć co najmniej ${MIN_PASSWORD_LENGTH} znaków` })
  }

  const existing = await pool.query('SELECT id FROM users WHERE email = $1', [email])
  if (existing.rowCount > 0) {
    return res.status(409).json({ error: 'Konto z tym adresem e-mail już istnieje' })
  }

  const passwordHash = await bcrypt.hash(password, 10)
  const result = await pool.query(
    'INSERT INTO users (email, password_hash) VALUES ($1, $2) RETURNING id, email, created_at',
    [email, passwordHash],
  )
  const user = result.rows[0]

  res.status(201).json({ token: createToken(user.id), user })
})

// POST /api/auth/login - check e-mail and password, return a token.
router.post('/login', async (req, res) => {
  const email = normalizeEmail(req.body?.email)
  const password = req.body?.password

  const result = await pool.query(
    'SELECT id, email, password_hash, created_at FROM users WHERE email = $1',
    [email],
  )
  const row = result.rows[0]

  // Same message for an unknown e-mail and a wrong password,
  // so nobody can check which e-mails have an account.
  const passwordOk = row && typeof password === 'string' && (await bcrypt.compare(password, row.password_hash))
  if (!passwordOk) {
    return res.status(401).json({ error: 'Nieprawidłowy e-mail lub hasło' })
  }

  const user = { id: row.id, email: row.email, created_at: row.created_at }
  res.json({ token: createToken(user.id), user })
})

// GET /api/auth/me - return the logged-in user (used to restore the session).
router.get('/me', requireAuth, async (req, res) => {
  const result = await pool.query('SELECT id, email, created_at FROM users WHERE id = $1', [req.userId])
  if (result.rowCount === 0) {
    return res.status(404).json({ error: 'Użytkownik nie istnieje' })
  }
  res.json({ user: result.rows[0] })
})

export default router
