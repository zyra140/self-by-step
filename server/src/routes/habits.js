import { Router } from 'express'
import { pool } from '../db/pool.js'
import { requireAuth } from '../middleware/auth.js'

const router = Router()
router.use(requireAuth)

const MAX_NAME_LENGTH = 100
const MAX_UNIT_LENGTH = 20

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
  if (typeof targetValue !== 'number' || !(targetValue > 0)) {
    return { error: 'Cel lub limit musi być liczbą większą od zera' }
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

// GET /api/habits - all habits of the logged-in user (active and archived), oldest first.
router.get('/', async (req, res) => {
  const result = await pool.query(
    `SELECT ${HABIT_COLUMNS} FROM habits WHERE user_id = $1 ORDER BY created_at, id`,
    [req.userId],
  )
  res.json({ habits: result.rows.map(toHabit) })
})

router.get('/stats', (req, res) => res.status(501).json({ error: 'Not implemented' })) // TODO step 7

// GET /api/habits/:id - one habit (used by the edit form).
router.get('/:id', async (req, res) => {
  const id = parseId(req.params.id)
  if (!id) return res.status(404).json(NOT_FOUND)

  const result = await pool.query(
    `SELECT ${HABIT_COLUMNS} FROM habits WHERE id = $1 AND user_id = $2`,
    [id, req.userId],
  )
  if (result.rowCount === 0) return res.status(404).json(NOT_FOUND)
  res.json({ habit: toHabit(result.rows[0]) })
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

router.put('/:id/logs/:date', (req, res) => res.status(501).json({ error: 'Not implemented' })) // TODO step 4

export default router
