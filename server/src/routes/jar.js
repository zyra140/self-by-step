// Money jar (step 10b): penalties for missed planned days, put into a real jar.
// Penalties are calculated from the logs (lib/streaks.js penalties()); only deposits are stored.
// Docs: jak_to_dziala.md, section 12.
import { Router } from 'express'
import { pool } from '../db/pool.js'
import { withUserLock } from '../db/userLock.js'
import { jarBalance, penalties } from '../lib/streaks.js'
import { requireAuth } from '../middleware/auth.js'
import { lastStatsDay, loadActiveHabits, parseDate, parseId } from './habits.js'

const router = Router()
router.use(requireAuth)

const MAX_DEPOSIT = 100_000
const RECENT_DEPOSITS = 5

// GET /api/jar?date=YYYY-MM-DD - the "Skarbonka" card on the Today screen.
//   enabled   - whether any habit (also archived) has a penalty; without one the card is hidden
//   toDeposit - due penalties not put into the jar yet (marked as not done, or older than 7 days)
//   mayCost   - penalties that will come if the user does not fill in the days without a log
//   deposited - money in the jar (sum of deposits)
//   habits    - penalties per habit, the most expensive first: [{ id, name, archived, penaltyAmount, total, missed }]
//   deposits  - the latest deposits, newest first
// The jar settled up to `today`: the penalties of every habit and the balance (used by GET and POST).
async function loadJar(req, today, db = pool) {
  const habits = await loadActiveHabits(req, today, true, db)
  let penaltyTotal = 0
  let pendingTotal = 0
  const habitPenalties = []
  for (const { logs, ...habit } of habits) {
    if (!habit.penaltyAmount) continue
    // An archived habit is settled up to its archive day.
    const end = habit.archived ? lastStatsDay(habit, logs, today) : today
    const result = penalties(habit, logs, today, end)
    penaltyTotal += result.due
    pendingTotal += result.pending
    habitPenalties.push({
      id: habit.id,
      name: habit.name,
      archived: habit.archived,
      penaltyAmount: habit.penaltyAmount,
      total: result.due + result.pending,
      missed: result.periods.reduce((sum, period) => sum + period.missed, 0),
    })
  }
  habitPenalties.sort((a, b) => b.total - a.total)

  const sumResult = await db.query(
    'SELECT COALESCE(SUM(amount), 0)::int AS total FROM jar_deposits WHERE user_id = $1',
    [req.userId],
  )
  return {
    enabled: habitPenalties.length > 0,
    ...jarBalance(penaltyTotal, pendingTotal, sumResult.rows[0].total),
    habits: habitPenalties,
  }
}

router.get('/', async (req, res) => {
  const today = parseDate(req.query.date)
  if (!today) return res.status(400).json({ error: 'Podaj datę w formacie RRRR-MM-DD' })

  const jar = await loadJar(req, today)
  const recent = await pool.query(
    'SELECT id, amount, created_at FROM jar_deposits WHERE user_id = $1 ORDER BY created_at DESC, id DESC LIMIT $2',
    [req.userId, RECENT_DEPOSITS],
  )
  res.json({
    ...jar,
    deposits: recent.rows.map((row) => ({ id: row.id, amount: row.amount, createdAt: row.created_at })),
  })
})

// POST /api/jar/deposits - "Wrzuciłem": body { amount: 30, date: 'YYYY-MM-DD' } (whole zł, the user's today).
// At most the due penalties not paid yet (toDeposit), else 409: pending penalties cannot be paid in
// advance and nothing can be paid when nothing is due (decided 2026-12-17).
router.post('/deposits', async (req, res) => {
  const amount = req.body?.amount
  if (!Number.isInteger(amount) || amount < 1 || amount > MAX_DEPOSIT) {
    return res.status(400).json({ error: `Kwota musi być pełną liczbą złotych od 1 do ${MAX_DEPOSIT}` })
  }
  const today = parseDate(req.body?.date)
  if (!today) return res.status(400).json({ error: 'Podaj datę w formacie RRRR-MM-DD' })

  // The check and the saving run under a lock, so the same penalty cannot be paid twice at the same moment.
  const { error, row } = await withUserLock(req.userId, async (db) => {
    const { toDeposit } = await loadJar(req, today, db)
    if (amount > toDeposit) {
      return { error: toDeposit === 0 ? 'Nie masz nic do wrzucenia' : `Możesz wrzucić najwyżej ${toDeposit} zł` }
    }
    const result = await db.query(
      'INSERT INTO jar_deposits (user_id, amount) VALUES ($1, $2) RETURNING id, amount, created_at',
      [req.userId, amount],
    )
    return { row: result.rows[0] }
  })
  if (error) return res.status(409).json({ error })
  res.status(201).json({ deposit: { id: row.id, amount: row.amount, createdAt: row.created_at } })
})

// DELETE /api/jar/deposits/:id - undo a deposit added by mistake.
router.delete('/deposits/:id', async (req, res) => {
  const id = parseId(req.params.id)
  if (!id) return res.status(404).json({ error: 'Nie znaleziono wpłaty' })
  const result = await pool.query('DELETE FROM jar_deposits WHERE id = $1 AND user_id = $2', [id, req.userId])
  if (result.rowCount === 0) return res.status(404).json({ error: 'Nie znaleziono wpłaty' })
  res.status(204).end()
})

export default router
