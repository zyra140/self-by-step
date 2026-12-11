import { Router } from 'express'
import { requireAuth } from '../middleware/auth.js'

const router = Router()
router.use(requireAuth)

const notImplemented = (req, res) => res.status(501).json({ error: 'Not implemented' })

router.get('/', notImplemented)          // TODO: list the user's habits (+ today's status)
router.post('/', notImplemented)         // TODO: create a habit
router.put('/:id', notImplemented)       // TODO: update a habit
router.delete('/:id', notImplemented)    // TODO: delete a habit
router.put('/:id/logs/:date', notImplemented) // TODO: mark a habit as done/not done for a date
router.get('/stats', notImplemented)     // TODO: streaks and completion rates

export default router
