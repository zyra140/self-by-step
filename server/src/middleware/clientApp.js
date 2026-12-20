import express, { Router } from 'express'
import { fileURLToPath } from 'node:url'

// Serves the built React app (client/dist) in production, so the whole app has one address.
// During development Vite does it (port 5173).
const DIST = fileURLToPath(new URL('../../../client/dist', import.meta.url))

const router = Router()

// Files in /assets have a hash of their content in the name, so the browser can keep them for a year.
router.use('/assets', express.static(`${DIST}/assets`, { maxAge: '1y', immutable: true, fallthrough: false }))
router.use(express.static(DIST))

// Addresses like /history exist only in React Router: every other path gets index.html,
// and the app in the browser shows the right page (also "not found").
router.get('/{*path}', (req, res) => res.sendFile('index.html', { root: DIST }))

export default router
