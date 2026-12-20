import jwt from 'jsonwebtoken'
import { pool } from '../db/pool.js'

const SESSION_EXPIRED = { error: 'Sesja wygasła, zaloguj się ponownie' }

// Verifies the "Authorization: Bearer <token>" header and sets req.userId.
// A token stays valid for 7 days, also after the account was deleted (e.g. on another device),
// so the user must still exist.
export async function requireAuth(req, res, next) {
  const header = req.headers.authorization ?? ''
  const token = header.startsWith('Bearer ') ? header.slice(7) : null
  if (!token) return res.status(401).json({ error: 'Musisz się zalogować' })

  let payload
  try {
    payload = jwt.verify(token, process.env.JWT_SECRET)
  } catch {
    return res.status(401).json(SESSION_EXPIRED)
  }
  const result = await pool.query('SELECT 1 FROM users WHERE id = $1', [payload.sub])
  if (result.rowCount === 0) return res.status(401).json(SESSION_EXPIRED)

  req.userId = payload.sub
  next()
}
