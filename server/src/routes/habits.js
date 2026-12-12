import { Router } from 'express'
import { pool } from '../db/pool.js'
import { addDays, currentStreak, isDaySuccess, weekProgress } from '../lib/streaks.js'
import { requireAuth } from '../middleware/auth.js'

const router = Router()
router.use(requireAuth)

const MAX_NAME_LENGTH = 100
const MAX_UNIT_LENGTH = 20
// Upper bound for targets and logged values. It also rejects Infinity (e.g. 1e400 in JSON),
// which PostgreSQL NUMERIC would store, but JSON cannot send back.
const MAX_NUMBER = 1_000_000

// The app is made for users in Poland. This time zone turns created_at (a moment in time)
// into the calendar day the habit was added on.
const APP_TIME_ZONE = 'Europe/Warsaw'

// Columns returned to the client, the same for every query.
const HABIT_COLUMNS = 'id, name, kind, unit, target_value, days_per_week, archived, created_at'

// Converts a database row (snake_case) to the JSON sent to the client (camelCase).
// pg returns NUMERIC as a string, so target_value is turned into a number.
function toHabit(row) {
  return {
    id: row.id,
    name: row.name,
    kind: row.kind,
    unit: row.unit,
    targetValue: row.target_value === null ? null : Number(row.target_value),
    daysPerWeek: row.days_per_week,
    archived: row.archived,
    createdAt: row.created_at,
  }
}

// Checks the habit sent by the client.
// Returns { error } with a Polish message, or { habit } with clean values ready for SQL.
function validateHabit(body) {
  const name = typeof body?.name === 'string' ? body.name.trim() : ''
  const { kind, targetValue, daysPerWeek = 7 } = body ?? {}

  if (!name) return { error: 'Podaj nazwę nawyku' }
  if (name.length > MAX_NAME_LENGTH) return { error: `Nazwa może mieć najwyżej ${MAX_NAME_LENGTH} znaków` }
  if (kind !== 'do' && kind !== 'avoid') return { error: 'Wybierz rodzaj nawyku' }
  if (!Number.isInteger(daysPerWeek) || daysPerWeek < 1 || daysPerWeek > 7) {
    return { error: 'Częstotliwość musi wynosić od 1 do 7 dni w tygodniu' }
  }

  // No target = a simple yes/no habit, so the unit is not needed either.
  if (targetValue === null || targetValue === undefined) {
    return { habit: { name, kind, unit: null, targetValue: null, daysPerWeek } }
  }

  const unit = typeof body.unit === 'string' ? body.unit.trim() : ''
  if (typeof targetValue !== 'number' || !(targetValue > 0) || targetValue > MAX_NUMBER) {
    return { error: `Cel lub limit musi być liczbą większą od zera (najwyżej ${MAX_NUMBER})` }
  }
  if (!unit) return { error: 'Podaj jednostkę, np. ml lub h' }
  if (unit.length > MAX_UNIT_LENGTH) return { error: `Jednostka może mieć najwyżej ${MAX_UNIT_LENGTH} znaków` }

  return { habit: { name, kind, unit, targetValue, daysPerWeek } }
}

// The id from the URL must be a positive integer; otherwise the habit cannot exist.
function parseId(value) {
  const id = Number(value)
  return Number.isInteger(id) && id > 0 ? id : null
}

const NOT_FOUND = { error: 'Nie znaleziono nawyku' }

// A date from the URL must be a real calendar day in the 'YYYY-MM-DD' format (e.g. not 2026-02-30).
function parseDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null
  const date = new Date(`${value}T00:00:00Z`)
  return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(value) ? value : null
}

// The browser sends the user's local date. In Poland it can be one day ahead of UTC
// (e.g. 00:30 in Warsaw is still yesterday in UTC), so "tomorrow in UTC" is the latest allowed date.
function isFutureDate(date) {
  const utcToday = new Date().toISOString().slice(0, 10)
  return date > addDays(utcToday, 1)
}

// Finds a habit of the logged-in user, or returns null (also for someone else's habit).
async function findHabit(id, userId) {
  const result = await pool.query(`SELECT ${HABIT_COLUMNS} FROM habits WHERE id = $1 AND user_id = $2`, [id, userId])
  return result.rowCount === 0 ? null : toHabit(result.rows[0])
}

// GET /api/habits - all habits of the logged-in user (active and archived), oldest first.
router.get('/', async (req, res) => {
  const result = await pool.query(
    `SELECT ${HABIT_COLUMNS} FROM habits WHERE user_id = $1 ORDER BY created_at, id`,
    [req.userId],
  )
  res.json({ habits: result.rows.map(toHabit) })
})

router.get('/stats', (req, res) => res.status(501).json({ error: 'Not implemented' })) // TODO step 7

// GET /api/habits/today?date=YYYY-MM-DD - active habits for the "Today" screen.
// For each habit: today's log, whether today is a success, the current streak and the week progress.
// All logs of the user's active habits are loaded and the streaks are calculated in JavaScript
// (lib/streaks.js). For a personal habit tracker this is a small amount of data.
router.get('/today', async (req, res) => {
  const today = parseDate(req.query.date)
  if (!today) return res.status(400).json({ error: 'Podaj datę w formacie RRRR-MM-DD' })

  const habitsResult = await pool.query(
    `SELECT ${HABIT_COLUMNS}, to_char(created_at AT TIME ZONE $2, 'YYYY-MM-DD') AS created_date
     FROM habits WHERE user_id = $1 AND NOT archived ORDER BY created_at, id`,
    [req.userId, APP_TIME_ZONE],
  )
  // log_date::text gives 'YYYY-MM-DD'; without it pg returns a JS Date shifted by the time zone.
  const logsResult = await pool.query(
    `SELECT l.habit_id, l.log_date::text AS log_date, l.completed, l.value
     FROM habit_logs l JOIN habits h ON h.id = l.habit_id
     WHERE h.user_id = $1 AND NOT h.archived AND l.log_date <= $2`,
    [req.userId, today],
  )

  const habits = habitsResult.rows.map((row) => {
    const habit = { ...toHabit(row), createdDate: row.created_date }
    const logs = logsResult.rows
      .filter((log) => log.habit_id === habit.id)
      .map((log) => ({
        logDate: log.log_date,
        completed: log.completed,
        value: log.value === null ? null : Number(log.value),
      }))
    const todayLog = logs.find((log) => log.logDate === today) ?? null

    return {
      ...habit,
      todayLog,
      success: isDaySuccess(habit, todayLog),
      streak: currentStreak(habit, logs, today),
      weekProgress: weekProgress(habit, logs, today),
    }
  })

  res.json({ date: today, habits })
})

// GET /api/habits/:id - one habit (used by the edit form).
router.get('/:id', async (req, res) => {
  const id = parseId(req.params.id)
  if (!id) return res.status(404).json(NOT_FOUND)

  const habit = await findHabit(id, req.userId)
  if (!habit) return res.status(404).json(NOT_FOUND)
  res.json({ habit })
})

// POST /api/habits - create a habit.
router.post('/', async (req, res) => {
  const { error, habit } = validateHabit(req.body)
  if (error) return res.status(400).json({ error })

  const result = await pool.query(
    `INSERT INTO habits (user_id, name, kind, unit, target_value, days_per_week)
     VALUES ($1, $2, $3, $4, $5, $6)
     RETURNING ${HABIT_COLUMNS}`,
    [req.userId, habit.name, habit.kind, habit.unit, habit.targetValue, habit.daysPerWeek],
  )
  res.status(201).json({ habit: toHabit(result.rows[0]) })
})

// PUT /api/habits/:id - update a habit. Also used to archive / restore it (archived: true/false).
router.put('/:id', async (req, res) => {
  const id = parseId(req.params.id)
  if (!id) return res.status(404).json(NOT_FOUND)

  const { error, habit } = validateHabit(req.body)
  if (error) return res.status(400).json({ error })

  const { archived } = req.body
  if (archived !== undefined && typeof archived !== 'boolean') {
    return res.status(400).json({ error: 'Pole archived musi być true albo false' })
  }

  // COALESCE keeps the current "archived" value when the client does not send it.
  const result = await pool.query(
    `UPDATE habits
     SET name = $1, kind = $2, unit = $3, target_value = $4, days_per_week = $5,
         archived = COALESCE($6, archived)
     WHERE id = $7 AND user_id = $8
     RETURNING ${HABIT_COLUMNS}`,
    [habit.name, habit.kind, habit.unit, habit.targetValue, habit.daysPerWeek, archived ?? null, id, req.userId],
  )
  if (result.rowCount === 0) return res.status(404).json(NOT_FOUND)
  res.json({ habit: toHabit(result.rows[0]) })
})

// DELETE /api/habits/:id - delete a habit; its logs are removed by ON DELETE CASCADE.
router.delete('/:id', async (req, res) => {
  const id = parseId(req.params.id)
  if (!id) return res.status(404).json(NOT_FOUND)

  const result = await pool.query('DELETE FROM habits WHERE id = $1 AND user_id = $2', [id, req.userId])
  if (result.rowCount === 0) return res.status(404).json(NOT_FOUND)
  res.status(204).end()
})

// PUT /api/habits/:id/logs/:date - save the log of one day ("insert or update").
// Yes/no habit: no body needed, the day is marked as done.
// Numeric habit: body { value: 1500 }. Whether the day is a success is calculated from the value
// and the current target (lib/streaks.js), so it is not stored.
router.put('/:id/logs/:date', async (req, res) => {
  const id = parseId(req.params.id)
  const date = parseDate(req.params.date)
  if (!date) return res.status(400).json({ error: 'Nieprawidłowa data' })
  if (isFutureDate(date)) return res.status(400).json({ error: 'Nie można zapisać dnia z przyszłości' })

  const habit = id && (await findHabit(id, req.userId))
  if (!habit) return res.status(404).json(NOT_FOUND)

  let value = null
  if (habit.targetValue != null) {
    value = req.body?.value
    if (typeof value !== 'number' || !(value >= 0) || value > MAX_NUMBER) {
      return res.status(400).json({ error: 'Wartość musi być liczbą od 0 wzwyż' })
    }
  }

  // UNIQUE (habit_id, log_date) allows one log per day; ON CONFLICT updates the existing one.
  const result = await pool.query(
    `INSERT INTO habit_logs (habit_id, log_date, completed, value)
     VALUES ($1, $2, true, $3)
     ON CONFLICT (habit_id, log_date) DO UPDATE SET completed = true, value = EXCLUDED.value
     RETURNING log_date::text AS log_date, completed, value`,
    [habit.id, date, value],
  )
  const log = result.rows[0]
  res.json({
    log: { logDate: log.log_date, completed: log.completed, value: log.value === null ? null : Number(log.value) },
  })
})

// DELETE /api/habits/:id/logs/:date - remove the log of one day (unmark it).
// Deleting a day that has no log is not an error: the result is the same.
router.delete('/:id/logs/:date', async (req, res) => {
  const id = parseId(req.params.id)
  const date = parseDate(req.params.date)
  if (!date) return res.status(400).json({ error: 'Nieprawidłowa data' })

  const habit = id && (await findHabit(id, req.userId))
  if (!habit) return res.status(404).json(NOT_FOUND)

  await pool.query('DELETE FROM habit_logs WHERE habit_id = $1 AND log_date = $2', [habit.id, date])
  res.status(204).end()
})

export default router
