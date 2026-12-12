// Habit success rules and streaks.
// Pure functions: no database, no current time. Everything they need is passed in,
// so they are easy to test (see streaks.test.js).
//
// Data shapes:
//   habit = { kind: 'do' | 'avoid', targetValue: number | null, daysPerWeek: 1-7, createdDate: 'YYYY-MM-DD' }
//   log   = { logDate: 'YYYY-MM-DD', completed: boolean, value: number | null }
//   today = 'YYYY-MM-DD' (the user's local date, sent by the browser)
//
// Dates are kept as 'YYYY-MM-DD' strings and calculated in UTC,
// so daylight saving time changes never shift a day.

// ----- Date helpers -----

export function addDays(date, days) {
  const d = new Date(`${date}T00:00:00Z`)
  d.setUTCDate(d.getUTCDate() + days)
  return d.toISOString().slice(0, 10)
}

// Monday of the week that contains `date` (weeks run Monday-Sunday, as in Poland).
export function weekStart(date) {
  const dayOfWeek = new Date(`${date}T00:00:00Z`).getUTCDay() // 0 = Sunday, 1 = Monday...
  const daysSinceMonday = (dayOfWeek + 6) % 7
  return addDays(date, -daysSinceMonday)
}

// The calendar day ('YYYY-MM-DD') of the moment `now` in the given time zone (e.g. 'Europe/Warsaw').
// Returns null for an unknown time zone. The moment is passed in (the route passes new Date()),
// so tests can use any moment.
export function dateInTimeZone(timeZone, now) {
  if (typeof timeZone !== 'string' || !timeZone) return null
  try {
    const parts = new Intl.DateTimeFormat('en-US', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' })
      .formatToParts(now)
    const part = (type) => parts.find((p) => p.type === type).value
    return `${part('year')}-${part('month')}-${part('day')}`
  } catch {
    return null // Intl throws a RangeError for an unknown time zone
  }
}

// Logs can be added, changed and deleted only for the last 7 days (today and the 6 days before).
export const EDIT_WINDOW_DAYS = 7

export function isInEditWindow(date, today) {
  return date <= today && date >= addDays(today, -(EDIT_WINDOW_DAYS - 1))
}

// ----- Success of one day -----

// Rules (docs: jak_to_dziala.md, section 7):
//   yes/no habit           -> success when marked (completed)
//   numeric 'do' habit     -> success when value >= target (target is a minimum)
//   numeric 'avoid' habit  -> success when value <= target (target is a limit)
//                             (for numeric habits only the value counts, `completed` is ignored)
//   no log for the day     -> not a success, also for 'avoid' (the user confirms it)
export function isDaySuccess(habit, log) {
  if (!log) return false
  if (habit.targetValue == null) return log.completed
  if (log.value == null) return false
  return habit.kind === 'avoid' ? log.value <= habit.targetValue : log.value >= habit.targetValue
}

// Turns the list of logs into a function "was this date a success?".
function successChecker(habit, logs) {
  const logsByDate = new Map(logs.map((log) => [log.logDate, log]))
  return (date) => isDaySuccess(habit, logsByDate.get(date))
}

// First day of the habit: the day it was created, or an earlier logged day if there is one.
// Since step 5 the API rejects logs before the creation day, but logs saved earlier may still exist.
function firstDate(habit, logs) {
  return logs.reduce((first, log) => (log.logDate < first ? log.logDate : first), habit.createdDate)
}

// Number of successful days in the week starting on `monday`, counting only days up to `today`.
function successfulDaysInWeek(isSuccess, monday, today) {
  let count = 0
  for (let i = 0; i < 7; i++) {
    const date = addDays(monday, i)
    if (date <= today && isSuccess(date)) count++
  }
  return count
}

// ----- Streaks -----

// Current streak = number of consecutive successful periods, counted back from today.
// The period is a day for daily habits (daysPerWeek = 7) and a week for the others.
// The current period is "in progress": if it is already a success it counts,
// otherwise it does not break the streak and counting starts from the previous period.
// This holds even when today has surely failed (e.g. 3 coffees with a limit of 2):
// the streak drops the next day, when the period is over.
export function currentStreak(habit, logs, today) {
  const isSuccess = successChecker(habit, logs)

  if (habit.daysPerWeek === 7) {
    let day = isSuccess(today) ? today : addDays(today, -1)
    let count = 0
    // Days without a log are not a success, so the loop always stops.
    while (isSuccess(day)) {
      count++
      day = addDays(day, -1)
    }
    return { count, unit: 'day' }
  }

  const isWeekSuccess = (monday) => successfulDaysInWeek(isSuccess, monday, today) >= habit.daysPerWeek
  const firstMonday = weekStart(firstDate(habit, logs))
  let monday = weekStart(today)
  if (!isWeekSuccess(monday)) monday = addDays(monday, -7)

  let count = 0
  // A partial first week (habit added mid-week) counts only if it was a success.
  // It is the oldest week, so when it failed the loop simply ends there - nothing is broken.
  while (monday >= firstMonday && isWeekSuccess(monday)) {
    count++
    monday = addDays(monday, -7)
  }
  return { count, unit: 'week' }
}

// ----- Summary of one day (History week strip, "Uzupełnij poprzednie dni" card) -----

// habits = [{ ...habit, logs: [log, ...] }]
// Returns how many habits applied on `date` (created on or before it), how many of them
// have a log for that day and how many were a success, e.g. { active: 3, logged: 2, successful: 1 }.
export function daySummary(habits, date) {
  let active = 0
  let logged = 0
  let successful = 0
  for (const habit of habits) {
    if (habit.createdDate > date) continue // the habit did not exist yet
    active++
    const log = habit.logs.find((l) => l.logDate === date)
    if (log) logged++
    if (isDaySuccess(habit, log)) successful++
  }
  return { active, logged, successful }
}

// Progress of the current week for weekly habits, e.g. { done: 2, required: 4, isFirstWeek: false }.
// isFirstWeek = the habit started this week, but not on Monday (so fewer days were available).
// Daily habits do not need it, so they get null.
export function weekProgress(habit, logs, today) {
  if (habit.daysPerWeek === 7) return null

  const isSuccess = successChecker(habit, logs)
  const monday = weekStart(today)
  const start = firstDate(habit, logs)

  return {
    done: successfulDaysInWeek(isSuccess, monday, today),
    required: habit.daysPerWeek,
    isFirstWeek: weekStart(start) === monday && start !== monday,
  }
}
