import { Router } from 'express'
import { pool } from '../db/pool.js'
import {
  EDIT_WINDOW_DAYS,
  addDays,
  currentStreak,
  dateInTimeZone,
  daySummary,
  isDaySuccess,
  isInEditWindow,
  weekProgress,
  weekStart,
} from '../lib/streaks.js'
import { requireAuth } from '../middleware/auth.js'

const router = Router()
router.use(requireAuth)

const MAX_NAME_LENGTH = 100
const MAX_UNIT_LENGTH = 20
// Upper bound for targets and logged values. It also rejects Infinity (e.g. 1e400 in JSON),
// which PostgreSQL NUMERIC would store, but JSON cannot send back.
const MAX_NUMBER = 1_000_000

// The app is made for users in Poland: this time zone is used when the browser does not send its own.
const DEFAULT_TIME_ZONE = 'Europe/Warsaw'

// Columns returned to the client, the same for every query.
const HABIT_COLUMNS = 'id, name, kind, unit, target_value, days_per_week, archived, created_at'

// The user's time zone, sent by the browser in the X-Time-Zone header (see client/src/api/client.js).
// Without the header, or with an unknown zone, Polish time is used.
function userTimeZone(req) {
  const zone = req.get('X-Time-Zone')
  return dateInTimeZone(zone, new Date()) ? zone : DEFAULT_TIME_ZONE
}

// "Today" on the user's device. Used to check log changes (no future days, 7-day edit window),
// so the server allows exactly the days the user sees as allowed.
function userToday(req) {
  return dateInTimeZone(userTimeZone(req), new Date())
}

// Converts a database row (snake_case) to the JSON sent to the client (camelCase).
// pg returns NUMERIC as a string, so target_value is turned into a number.
// createdDate = the calendar day the habit was added on, in the user's time zone
// (created_at is a moment in time; the day depends on where the user is).
function toHabit(row, timeZone) {
  return {
    id: row.id,
    name: row.name,
    kind: row.kind,
    unit: row.unit,
    targetValue: row.target_value === null ? null : Number(row.target_value),
    daysPerWeek: row.days_per_week,
    archived: row.archived,
    createdAt: row.created_at,
    createdDate: dateInTimeZone(timeZone, row.created_at),
  }
}

// Converts a habit_logs row to JSON. log_date must be selected as text ('YYYY-MM-DD').
function toLog(row) {
  return { logDate: row.log_date, completed: row.completed, value: row.value === null ? null : Number(row.value) }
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

// Checks the date of a log change (save or delete). Returns a Polish error message or null.
// Only today and the 6 days before can be changed (decision from 2026-12-12, see docs/jak_to_dziala.md).
function logDateError(date, req) {
  if (!date) return 'Nieprawidłowa data'
  const today = userToday(req)
  if (date > today) return 'Nie można zapisać dnia z przyszłości'
  if (!isInEditWindow(date, today)) return `Można zmieniać tylko ostatnie ${EDIT_WINDOW_DAYS} dni`
  return null
}

// The rules of a habit decide which days are a success: kind, frequency and target.
// Once a habit has logs, its rules cannot change, so the past is never judged by new rules
// (decision from 2026-12-12). Name and unit are only labels, so they can always change.
function rulesChanged(saved, next) {
  return saved.kind !== next.kind || saved.daysPerWeek !== next.daysPerWeek || saved.targetValue !== next.targetValue
}

const RULES_LOCKED = {
  error: 'Nawyk ma już wpisy, więc nie można zmienić rodzaju, częstotliwości ani celu. Utwórz nowy nawyk.',
}

async function habitHasLogs(id) {
  const result = await pool.query('SELECT EXISTS (SELECT 1 FROM habit_logs WHERE habit_id = $1) AS has_logs', [id])
  return result.rows[0].has_logs
}

// Finds a habit of the logged-in user, or returns null (also for someone else's habit).
async function findHabit(id, req) {
  const result = await pool.query(`SELECT ${HABIT_COLUMNS} FROM habits WHERE id = $1 AND user_id = $2`, [
    id,
    req.userId,
  ])
  return result.rowCount === 0 ? null : toHabit(result.rows[0], userTimeZone(req))
}

// Loads the user's active (not archived) habits, each with its logs up to `lastDate`:
// [{ ...habit, logs: [log, ...] }]. Used by the "Today" and "History" screens.
// All logs are loaded and the results are calculated in JavaScript (lib/streaks.js).
// For a personal habit tracker this is a small amount of data.
async function loadActiveHabits(req, lastDate) {
  const habitsResult = await pool.query(
    `SELECT ${HABIT_COLUMNS} FROM habits WHERE user_id = $1 AND NOT archived ORDER BY created_at, id`,
    [req.userId],
  )
  // log_date::text gives 'YYYY-MM-DD'; without it pg returns a JS Date shifted by the time zone.
  const logsResult = await pool.query(
    `SELECT l.habit_id, l.log_date::text AS log_date, l.completed, l.value
     FROM habit_logs l JOIN habits h ON h.id = l.habit_id
     WHERE h.user_id = $1 AND NOT h.archived AND l.log_date <= $2`,
    [req.userId, lastDate],
  )

  const timeZone = userTimeZone(req)
  return habitsResult.rows.map((row) => ({
    ...toHabit(row, timeZone),
    logs: logsResult.rows.filter((log) => log.habit_id === row.id).map(toLog),
  }))
}

// The log of one day, or null.
function logOf(logs, date) {
  return logs.find((log) => log.logDate === date) ?? null
}

// GET /api/habits - all habits of the logged-in user (active and archived), oldest first.
router.get('/', async (req, res) => {
  const result = await pool.query(
    `SELECT ${HABIT_COLUMNS} FROM habits WHERE user_id = $1 ORDER BY created_at, id`,
    [req.userId],
  )
  const timeZone = userTimeZone(req)
  res.json({ habits: result.rows.map((row) => toHabit(row, timeZone)) })
})

router.get('/stats', (req, res) => res.status(501).json({ error: 'Not implemented' })) // TODO step 7

// GET /api/habits/today?date=YYYY-MM-DD - active habits for the "Today" screen.
// For each habit: today's log, whether today is a success, the current streak and the week progress.
// missingDays: earlier days of the 7-day edit window with active habits, but no log at all
// (the "Uzupełnij poprzednie dni" card), oldest first, e.g. [{ date: '2026-12-10', count: 2 }].
// Only completely empty days count: for a yes/no habit "no log" also means "not done"
// (e.g. a rest day of a 4x-a-week gym habit), so a day with some logs was not forgotten.
router.get('/today', async (req, res) => {
  const today = parseDate(req.query.date)
  if (!today) return res.status(400).json({ error: 'Podaj datę w formacie RRRR-MM-DD' })

  const habits = await loadActiveHabits(req, today)

  const todayHabits = habits.map(({ logs, ...habit }) => {
    const log = logOf(logs, today)
    return {
      ...habit,
      log,
      success: isDaySuccess(habit, log),
      streak: currentStreak(habit, logs, today),
      weekProgress: weekProgress(habit, logs, today),
    }
  })

  const missingDays = []
  for (let i = EDIT_WINDOW_DAYS - 1; i >= 1; i--) {
    const date = addDays(today, -i)
    const { active, logged } = daySummary(habits, date)
    if (active > 0 && logged === 0) missingDays.push({ date, count: active })
  }

  res.json({ date: today, habits: todayHabits, missingDays })
})

// GET /api/habits/history?date=YYYY-MM-DD - one day on the "History" screen.
//   week     - the 7 days (Mon-Sun) of the week with that date, each with daySummary() counts
//              (the client turns them into the colored dots); days after today have no logs
//   habits   - active habits that existed on that day, with the day's log and success
//   editable - whether the day is in the 7-day edit window
router.get('/history', async (req, res) => {
  const date = parseDate(req.query.date)
  if (!date) return res.status(400).json({ error: 'Podaj datę w formacie RRRR-MM-DD' })
  const today = userToday(req)
  if (date > today) return res.status(400).json({ error: 'Nie można przeglądać dni z przyszłości' })

  const habits = await loadActiveHabits(req, today)

  const monday = weekStart(date)
  const week = []
  for (let i = 0; i < 7; i++) {
    const day = addDays(monday, i)
    week.push({ date: day, ...daySummary(habits, day) })
  }

  const dayHabits = habits
    .filter((habit) => habit.createdDate <= date)
    .map(({ logs, ...habit }) => {
      const log = logOf(logs, date)
      return { ...habit, log, success: isDaySuccess(habit, log) }
    })

  res.json({ date, today, editable: isInEditWindow(date, today), week, habits: dayHabits })
})

// GET /api/habits/:id - one habit (used by the edit form).
router.get('/:id', async (req, res) => {
  const id = parseId(req.params.id)
  if (!id) return res.status(404).json(NOT_FOUND)

  const habit = await findHabit(id, req)
  if (!habit) return res.status(404).json(NOT_FOUND)
  // hasLogs tells the form whether the rules can still be changed.
  res.json({ habit: { ...habit, hasLogs: await habitHasLogs(id) } })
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
  res.status(201).json({ habit: toHabit(result.rows[0], userTimeZone(req)) })
})

// PUT /api/habits/:id - update a habit. Also used to archive / restore it (archived: true/false).
// Rules (kind, frequency, target) can change only while the habit has no logs; otherwise 409
// and the client uses POST /api/habits/:id/replace instead.
router.put('/:id', async (req, res) => {
  const id = parseId(req.params.id)
  if (!id) return res.status(404).json(NOT_FOUND)

  const { error, habit } = validateHabit(req.body)
  if (error) return res.status(400).json({ error })

  const { archived } = req.body
  if (archived !== undefined && typeof archived !== 'boolean') {
    return res.status(400).json({ error: 'Pole archived musi być true albo false' })
  }

  const saved = await findHabit(id, req)
  if (!saved) return res.status(404).json(NOT_FOUND)
  if (rulesChanged(saved, habit) && (await habitHasLogs(id))) return res.status(409).json(RULES_LOCKED)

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
  res.json({ habit: toHabit(result.rows[0], userTimeZone(req)) })
})

// POST /api/habits/:id/replace - "change the rules" of a habit that already has logs:
// archives the old habit (with its whole history) and creates a new one from the body.
// Both changes run in one transaction: either both are saved or neither (e.g. on a database error).
router.post('/:id/replace', async (req, res) => {
  const id = parseId(req.params.id)
  if (!id) return res.status(404).json(NOT_FOUND)

  const { error, habit } = validateHabit(req.body)
  if (error) return res.status(400).json({ error })

  // A transaction needs one dedicated connection from the pool for all its queries.
  const client = await pool.connect()
  try {
    await client.query('BEGIN')
    const archived = await client.query('UPDATE habits SET archived = true WHERE id = $1 AND user_id = $2', [
      id,
      req.userId,
    ])
    if (archived.rowCount === 0) {
      await client.query('ROLLBACK')
      return res.status(404).json(NOT_FOUND)
    }
    const created = await client.query(
      `INSERT INTO habits (user_id, name, kind, unit, target_value, days_per_week)
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING ${HABIT_COLUMNS}`,
      [req.userId, habit.name, habit.kind, habit.unit, habit.targetValue, habit.daysPerWeek],
    )
    await client.query('COMMIT')
    res.status(201).json({ habit: toHabit(created.rows[0], userTimeZone(req)) })
  } catch (err) {
    await client.query('ROLLBACK')
    throw err
  } finally {
    client.release() // gives the connection back to the pool
  }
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
// Allowed days: the 7-day edit window, but not before the day the habit was added.
router.put('/:id/logs/:date', async (req, res) => {
  const id = parseId(req.params.id)
  const date = parseDate(req.params.date)
  const dateError = logDateError(date, req)
  if (dateError) return res.status(400).json({ error: dateError })

  const habit = id && (await findHabit(id, req))
  if (!habit) return res.status(404).json(NOT_FOUND)
  if (date < habit.createdDate) return res.status(400).json({ error: 'Nawyk został dodany później niż ten dzień' })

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
  res.json({ log: toLog(result.rows[0]) })
})

// DELETE /api/habits/:id/logs/:date - remove the log of one day (unmark it).
// Deleting a day that has no log is not an error: the result is the same.
// The same 7-day edit window as for saving.
router.delete('/:id/logs/:date', async (req, res) => {
  const id = parseId(req.params.id)
  const date = parseDate(req.params.date)
  const dateError = logDateError(date, req)
  if (dateError) return res.status(400).json({ error: dateError })

  const habit = id && (await findHabit(id, req))
  if (!habit) return res.status(404).json(NOT_FOUND)

  await pool.query('DELETE FROM habit_logs WHERE habit_id = $1 AND log_date = $2', [habit.id, date])
  res.status(204).end()
})

export default router
