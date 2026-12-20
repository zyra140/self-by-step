import express from 'express'
import { pool } from './db/pool.js'
import clientApp from './middleware/clientApp.js'
import { errorHandler, notFound } from './middleware/errors.js'
import authRoutes from './routes/auth.js'
import habitRoutes from './routes/habits.js'
import jarRoutes from './routes/jar.js'

const app = express()

app.disable('x-powered-by')
app.use(express.json())

app.get('/api/health', async (req, res) => {
  try {
    await pool.query('SELECT 1')
    // version = the published commit (set by Render), to see whether a new deployment is already running
    res.json({ status: 'ok', database: 'up', version: process.env.RENDER_GIT_COMMIT?.slice(0, 7) })
  } catch {
    res.status(500).json({ status: 'error', database: 'down' })
  }
})

app.use('/api/auth', authRoutes)
app.use('/api/habits', habitRoutes)
app.use('/api/jar', jarRoutes)

app.use('/api', notFound)

if (process.env.NODE_ENV === 'production') app.use(clientApp)
app.use(notFound)
app.use(errorHandler)

export default app
