import express from 'express'
import { pool } from './db/pool.js'
import clientApp from './middleware/clientApp.js'
import { errorHandler, notFound } from './middleware/errors.js'
import authRoutes from './routes/auth.js'
import habitRoutes from './routes/habits.js'
import jarRoutes from './routes/jar.js'

const app = express()

app.disable('x-powered-by')
// On the hosting the requests come through a proxy. The number of proxies lets Express read the real IP address
// of the user (needed by middleware/rateLimit.js). 0 = no proxy (local development).
app.set('trust proxy', Number(process.env.TRUST_PROXY_HOPS ?? 0))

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

app.use('/api', notFound)

if (process.env.NODE_ENV === 'production') app.use(clientApp)
app.use(notFound)
app.use(errorHandler)

export default app
