import bcrypt from 'bcryptjs'
import { Router } from 'express'
import jwt from 'jsonwebtoken'
import { pool } from '../db/pool.js'
import { DEMO_EMAIL } from '../lib/demo.js'
import { requireAuth } from '../middleware/auth.js'
import { passwordLimiter, registerLimiter } from '../middleware/rateLimit.js'

const router = Router()

const MIN_PASSWORD_LENGTH = 8
const MAX_NAME_LENGTH = 50
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

// Columns sent to the browser. The password hash never leaves the server.
const USER_COLUMNS = 'id, email, name, jar_hidden, jar_hint_hidden, created_at'

// Creates a signed token that identifies the user (sub = user id).
function createToken(userId) {
  return jwt.sign({ sub: userId }, process.env.JWT_SECRET, { expiresIn: '7d' })
}

// Normalizes the e-mail so "Jan@Mail.com " and "jan@mail.com" are the same account.
function normalizeEmail(email) {
  return typeof email === 'string' ? email.trim().toLowerCase() : ''
}

function isValidPassword(password) {
  return typeof password === 'string' && password.length >= MIN_PASSWORD_LENGTH
}

// Checks the logged-in user's current password (needed to change the password or delete the account,
// so that someone using a phone left logged in cannot take over the account).
async function isCurrentPassword(userId, password) {
  if (typeof password !== 'string') return false
  const result = await pool.query('SELECT password_hash FROM users WHERE id = $1', [userId])
  const row = result.rows[0]
  return Boolean(row) && (await bcrypt.compare(password, row.password_hash))
}

// Blocks an action for the shared demo account, otherwise one visitor could lock out all the others.
async function notForDemo(req, res, next) {
  const result = await pool.query('SELECT email FROM users WHERE id = $1', [req.userId])
  if (result.rows[0]?.email === DEMO_EMAIL) {
    return res.status(403).json({ error: 'Na koncie demo nie można zmienić hasła ani usunąć konta' })
  }
  next()
}

// POST /api/auth/register - create a user and log them in.
router.post('/register', registerLimiter, async (req, res) => {
  const email = normalizeEmail(req.body?.email)
  const password = req.body?.password

  if (!EMAIL_PATTERN.test(email)) {
    return res.status(400).json({ error: 'Podaj poprawny adres e-mail' })
  }
  if (!isValidPassword(password)) {
    return res.status(400).json({ error: `Hasło musi mieć co najmniej ${MIN_PASSWORD_LENGTH} znaków` })
  }

  const passwordHash = await bcrypt.hash(password, 10)
  // The e-mail is UNIQUE. For a taken one DO NOTHING adds no row, also when two requests come at the same moment.
  const result = await pool.query(
    `INSERT INTO users (email, password_hash) VALUES ($1, $2)
     ON CONFLICT (email) DO NOTHING RETURNING ${USER_COLUMNS}`,
    [email, passwordHash],
  )
  if (result.rowCount === 0) {
    return res.status(409).json({ error: 'Konto z tym adresem e-mail już istnieje' })
  }
  const user = result.rows[0]

  res.status(201).json({ token: createToken(user.id), user })
})

// POST /api/auth/login - check e-mail and password, return a token.
router.post('/login', passwordLimiter, async (req, res) => {
  const email = normalizeEmail(req.body?.email)
  const password = req.body?.password

  const result = await pool.query(
    `SELECT ${USER_COLUMNS}, password_hash FROM users WHERE email = $1`,
    [email],
  )
  const row = result.rows[0]

  // Same message for an unknown e-mail and a wrong password,
  // so nobody can check which e-mails have an account.
  const passwordOk = row && typeof password === 'string' && (await bcrypt.compare(password, row.password_hash))
  if (!passwordOk) {
    return res.status(401).json({ error: 'Nieprawidłowy e-mail lub hasło' })
  }

  const { password_hash: _hash, ...user } = row // every column of USER_COLUMNS, without the password hash
  res.json({ token: createToken(user.id), user })
})

// GET /api/auth/me - return the logged-in user (used to restore the session).
router.get('/me', requireAuth, async (req, res) => {
  const result = await pool.query(`SELECT ${USER_COLUMNS} FROM users WHERE id = $1`, [req.userId])
  if (result.rowCount === 0) {
    return res.status(404).json({ error: 'Użytkownik nie istnieje' })
  }
  res.json({ user: result.rows[0] })
})

// PATCH /api/auth/me - change profile settings; only the fields sent in the body change:
//   name      - display name; an empty name removes it (stored as NULL)
//   jarHidden     - true/false: hide the money jar balance (step 10b)
//   jarHintHidden - true/false: the hint about the money jar on Today was closed
router.patch('/me', requireAuth, async (req, res) => {
  const body = req.body ?? {}
  const hasName = Object.hasOwn(body, 'name')
  const rawName = body.name
  if (hasName && rawName !== null && typeof rawName !== 'string') {
    return res.status(400).json({ error: 'Nieprawidłowe imię' })
  }
  const name = hasName ? rawName?.trim() || null : null
  if (name && name.length > MAX_NAME_LENGTH) {
    return res.status(400).json({ error: `Imię może mieć najwyżej ${MAX_NAME_LENGTH} znaków` })
  }
  const jarHidden = body.jarHidden ?? null
  const jarHintHidden = body.jarHintHidden ?? null
  for (const [field, value] of [['jarHidden', jarHidden], ['jarHintHidden', jarHintHidden]]) {
    if (value !== null && typeof value !== 'boolean') {
      return res.status(400).json({ error: `Pole ${field} musi być true albo false` })
    }
  }

  // $2 = whether the name was sent (a NULL name means "remove it"); COALESCE keeps a setting that was not sent.
  const result = await pool.query(
    `UPDATE users SET name = CASE WHEN $2 THEN $1 ELSE name END, jar_hidden = COALESCE($3, jar_hidden),
       jar_hint_hidden = COALESCE($4, jar_hint_hidden)
     WHERE id = $5 RETURNING ${USER_COLUMNS}`,
    [name, hasName, jarHidden, jarHintHidden, req.userId],
  )
  if (result.rowCount === 0) {
    return res.status(404).json({ error: 'Użytkownik nie istnieje' })
  }
  res.json({ user: result.rows[0] })
})

// PUT /api/auth/password - change the password; the current password must be given.
router.put('/password', requireAuth, notForDemo, passwordLimiter, async (req, res) => {
  const { currentPassword, newPassword } = req.body ?? {}

  if (!isValidPassword(newPassword)) {
    return res.status(400).json({ error: `Nowe hasło musi mieć co najmniej ${MIN_PASSWORD_LENGTH} znaków` })
  }
  if (!(await isCurrentPassword(req.userId, currentPassword))) {
    return res.status(403).json({ error: 'Obecne hasło jest nieprawidłowe' })
  }
  if (newPassword === currentPassword) {
    return res.status(400).json({ error: 'Nowe hasło musi być inne niż obecne' })
  }

  const passwordHash = await bcrypt.hash(newPassword, 10)
  await pool.query('UPDATE users SET password_hash = $1 WHERE id = $2', [passwordHash, req.userId])
  res.status(204).end()
})

// DELETE /api/auth/me - delete the account, confirmed with the password.
// ON DELETE CASCADE in the schema removes the user's habits and their logs together with the user.
router.delete('/me', requireAuth, notForDemo, passwordLimiter, async (req, res) => {
  if (!(await isCurrentPassword(req.userId, req.body?.password))) {
    return res.status(403).json({ error: 'Hasło jest nieprawidłowe' })
  }

  await pool.query('DELETE FROM users WHERE id = $1', [req.userId])
  res.status(204).end()
})

export default router
