import bcrypt from 'bcryptjs'
import { DEMO_EMAIL, DEMO_PASSWORD } from '../lib/demo.js'
import { addDays, dateInTimeZone } from '../lib/streaks.js'
import { pool } from './pool.js'

// Usage: npm run db:seed-demo
// Creates (or re-creates) a demo account with about 4 months of habit history,
// for previewing the History, Statistics and chart screens and for thesis screenshots.
// All dates are relative to today, so running it again gives fresh data.
// Run it also on the published app before showing it to somebody (README, "Deployment"): the dates get fresh
// and changes made by visitors disappear.

const TIME_ZONE = 'Europe/Warsaw'
const HISTORY_DAYS = 120

// Simple seeded pseudo-random generator (mulberry32): the same "random" history on every run.
function createRandom(seed) {
  let state = seed
  return () => {
    state = (state + 0x6d2b79f5) | 0
    let t = Math.imul(state ^ (state >>> 15), 1 | state)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}
const random = createRandom(2026)
const between = (min, max) => min + random() * (max - min)
const roundTo = (value, step) => Math.round(value / step) * step

const today = dateInTimeZone(TIME_ZONE, new Date())
const dayOfWeek = (date) => (new Date(`${date}T00:00:00Z`).getUTCDay() + 6) % 7 // 0 = Monday
const EMPTY_DAY = addDays(today, -3) // a day with no logs at all: shows the "Uzupełnij poprzednie dni" card

// Each habit: settings, how many days ago it was created (and archived), and a function that
// returns the log for a day: { completed } / { value } / { skipped: true } / null (no log).
// penaltyAmount = money jar penalty (step 10b). completed: false = marked as "not done", skipped = a planned rest day of a weekly habit (step 10a). `progress` goes from 0
// (first day) to 1 (today), so some habits get better over time, which looks good on charts.
const HABITS = [
  {
    name: 'Woda', icon: '💧', color: 'blue', kind: 'do', unit: 'ml', targetValue: 2000, daysPerWeek: 7, createdDaysAgo: HISTORY_DAYS,
    log: (date, progress) => {
      if (date === today) return { value: 750 }
      if (random() < 0.08) return null
      return { value: roundTo(between(1300, 2300) + progress * 500, 250) }
    },
  },
  {
    name: 'Sen', icon: '😴', color: 'purple', kind: 'do', unit: 'h', targetValue: 7, daysPerWeek: 7, createdDaysAgo: HISTORY_DAYS,
    log: (date) => {
      if (date === today) return { value: 7.5 }
      if (random() < 0.06) return null
      const weekend = dayOfWeek(date) >= 5 ? 1 : 0
      return { value: roundTo(between(5.5, 8) + weekend, 0.5) }
    },
  },
  {
    name: 'Bez słodyczy', icon: '🍬', color: 'pink', kind: 'avoid', unit: null, targetValue: null, daysPerWeek: 7, createdDaysAgo: HISTORY_DAYS,
    penaltyAmount: 5, // money jar (step 10b): 5 zł for every day with sweets
    log: (date, progress) => {
      if (date === today) return null
      if (random() < 0.65 + progress * 0.3) return { completed: true }
      return random() < 0.5 ? { completed: false } : null // some failures are marked as "not done"
    },
  },
  {
    name: 'Siłownia', icon: '🏋️', color: 'red', kind: 'do', unit: null, targetValue: null, daysPerWeek: 3, createdDaysAgo: HISTORY_DAYS,
    penaltyAmount: 10, // 10 zł for every missed training of the week
    // Mon/Wed/Fri as a rule, sometimes missed or moved to Saturday. Rest days are often marked
    // as skipped (at most 4 a week: only Tue, Thu, Sat and Sun are skipped).
    log: (date) => {
      const day = dayOfWeek(date)
      if ([0, 2, 4].includes(day) && random() < 0.85) return { completed: true }
      if (day === 5 && random() < 0.3) return { completed: true }
      if (date !== today && [1, 3, 5, 6].includes(day) && random() < 0.5) return { skipped: true }
      return null
    },
  },
  {
    name: 'Kawa', icon: '☕', color: 'orange', kind: 'avoid', unit: 'kawy', targetValue: 2, daysPerWeek: 7, createdDaysAgo: HISTORY_DAYS,
    log: (date) => {
      if (date === today) return { value: 1 }
      if (random() < 0.05) return null
      return { value: Math.floor(between(0, 4)) }
    },
  },
  {
    name: 'Czytanie 20 minut', icon: '📖', color: 'yellow', kind: 'do', unit: null, targetValue: null, daysPerWeek: 5, createdDaysAgo: 42,
    log: (date) => {
      if (date === today) return null
      if (random() < 0.75) return { completed: true }
      return dayOfWeek(date) >= 5 && random() < 0.6 ? { skipped: true } : null // weekend skips (max 2)
    },
  },
  {
    // Archived a month ago: shows the "Zarchiwizowane" section in Statistics.
    name: 'Bieganie', icon: '🏃', color: 'green', kind: 'do', unit: null, targetValue: null, daysPerWeek: 2, createdDaysAgo: HISTORY_DAYS,
    archivedDaysAgo: 30,
    log: (date) => ([1, 5].includes(dayOfWeek(date)) && random() < 0.7 ? { completed: true } : null),
  },
]

// Money jar deposits: [days ago, amount in zł].
const DEPOSITS = [[100, 20], [86, 25], [72, 20], [58, 25], [44, 15], [30, 20], [16, 15]]

const client = await pool.connect()
try {
  await client.query('BEGIN')
  // Deleting the user also deletes its habits and logs (ON DELETE CASCADE).
  await client.query('DELETE FROM users WHERE email = $1', [DEMO_EMAIL])
  const passwordHash = await bcrypt.hash(DEMO_PASSWORD, 10)
  const user = await client.query(
    `INSERT INTO users (email, password_hash, created_at)
     VALUES ($1, $2, ($3::date + time '08:00') AT TIME ZONE $4) RETURNING id`,
    [DEMO_EMAIL, passwordHash, addDays(today, -HISTORY_DAYS), TIME_ZONE],
  )
  const userId = user.rows[0].id

  let logCount = 0
  for (const habit of HABITS) {
    const createdDate = addDays(today, -habit.createdDaysAgo)
    const archivedDate = habit.archivedDaysAgo ? addDays(today, -habit.archivedDaysAgo) : null
    const created = await client.query(
      `INSERT INTO habits (user_id, name, kind, unit, target_value, days_per_week, archived, archived_at, created_at,
                           penalty_amount, icon, color)
       VALUES ($1, $2, $3, $4, $5, $6, $7,
               ($8::date + time '20:00') AT TIME ZONE $10,
               ($9::date + time '08:00') AT TIME ZONE $10, $11, $12, $13)
       RETURNING id`,
      [userId, habit.name, habit.kind, habit.unit, habit.targetValue, habit.daysPerWeek,
        archivedDate !== null, archivedDate, createdDate, TIME_ZONE, habit.penaltyAmount ?? null,
        habit.icon ?? null, habit.color ?? null],
    )
    const habitId = created.rows[0].id

    // Collect the logs in arrays and insert them in one query (unnest turns arrays into rows).
    const dates = []
    const completed = []
    const values = []
    const skipped = []
    const lastDate = archivedDate ?? today
    for (let date = createdDate, i = 0; date <= lastDate; date = addDays(date, 1), i++) {
      const log = date === EMPTY_DAY ? null : habit.log(date, i / habit.createdDaysAgo)
      if (!log) continue
      dates.push(date)
      completed.push(log.skipped ? false : (log.completed ?? true))
      values.push(log.value ?? null)
      skipped.push(log.skipped ?? false)
    }
    await client.query(
      `INSERT INTO habit_logs (habit_id, log_date, completed, value, skipped)
       SELECT $1, * FROM unnest($2::date[], $3::boolean[], $4::numeric[], $5::boolean[])`,
      [habitId, dates, completed, values, skipped],
    )
    logCount += dates.length
  }

  // Money jar deposits ("Wrzuciłem") about every two weeks; the latest penalties are not paid yet.
  for (const [daysAgo, amount] of DEPOSITS) {
    await client.query(
      `INSERT INTO jar_deposits (user_id, amount, created_at)
       VALUES ($1, $2, ($3::date + time '19:00') AT TIME ZONE $4)`,
      [userId, amount, addDays(today, -daysAgo), TIME_ZONE],
    )
  }

  await client.query('COMMIT')
  console.log(`Demo account ready: ${DEMO_EMAIL} / ${DEMO_PASSWORD}`)
  console.log(`${HABITS.length} habits, ${logCount} logs, history from ${addDays(today, -HISTORY_DAYS)} to ${today}.`)
} catch (err) {
  await client.query('ROLLBACK')
  throw err
} finally {
  client.release()
  await pool.end()
}
