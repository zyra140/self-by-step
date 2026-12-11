import { Router } from 'express'

const router = Router()

// TODO: POST /api/auth/register - create a user (hash password with bcryptjs), return { token, user }
router.post('/register', (req, res) => res.status(501).json({ error: 'Not implemented' }))

// TODO: POST /api/auth/login - verify credentials, return { token, user }
router.post('/login', (req, res) => res.status(501).json({ error: 'Not implemented' }))

// TODO: GET /api/auth/me - return the current user (requireAuth)
router.get('/me', (req, res) => res.status(501).json({ error: 'Not implemented' }))

export default router
