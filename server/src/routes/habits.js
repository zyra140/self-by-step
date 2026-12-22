import { Router } from 'express'
import { pool } from '../db/pool.js'
import { withUserLock } from '../db/userLock.js'
import { successSeries, valueSeries, weekdayDetails, weekdaySeries, weeklyAverages } from '../lib/charts.js'
import {
  EDIT_WINDOW_DAYS,
  MAX_CALENDAR_DAYS,
  addDays,
  averageValue,
  calendarDays,
  canSkip,
  completionRate,
  currentStreak,
  dateInTimeZone,
  daySummary,
  isDaySuccess,
  isInEditWindow,
  longestStreak,
  penalties,
  skipsInWeek,
  weekProgress,
  weekStart,
  dayStatuses,
  weekStatuses,
  withAutoMarks,
} from '../lib/streaks.js'
import { requireAuth } from '../middleware/auth.js'

const router = Router()
router.use(requireAuth)

// A habit name is a short label (e.g. "Czytanie 20 minut"); 40 characters fit in two lines on a phone.
const MAX_NAME_LENGTH = 40
const MAX_UNIT_LENGTH = 20
// Upper bound for targets and logged values. It also rejects Infinity (e.g. 1e400 in JSON),
// which PostgreSQL NUMERIC would store, but JSON cannot send back.
const MAX_NUMBER = 1_000_000
// Upper bound for the money jar penalty of a habit (whole zł, step 10b).
const MAX_PENALTY = 10_000
// The look of a habit (optional): an emoji icon and a color from fixed lists. The same lists are in
// client/src/utils/habitLooks.js (the form shows them); the server accepts nothing else, so the
// database never holds a random text or a color the interface cannot show.
const HABIT_ICONS = [
  '💧', '😴', '🚶', '🏃', '🏋️', '🚴', '🧘', '📖', '✍️', '🎯',
  '🍎', '🥗', '🍬', '☕', '🍺', '🚭', '📱', '💊', '🦷', '🌱',
  '🧠', '💻', '🎵', '🎨', '🧹', '💰', '🙏', '🌅', '⏰', '🛌',
  '🍳', '🥛', '🍷', '🍔', '🎮', '📺', '🚿', '🧴', '🐕', '📞',
]
const HABIT_COLORS = ['blue', 'teal', 'green', 'yellow', 'orange', 'red', 'pink', 'purple']

// The app is made for users in Poland: this time zone is used when the browser does not send its own.
const DEFAULT_TIME_ZONE = 'Europe/Warsaw'

// Columns returned to the client, the same for every query.
const HABIT_COLUMNS =
  'id, name, kind, unit, target_value, days_per_week, penalty_amount, icon, color, archived, archived_at, created_at'

// The user's time zone, sent by the browser in the X-Time-Zone header (see client/src/api/client.js).
// Without the header, or with an unknown zone, Polish time is used.
export function userTimeZone(req) {
  const zone = req.get('X-Time-Zone')
  return dateInTimeZone(zone, new Date()) ? zone : DEFAULT_TIME_ZONE
}

// "Today" on the user's device. Used to check log changes (no future days, 7-day edit window),
// so the server allows exactly the days the user sees as allowed.
export function userToday(req) {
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
    penaltyAmount: row.penalty_amount,
    icon: row.icon,
    color: row.color,
    archived: row.archived,
    createdAt: row.created_at,
    createdDate: dateInTimeZone(timeZone, row.created_at),
    archivedDate: row.archived_at ? dateInTimeZone(timeZone, row.archived_at) : null,
  }
}

// Converts a habit_logs row to JSON. log_date must be selected as text ('YYYY-MM-DD').
function toLog(row) {
  return {
    logDate: row.log_date,
    completed: row.completed,
    value: row.value === null ? null : Number(row.value),
    skipped: row.skipped,
  }
}

// Checks the habit sent by the client.
// Returns { error } with a Polish message, or { habit } with clean values ready for SQL.
function validateHabit(body) {
  const name = typeof body?.name === 'string' ? body.name.trim() : ''
  const { kind, targetValue, daysPerWeek = 7, penaltyAmount = null, icon = null, color = null } = body ?? {}
  const look = { icon, color }

  if (!name) return { error: 'Podaj nazwę nawyku' }
  if (name.length > MAX_NAME_LENGTH) return { error: `Nazwa może mieć najwyżej ${MAX_NAME_LENGTH} znaków` }
  if (kind !== 'do' && kind !== 'avoid') return { error: 'Wybierz rodzaj nawyku' }
  if (!Number.isInteger(daysPerWeek) || daysPerWeek < 1 || daysPerWeek > 7) {
    return { error: 'Częstotliwość musi wynosić od 1 do 7 dni w tygodniu' }
  }
  if (penaltyAmount !== null && (!Number.isInteger(penaltyAmount) || penaltyAmount < 1 || penaltyAmount > MAX_PENALTY)) {
    return { error: `Kara musi być pełną kwotą od 1 do ${MAX_PENALTY} zł` }
  }
  if (icon !== null && !HABIT_ICONS.includes(icon)) return { error: 'Wybierz ikonę z listy' }
  if (color !== null && !HABIT_COLORS.includes(color)) return { error: 'Wybierz kolor z listy' }

  // No target = a simple yes/no habit, so the unit is not needed either.
  if (targetValue === null || targetValue === undefined) {
    return { habit: { name, kind, unit: null, targetValue: null, daysPerWeek, penaltyAmount, ...look } }
  }

  const unit = typeof body.unit === 'string' ? body.unit.trim() : ''
  if (typeof targetValue !== 'number' || !(targetValue > 0) || targetValue > MAX_NUMBER) {
    return { error: `Cel lub limit musi być liczbą większą od zera (najwyżej ${MAX_NUMBER})` }
  }
  if (!unit) return { error: 'Podaj jednostkę, np. ml lub h' }
  if (unit.length > MAX_UNIT_LENGTH) return { error: `Jednostka może mieć najwyżej ${MAX_UNIT_LENGTH} znaków` }
  // a unit of digits only ("1212") would look like a second number: "1221 / 1221 1212"
  if (!/\p{L}/u.test(unit)) return { error: 'Jednostka musi zawierać literę, np. ml albo km' }

  return { habit: { name, kind, unit, targetValue, daysPerWeek, penaltyAmount, ...look } }
}

// The id from the URL must be a positive integer that fits in the INTEGER column; otherwise it cannot exist.
const MAX_ID = 2_147_483_647
export function parseId(value) {
  const id = Number(value)
  return Number.isInteger(id) && id > 0 && id <= MAX_ID ? id : null
}

const NOT_FOUND = { error: 'Nie znaleziono nawyku' }

// A date from the URL must be a real calendar day in the 'YYYY-MM-DD' format (e.g. not 2026-02-30).
export function parseDate(value) {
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

// The rules of a habit decide which days are a success: kind, frequency and target;
// the money jar penalty (step 10b) decides what a failed day costs. Once a habit has logs, its rules cannot change, so the past is never judged by new rules
// (decision from 2026-12-12). Name and unit are only labels, so they can always change.
function rulesChanged(saved, next) {
  return (
    saved.kind !== next.kind ||
    saved.daysPerWeek !== next.daysPerWeek ||
    saved.targetValue !== next.targetValue ||
    saved.penaltyAmount !== next.penaltyAmount
  )
}

const RULES_LOCKED = {
  error: 'Nawyk ma już wpisy, więc nie można zmienić rodzaju, częstotliwości, celu ani kary. Utwórz nowy nawyk.',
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
// [{ ...habit, logs: [log, ...] }]. Used by the "Today" and "History" screens;
// the statistics also need archived habits (includeArchived = true).
// All logs are loaded and the results are calculated in JavaScript (lib/streaks.js).
// For a personal habit tracker this is a small amount of data.
// Days left unmarked get an automatic mark (withAutoMarks()), so every screen shows and counts them the same way.
// db = the connection to use: the pool, or the connection of a transaction (withUserLock).
export async function loadActiveHabits(req, lastDate, includeArchived = false, db = pool) {
  // $2 = true turns the archived filter off.
  const habitsResult = await db.query(
    `SELECT ${HABIT_COLUMNS} FROM habits WHERE user_id = $1 AND ($2 OR NOT archived) ORDER BY created_at, id`,
    [req.userId, includeArchived],
  )
  // log_date::text gives 'YYYY-MM-DD'; without it pg returns a JS Date shifted by the time zone.
  const logsResult = await db.query(
    `SELECT l.habit_id, l.log_date::text AS log_date, l.completed, l.value, l.skipped
     FROM habit_logs l JOIN habits h ON h.id = l.habit_id
     WHERE h.user_id = $1 AND ($3 OR NOT h.archived) AND l.log_date <= $2`,
    [req.userId, lastDate, includeArchived],
  )

  const timeZone = userTimeZone(req)
  return habitsResult.rows.map((row) => {
    const habit = toHabit(row, timeZone)
    const logs = logsResult.rows.filter((log) => log.habit_id === row.id).map(toLog)
    return { ...habit, logs: withAutoMarks(habit, logs, lastStatsDay(habit, logs, lastDate)) }
  })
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

// Periods of the statistics screen: last 7 days, last 30 days, or the whole history ('all').
const STATS_PERIODS = { 7: 7, 30: 30, all: null }

// The last day of a habit's statistics: today, or the archive day for an archived habit.
// Habits archived before step 7 have no archive date, so their last log is used instead.
export function lastStatsDay(habit, logs, today) {
  if (!habit.archived) return today
  const lastLog = logs.reduce((last, log) => (log.logDate > last ? log.logDate : last), habit.createdDate)
  const end = habit.archivedDate ?? lastLog
  return end < today ? end : today
}

// Reads ?date= and ?days= of the statistics endpoints. Returns { today, periodKey, from } (from = null
// for 'all') or { error }.
function parseStatsQuery(req) {
  const today = parseDate(req.query.date)
  if (!today) return { error: 'Podaj datę w formacie RRRR-MM-DD' }
  const periodKey = req.query.days ?? '30'
  if (!Object.hasOwn(STATS_PERIODS, periodKey)) return { error: 'Okres musi wynosić 7, 30 albo all' }
  const days = STATS_PERIODS[periodKey]
  return { today, periodKey, from: days ? addDays(today, -(days - 1)) : null }
}

// First day of the charts: the day the oldest habit was added, or the start of the period if that is later
// (a new user with habits from today sees today only, not 30 empty days).
function chartStart(habits, from, today) {
  const oldest = habits.reduce((first, habit) => (habit.createdDate < first ? habit.createdDate : first), today)
  return from && from > oldest ? from : oldest
}

// The habits with `lastDate`, needed by the functions in lib/charts.js.
function addLastDate(habits, today) {
  return habits.map((habit) => ({ ...habit, lastDate: lastStatsDay(habit, habit.logs, today) }))
}

// Chart data for GET /api/habits/stats. The charts start on chartStart(): the start of the period, but never
// before the day the oldest habit was added. Returns null when the user has no habits.
// `days`: the status of every habit on every day, for the day preview (null for 'all').
// withWeekdays: whether to add the "Dni tygodnia" chart (not for 7 days, where each weekday
// would be a single day, the same as the "Udane nawyki" chart).
function chartData(habits, from, today, withWeekdays) {
  if (habits.length === 0) return null
  const start = chartStart(habits, from, today)
  const unit = from ? 'day' : 'week'
  const withLastDay = addLastDate(habits, today)

  const dailySuccess = successSeries(withLastDay, start, today)
  const success = unit === 'week' ? weeklyAverages(dailySuccess, ['successful', 'active']) : dailySuccess
  const weekdays = withWeekdays
    ? weekdaySeries(dailySuccess, today)
    : null

  const values = {}
  for (const habit of habits) {
    if (habit.archived || habit.targetValue == null) continue
    const points = valueSeries(habit, start, today)
    values[habit.id] = unit === 'week' ? weeklyAverages(points, ['value']) : points
  }
  // The day preview under the "Udane nawyki" chart (days only): every habit's status on every day,
  // e.g. { id, name, icon, color, statuses: { '2026-12-14': 'done', ... } }. Archived habits end on their
  // last day, so the preview shows the same habits as the bar.
  const days =
    unit === 'day'
      ? withLastDay
          .filter((habit) => habit.lastDate >= start)
          .map(({ id, name, icon, color, logs, ...habit }) => ({
            id,
            name,
            icon,
            color,
            statuses: dayStatuses({ id, ...habit }, logs, start, habit.lastDate, today),
          }))
      : null
  return { unit, success, values, weekdays, days }
}

// Money jar penalties for the stats screen: failed days on or after `from` (null = all).
function penaltiesInPeriod(habits, from, today) {
  const withPenalty = habits.filter((habit) => habit.penaltyAmount)
  if (withPenalty.length === 0) return null

  let total = 0
  let top = null
  for (const { logs, ...habit } of withPenalty) {
    const end = habit.archived ? lastStatsDay(habit, logs, today) : today
    const days = penalties(habit, logs, today, end).days.filter((day) => !from || day >= from)
    const habitTotal = days.length * habit.penaltyAmount
    total += habitTotal
    if (habitTotal > 0 && (!top || habitTotal > top.total)) top = { habitId: habit.id, name: habit.name, total: habitTotal }
  }
  return { total, top }
}

// GET /api/habits/stats?date=YYYY-MM-DD&days=7|30|all - the "Statystyki" screen.
//   summary - average completion rate of the active habits and the active habit with the longest
//             current streak (weeks compared as 7 days each)
//   habits  - per habit: completion rate, average (numeric habits), current streak (active only)
//             and the record. Archived habits are included only if they have days in the period.
//   penalties - money jar (step 10b): penalties of the failed days in the stats period and the habit
//             that cost the most, e.g. { total: 40, top: { habitId, name, total: 30 } }; null when no habit
//             has a penalty
//   chart   - data for the charts (step 8, lib/charts.js): unit 'day' (7 and 30 days) or 'week'
//             ('all': weekly averages, daily points would be too many), `success` = successful and
//             active habits per point, `values` = { habitId: points } for active numeric habits,
//             `weekdays` = success rate per weekday (30 days and 'all' only, else null).
// Rules: lib/streaks.js (completionRate, averageValue, longestStreak), docs: jak_to_dziala.md, section 10.
router.get('/stats', async (req, res) => {
  const { error, today, periodKey, from } = parseStatsQuery(req)
  if (error) return res.status(400).json({ error })

  const habits = await loadActiveHabits(req, today, true)

  const habitStats = habits
    .map(({ logs, ...habit }) => {
      const end = lastStatsDay(habit, logs, today)
      return {
        ...habit,
        rate: completionRate(habit, logs, from, end),
        average: averageValue(habit, logs, from, end),
        currentStreak: habit.archived ? null : currentStreak(habit, logs, today),
        longestStreak: longestStreak(habit, logs, end),
      }
    })
    .filter((habit) => !habit.archived || habit.rate.countedDays > 0)

  const active = habitStats.filter((habit) => !habit.archived)
  const rates = active.map((habit) => habit.rate.percent).filter((percent) => percent !== null)
  const averageRate = rates.length > 0 ? Math.round(rates.reduce((sum, p) => sum + p, 0) / rates.length) : null

  const inDays = (streak) => (streak.unit === 'week' ? streak.count * 7 : streak.count)
  const best = active.reduce(
    (top, habit) => (!top || inDays(habit.currentStreak) > inDays(top.currentStreak) ? habit : top),
    null,
  )
  const bestStreak =
    best && best.currentStreak.count > 0 ? { habitId: best.id, name: best.name, ...best.currentStreak } : null

  res.json({
    date: today,
    period: periodKey,
    from,
    summary: { rate: averageRate, bestStreak },
    penalties: penaltiesInPeriod(habits, from, today),
    habits: habitStats,
    chart: chartData(habits, from, today, periodKey !== '7'),
  })
})

// GET /api/habits/stats/weekday/:weekday?date=YYYY-MM-DD&days=30|all - one bar of the "Dni tygodnia" chart
// in detail (1 = Monday ... 7 = Sunday): which habits were done on which dates (lib/charts.js weekdayDetails()).
router.get('/stats/weekday/:weekday', async (req, res) => {
  const { error, today, periodKey, from } = parseStatsQuery(req)
  if (error) return res.status(400).json({ error })
  if (!/^[1-7]$/.test(req.params.weekday)) {
    return res.status(400).json({ error: 'Dzień tygodnia musi być liczbą od 1 do 7' })
  }
  const weekday = Number(req.params.weekday)
  const habits = addLastDate(await loadActiveHabits(req, today, true), today)
  res.json({ weekday, period: periodKey, ...weekdayDetails(habits, weekday, chartStart(habits, from, today), today) })
})

// GET /api/habits/today?date=YYYY-MM-DD - active habits for the "Today" screen.
// For each habit: today's log, whether today is a success, the current streak, the week progress and
// the statuses of the 7 days of this week (the "Ten tydzień" card).
// missingDays: earlier days of the 7-day edit window with active habits, but nothing marked by the user
// (the "Uzupełnij poprzednie dni" card), oldest first, e.g. [{ date: '2026-12-10', count: 2 }].
// Only days with no marks count: a day with some of them was not forgotten. Rest days do not count either.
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
      week: weekStatuses(habit, logs, today),
      skips: skipsInWeek(habit, logs, today),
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

// Reads the `from` and `to` dates of a calendar: { from, to } or { error }.
function parseRange(query) {
  const from = parseDate(query.from)
  const to = parseDate(query.to)
  if (!from || !to) return { error: 'Podaj daty from i to w formacie RRRR-MM-DD' }
  if (from > to) return { error: 'Data from nie może być późniejsza niż to' }
  if (to > addDays(from, MAX_CALENDAR_DAYS - 1)) return { error: `Zakres może mieć najwyżej ${MAX_CALENDAR_DAYS} dni` }
  return { from, to }
}

// GET /api/habits/calendar?from=YYYY-MM-DD&to=YYYY-MM-DD - day statuses for the History calendar
// (week strip, month view and the yearly activity tracker): calendarDays() in lib/streaks.js,
// i.e. daySummary() counts + `editable` for every day of the range up to today.
// Only active habits count, like everywhere on the History screen. At most MAX_CALENDAR_DAYS days.
router.get('/calendar', async (req, res) => {
  const { from, to, error } = parseRange(req.query)
  if (error) return res.status(400).json({ error })

  const today = userToday(req)
  const habits = await loadActiveHabits(req, today)
  res.json({ today, days: calendarDays(habits, from, to, today) })
})

// GET /api/habits/overview?from=YYYY-MM-DD&to=YYYY-MM-DD - every active habit with the status of each day
// (dayStatuses() in lib/streaks.js): the "Jak mi idzie" card on Today, week and month view.
router.get('/overview', async (req, res) => {
  const { from, to, error } = parseRange(req.query)
  if (error) return res.status(400).json({ error })

  const today = userToday(req)
  const habits = await loadActiveHabits(req, today)
  res.json({
    habits: habits.map(({ logs, ...habit }) => ({ ...habit, statuses: dayStatuses(habit, logs, from, to, today) })),
  })
})

// GET /api/habits/history?date=YYYY-MM-DD - one day on the "History" screen.
//   habits   - active habits that existed on that day, with the day's log, success and
//              skips ({ used, allowed } in that week, null for daily habits)
//              and isPast (the day is over, so a number below the target is a failure)
//   editable - whether the day is in the 7-day edit window
router.get('/history', async (req, res) => {
  const date = parseDate(req.query.date)
  if (!date) return res.status(400).json({ error: 'Podaj datę w formacie RRRR-MM-DD' })
  const today = userToday(req)
  if (date > today) return res.status(400).json({ error: 'Nie można przeglądać dni z przyszłości' })

  const habits = await loadActiveHabits(req, today)

  const dayHabits = habits
    .filter((habit) => habit.createdDate <= date)
    .map(({ logs, ...habit }) => {
      const log = logOf(logs, date)
      return { ...habit, log, success: isDaySuccess(habit, log), skips: skipsInWeek(habit, logs, date), isPast: date < today }
    })

  res.json({ date, today, editable: isInEditWindow(date, today), habits: dayHabits })
})

// How many weeks the activity tracker of one habit covers (the same as the History tracker).
const HEATMAP_WEEKS = 53

// GET /api/habits/:id/details?date=YYYY-MM-DD - the habit details page (/habits/:id).
// Everything is calculated by the same functions as on the other screens (no new rules):
//   currentStreak / longestStreak - streaks (currentStreak is null for an archived habit)
//   rate    - completion rate of the last 30 days (`month`) and of the whole history (`all`)
//   average - the same two periods for numeric habits (null for yes/no habits)
//   days    - calendarDays() of this one habit for its activity tracker (the last 53 weeks)
//   statuses - the same weeks for its month calendar: { [date]: status }
//   values  - valueSeries() of the last 30 days for numeric habits (null for yes/no habits)
// For an archived habit every period ends on the archive day (lastStatsDay), like in the statistics.
router.get('/:id/details', async (req, res) => {
  const id = parseId(req.params.id)
  if (!id) return res.status(404).json(NOT_FOUND)
  const today = parseDate(req.query.date)
  if (!today) return res.status(400).json({ error: 'Podaj datę w formacie RRRR-MM-DD' })

  const habit = await findHabit(id, req)
  if (!habit) return res.status(404).json(NOT_FOUND)
  const logsResult = await pool.query(
    `SELECT log_date::text AS log_date, completed, value, skipped
     FROM habit_logs WHERE habit_id = $1 AND log_date <= $2`,
    [id, today],
  )
  const savedLogs = logsResult.rows.map(toLog)

  const end = lastStatsDay(habit, savedLogs, today)
  const logs = withAutoMarks(habit, savedLogs, end)
  const monthFrom = addDays(end, -29)
  const yearFrom = addDays(weekStart(today), -(HEATMAP_WEEKS - 1) * 7)
  const withLogs = { ...habit, logs }

  res.json({
    habit,
    today,
    currentStreak: habit.archived ? null : currentStreak(habit, logs, today),
    longestStreak: longestStreak(habit, logs, end),
    rate: { month: completionRate(habit, logs, monthFrom, end), all: completionRate(habit, logs, null, end) },
    average:
      habit.targetValue == null
        ? null
        : { month: averageValue(habit, logs, monthFrom, end), all: averageValue(habit, logs, null, end) },
    days: calendarDays([withLogs], yearFrom, end, today),
    statuses: dayStatuses(habit, logs, yearFrom, end, today),
    values: habit.targetValue == null ? null : valueSeries(withLogs, monthFrom, end),
  })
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

// The INSERT shared by "create" and "replace", with its values in the same order.
const INSERT_HABIT = `INSERT INTO habits (user_id, name, kind, unit, target_value, days_per_week, penalty_amount, icon, color)
  VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
  RETURNING ${HABIT_COLUMNS}`

function insertValues(userId, habit) {
  return [
    userId, habit.name, habit.kind, habit.unit, habit.targetValue, habit.daysPerWeek, habit.penaltyAmount,
    habit.icon, habit.color,
  ]
}

// Two active habits cannot have the same name (letter case ignored, "Woda" = "woda"), so they are never
// confused on the Today list. Archived habits do not count: "replace" archives the old habit and creates
// a new one with the same name. exceptId = the habit being edited (it may keep its own name).
const NAME_TAKEN = { error: 'Masz już nawyk o tej nazwie' }

async function nameTaken(db, userId, name, exceptId = 0) {
  const result = await db.query(
    'SELECT 1 FROM habits WHERE user_id = $1 AND NOT archived AND lower(name) = lower($2) AND id <> $3',
    [userId, name, exceptId],
  )
  return result.rowCount > 0
}

// POST /api/habits - create a habit (409 when an active habit already has this name).
router.post('/', async (req, res) => {
  const { error, habit } = validateHabit(req.body)
  if (error) return res.status(400).json({ error })
  if (await nameTaken(pool, req.userId, habit.name)) return res.status(409).json(NAME_TAKEN)

  const result = await pool.query(INSERT_HABIT, insertValues(req.userId, habit))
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
  // the habit stays (or becomes, when restored) active: its name must not be taken by another active habit
  const staysActive = !(archived ?? saved.archived)
  if (staysActive && (await nameTaken(pool, req.userId, habit.name, id))) return res.status(409).json(NAME_TAKEN)

  // A restored habit was paused: its days in the archive are saved as skipped, so they are not failures.
  if (saved.archived && archived === false && saved.archivedDate) {
    await pool.query(
      `INSERT INTO habit_logs (habit_id, log_date, completed, skipped)
       SELECT $1, day::date, false, true FROM generate_series($2::date, $3::date, interval '1 day') AS day
       ON CONFLICT (habit_id, log_date) DO NOTHING`,
      [id, saved.archivedDate, addDays(userToday(req), -1)],
    )
  }

  // COALESCE keeps the current "archived" value when the client does not send it.
// archived_at: set when the habit is archived (kept if it already was), cleared when it is restored.
  const result = await pool.query(
    `UPDATE habits
     SET name = $1, kind = $2, unit = $3, target_value = $4, days_per_week = $5, penalty_amount = $9,
         icon = $10, color = $11,
         archived = COALESCE($6, archived),
         archived_at = CASE WHEN $6 IS NULL THEN archived_at
                            WHEN $6 THEN COALESCE(archived_at, now())
                            ELSE NULL END
     WHERE id = $7 AND user_id = $8
     RETURNING ${HABIT_COLUMNS}`,
    [
      habit.name, habit.kind, habit.unit, habit.targetValue, habit.daysPerWeek,
      archived ?? null, id, req.userId, habit.penaltyAmount, habit.icon, habit.color,
    ],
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
    const archived = await client.query(
      `UPDATE habits SET archived = true, archived_at = COALESCE(archived_at, now())
       WHERE id = $1 AND user_id = $2`,
      [id, req.userId],
    )
    if (archived.rowCount === 0) {
      await client.query('ROLLBACK')
      return res.status(404).json(NOT_FOUND)
    }
    // the old habit is archived now, so it may share the name with the new one
    if (await nameTaken(client, req.userId, habit.name)) {
      await client.query('ROLLBACK')
      return res.status(409).json(NAME_TAKEN)
    }
    const created = await client.query(INSERT_HABIT, insertValues(req.userId, habit))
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

// Whether the day can still be skipped, given the other skipped and rest days of its week.
// The day's own mark is left out, so a skipped day can be skipped again.
async function hasSkipLeft(db, habit, date, today) {
  const monday = weekStart(date)
  const weekLogs = await db.query(
    `SELECT log_date::text AS log_date, completed, value, skipped FROM habit_logs
     WHERE habit_id = $1 AND log_date BETWEEN $2 AND $3`,
    [habit.id, monday, addDays(monday, 6)],
  )
  const marks = withAutoMarks(habit, weekLogs.rows.map(toLog), today)
  return canSkip(habit, marks.filter((log) => log.logDate !== date), date)
}

// PUT /api/habits/:id/logs/:date - save the log of one day ("insert or update").
// Yes/no habit: body { status: 'done' | 'missed' | 'skipped' }; no body = 'done'.
// Numeric habit: body { value: 1500 } or { status: 'skipped' }. Whether the day is a success is
// calculated from the value and the target (lib/streaks.js), so it is not stored.
// 'missed' = "not done" (completed = false); 'skipped' = a planned rest day of a weekly habit,
// at most 7 - daysPerWeek per week (step 10a, lib/streaks.js skipsInWeek()).
// Allowed days: the 7-day edit window, but not before the day the habit was added.
router.put('/:id/logs/:date', async (req, res) => {
  const id = parseId(req.params.id)
  const date = parseDate(req.params.date)
  const dateError = logDateError(date, req)
  if (dateError) return res.status(400).json({ error: dateError })

  const habit = id && (await findHabit(id, req))
  if (!habit) return res.status(404).json(NOT_FOUND)
  if (date < habit.createdDate) return res.status(400).json({ error: 'Nawyk został dodany później niż ten dzień' })

  const isNumeric = habit.targetValue != null
  const status = req.body?.status ?? (isNumeric ? 'value' : 'done')
  let value = null

  if (status === 'skipped') {
    if (habit.daysPerWeek === 7) {
      return res.status(400).json({ error: 'Pominąć można tylko nawyk, który nie jest codzienny' })
    }
  } else if (isNumeric) {
    value = req.body?.value
    if (typeof value !== 'number' || !(value >= 0) || value > MAX_NUMBER) {
      return res.status(400).json({ error: 'Wartość musi być liczbą od 0 do 1 000 000' })
    }
  } else if (status !== 'done' && status !== 'missed') {
    return res.status(400).json({ error: 'Nieprawidłowy stan wpisu' })
  }

  // done: completed; missed and skipped: not completed (numeric: only the value counts).
  const completed = status !== 'missed' && status !== 'skipped'
  const skipped = status === 'skipped'

  // UNIQUE (habit_id, log_date) allows one log per day; ON CONFLICT updates the existing one.
  const save = (db) =>
    db.query(
      `INSERT INTO habit_logs (habit_id, log_date, completed, value, skipped)
       VALUES ($1, $2, $3, $4, $5)
       ON CONFLICT (habit_id, log_date)
         DO UPDATE SET completed = EXCLUDED.completed, value = EXCLUDED.value, skipped = EXCLUDED.skipped
       RETURNING log_date::text AS log_date, completed, value, skipped`,
      [habit.id, date, completed, value, skipped],
    )

  // A skip counts the other skips of that week first, so the check and the saving run under a lock.
  const result = skipped
    ? await withUserLock(req.userId, async (db) => ((await hasSkipLeft(db, habit, date, userToday(req))) ? save(db) : null))
    : await save(pool)
  if (!result) {
    const allowed = 7 - habit.daysPerWeek
    return res.status(409).json({ error: `W tym tygodniu wykorzystano już wszystkie dni wolne (${allowed} z ${allowed})` })
  }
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
