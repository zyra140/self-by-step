import jwt from 'jsonwebtoken'

// Verifies the "Authorization: Bearer <token>" header and sets req.userId.
export function requireAuth(req, res, next) {
  const header = req.headers.authorization ?? ''
  const token = header.startsWith('Bearer ') ? header.slice(7) : null
  if (!token) return res.status(401).json({ error: 'Musisz się zalogować' })

  try {
    const payload = jwt.verify(token, process.env.JWT_SECRET)
    req.userId = payload.sub
    next()
  } catch {
    res.status(401).json({ error: 'Sesja wygasła, zaloguj się ponownie' })
  }
}
