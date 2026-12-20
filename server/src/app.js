import cors from 'cors'
import express from 'express'
import { pool } from './db/pool.js'
import { errorHandler, notFound } from './middleware/errors.js'
import authRoutes from './routes/auth.js'
import habitRoutes from './routes/habits.js'
import jarRoutes from './routes/jar.js'

const app = express()

app.use(cors())
app.use(express.json())

app.get('/api/health', async (req, res) => {
  try {
    await pool.query('SELECT 1')
    res.json({ status: 'ok', database: 'up' })
  } catch {
    res.status(500).json({ status: 'error', database: 'down' })
  }
})

app.use('/api/auth', authRoutes)
app.use('/api/habits', habitRoutes)
app.use('/api/jar', jarRoutes)

app.use(notFound)
app.use(errorHandler)

export default app
