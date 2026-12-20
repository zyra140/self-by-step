// Habit success rules and streaks.
// Pure functions: no database, no current time. Everything they need is passed in,
// so they are easy to test (see streaks.test.js).
//
// Data shapes:
//   habit = { kind: 'do' | 'avoid', targetValue: number | null, daysPerWeek: 1-7, createdDate: 'YYYY-MM-DD' }
//   log   = { logDate: 'YYYY-MM-DD', completed: boolean, value: number | null, skipped?: boolean }
//           (completed = false: "not done"; skipped = true: a planned rest day, step 10a;
//           auto = true: a mark added by withAutoMarks() for a day the user left unmarked)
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
//   skipped day            -> not a success (a weekly habit still needs its successful days)
export function isDaySuccess(habit, log) {
  if (!log || log.skipped) return false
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

// ----- Days left unmarked (2026-12-20) -----

// Every past day of a habit has a mark. A day the user left unmarked gets one when it is over:
//   - daily habit: failed,
//   - weekly habit: a rest day while the week still has free days (7 - daysPerWeek, the days skipped by the
//     user use them too), then failed, e.g. gym 4x a week: the first 3 unmarked days are rest, the next one failed,
//   - the day the habit was added and the whole first week of a weekly habit: rest, never failed.
// The marks are only calculated, never saved: the user can still mark the day in the 7-day edit window.
// `end` = today, or the archive day of an archived habit; that day itself gets no mark.
// Returns the logs together with the added ones ({ ..., auto: true }).
export function withAutoMarks(habit, logs, end) {
  const logged = new Set(logs.map((log) => log.logDate))
  const first = firstDate(habit, logs)
  const isDaily = habit.daysPerWeek === 7
  const marks = []
  for (let monday = weekStart(first); monday < end; monday = addDays(monday, 7)) {
    const sunday = addDays(monday, 6)
    const skippedByUser = logs.filter((log) => log.skipped && log.logDate >= monday && log.logDate <= sunday).length
    let restLeft = 7 - habit.daysPerWeek - skippedByUser
    for (let date = monday < first ? first : monday; date <= sunday && date < end; date = addDays(date, 1)) {
      if (logged.has(date)) continue
      const isStart = date === first || (!isDaily && monday <= first)
      const skipped = isStart || restLeft > 0
      restLeft--
      marks.push({ logDate: date, completed: false, value: null, skipped, auto: true })
    }
  }
  return [...logs, ...marks]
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
// were marked by the user on that day (logged) and how many were a success, e.g. { active: 3, logged: 2, successful: 1, skipped: 0 }.
// A skipped habit (a planned rest day, step 10a) is left out of active/logged/successful and only
// counted in `skipped`: a day where everything else was done is a full day.
export function daySummary(habits, date) {
  let active = 0
  let logged = 0
  let successful = 0
  let skipped = 0
  for (const habit of habits) {
    if (habit.createdDate > date) continue // the habit did not exist yet
    const log = habit.logs.find((l) => l.logDate === date)
    if (log?.skipped) {
      skipped++
      continue
    }
    active++
    if (log && !log.auto) logged++
    if (isDaySuccess(habit, log)) successful++
  }
  return { active, logged, successful, skipped }
}

// ----- Calendar on the History screen (week / month view and the activity tracker, step 10) -----

// The limit of one calendar request: 53 weeks, enough for the yearly activity tracker.
export const MAX_CALENDAR_DAYS = 371

// daySummary() for every date from `from` to `to` (inclusive), plus whether the day can still be
// edited and whether it is over, e.g.
// [{ date: '2026-12-10', active: 3, logged: 2, successful: 1, skipped: 0, editable: true, isPast: true }, ...].
// Days after today are not returned (they have no logs yet); the client draws them as empty cells.
export function calendarDays(habits, from, to, today) {
  const days = []
  const last = to < today ? to : today
  for (let date = from; date <= last; date = addDays(date, 1)) {
    days.push({ date, ...daySummary(habits, date), editable: isInEditWindow(date, today), isPast: date < today })
  }
  return days
}

// ----- Skipped days (step 10a) -----

// A weekly habit may skip the days it does not need: 7 - daysPerWeek per week (Monday-Sunday),
// e.g. gym 3 times a week -> 4 skips. Daily habits cannot skip (it would quietly lower the goal).
// Returns { used, allowed } for the week that contains `date`, or null for a daily habit.
// With the logs from withAutoMarks() the rest days added automatically count as used too; a partial first week
// can have more of them than the limit, so `used` never exceeds it.
export function skipsInWeek(habit, logs, date) {
  if (habit.daysPerWeek === 7) return null
  const monday = weekStart(date)
  const sunday = addDays(monday, 6)
  const used = logs.filter((log) => log.skipped && log.logDate >= monday && log.logDate <= sunday).length
  const allowed = 7 - habit.daysPerWeek
  return { used: Math.min(used, allowed), allowed }
}

// Whether `date` can be marked as skipped. `logs` must not contain the log of `date` itself
// (changing an already skipped day to skipped again is always allowed).
export function canSkip(habit, logs, date) {
  const skips = skipsInWeek(habit, logs, date)
  return skips !== null && skips.used < skips.allowed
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

// The status of every day from `from` to `to`, for the calendars of a habit ("Jak mi idzie" on Today and the
// habit page): { '2026-12-14': 'done', ... }. The logs must include the marks from withAutoMarks().
//   'done', 'skipped', 'failed' (marked, but no success),
//   'open' (today, nothing marked yet or a number still below the daily target), 'future',
//   null (the habit did not exist yet, or its archive day).
export function dayStatuses(habit, logs, from, to, today) {
  const logsByDate = new Map(logs.map((log) => [log.logDate, log]))
  const first = firstDate(habit, logs)
  // e.g. 750 of 2000 ml: the day is not over, so it has not failed yet
  const canStillGrow = habit.kind === 'do' && habit.targetValue != null

  function statusOf(date) {
    if (date < first) return null
    if (date > today) return 'future'
    const log = logsByDate.get(date)
    if (isDaySuccess(habit, log)) return 'done'
    if (log?.skipped) return 'skipped'
    if (date === today && (!log || canStillGrow)) return 'open'
    return log ? 'failed' : null
  }

  const statuses = {}
  for (let date = from; date <= to; date = addDays(date, 1)) statuses[date] = statusOf(date)
  return statuses
}

// The same for the week of `today`, Monday to Sunday.
export function weekStatuses(habit, logs, today) {
  const monday = weekStart(today)
  return dayStatuses(habit, logs, monday, addDays(monday, 6), today)
}

// ----- Statistics (step 7) -----
// Rules (docs: jak_to_dziala.md, section 10):
//   - the statistics cover the days from `from` (or from the habit's first day, whichever is later)
//     to `today`; from = null means the whole history,
//   - today is "in progress", like in streaks: it counts only when it is already a success,
//   - for an archived habit the route passes the archive day as `today` (its last day).

// The days that count for the statistics of a habit, oldest first.
function countedDates(habit, logs, from, today) {
  const isSuccess = successChecker(habit, logs)
  const first = firstDate(habit, logs)
  let date = from && from > first ? from : first
  const dates = []
  while (date < today) {
    dates.push(date)
    date = addDays(date, 1)
  }
  if (date === today && isSuccess(today)) dates.push(today)
  return dates
}

// Completion rate = successful days / expected successful days, at most 100%.
// Expected = counted days x daysPerWeek / 7, so one formula works for daily habits
// (every day is expected) and weekly ones (gym 4x a week: 4 of every 7 days).
// Returns e.g. { successfulDays: 15, countedDays: 30, expectedDays: 17.14, percent: 88 };
// percent is null when no day counts yet (e.g. the habit was added today and is not done yet).
export function completionRate(habit, logs, from, today) {
  const isSuccess = successChecker(habit, logs)
  const dates = countedDates(habit, logs, from, today)
  const successfulDays = dates.filter(isSuccess).length
  const expectedDays = (dates.length * habit.daysPerWeek) / 7
  const percent = expectedDays > 0 ? Math.min(100, Math.round((successfulDays / expectedDays) * 100)) : null
  return { successfulDays, countedDays: dates.length, expectedDays: Math.round(expectedDays * 100) / 100, percent }
}

// Average value of a numeric habit over the counted days that have a value.
// Days without a log are skipped (counting them as 0 would make the average meaningless).
// Returns { value, loggedDays } (value rounded to 1 decimal place, null without logs),
// or null for yes/no habits.
export function averageValue(habit, logs, from, today) {
  if (habit.targetValue == null) return null
  const dates = new Set(countedDates(habit, logs, from, today))
  const values = logs.filter((log) => dates.has(log.logDate) && log.value != null).map((log) => log.value)
  if (values.length === 0) return { value: null, loggedDays: 0 }
  const sum = values.reduce((total, value) => total + value, 0)
  return { value: Math.round((sum / values.length) * 10) / 10, loggedDays: values.length }
}

// Longest streak in the whole history (the record), e.g. { count: 12, unit: 'day' }.
// Same rules as currentStreak: days for daily habits, weeks for the others; the current
// period counts only if it is already a success; a failed partial first week only starts the count.
export function longestStreak(habit, logs, today) {
  const isSuccess = successChecker(habit, logs)
  const first = firstDate(habit, logs)
  let best = 0
  let run = 0

  if (habit.daysPerWeek === 7) {
    for (let day = first; day <= today; day = addDays(day, 1)) {
      run = isSuccess(day) ? run + 1 : 0
      best = Math.max(best, run)
    }
    return { count: best, unit: 'day' }
  }

  for (let monday = weekStart(first); monday <= today; monday = addDays(monday, 7)) {
    run = successfulDaysInWeek(isSuccess, monday, today) >= habit.daysPerWeek ? run + 1 : 0
    best = Math.max(best, run)
  }
  return { count: best, unit: 'week' }
}

// ----- Money jar penalties (step 10b, simplified 2026-12-20) -----
// The rule (docs: jak_to_dziala.md, section 12): one failed (red) day = one penaltyAmount (whole zł).
//   - failed = a mark that is not a success: a day marked as not done (by the user or by withAutoMarks()),
//     or a number that missed the target,
//   - skipped and rest days cost nothing, daily and weekly habits work the same,
//   - a number entered today for a "do" habit may still grow (e.g. water), so it is charged from tomorrow;
//     an exceeded limit is a failure at once,
//   - archived habit: only days before `end` (the route passes the archive day).
// Returns { total, days: ['YYYY-MM-DD', ...] } with the charged days, or null when the habit has no penalty.
export function penalties(habit, logs, today, end = today) {
  if (!habit.penaltyAmount) return null

  const canStillGrow = (log) => log.logDate === today && habit.kind === 'do' && habit.targetValue != null
  const days = logs
    .filter((log) => !log.skipped && !isDaySuccess(habit, log) && !canStillGrow(log))
    .map((log) => log.logDate)
    .filter((day) => (habit.archived ? day < end : day <= today))
    .sort()
  return { total: days.length * habit.penaltyAmount, days }
}

// Money jar balance (step 10b): what is left to put into the jar. penaltyTotal = the penalties of all habits,
// deposited = what the user confirmed putting into the real jar. A deposit can be bigger than the penalties
// when a failure was corrected after paying; the rest then covers the next penalties.
export function jarBalance(penaltyTotal, deposited) {
  return { toDeposit: Math.max(0, penaltyTotal - deposited), deposited }
}

// "What is it for?" calendar of the jar: the charged days of all habits together, oldest first.
// Deposits pay for the oldest days first, so the sum of `left` is always equal to toDeposit.
//   habits - [{ id, name, penaltyAmount, days }], days from penalties()
// Returns [{ date, total, left, habits: [{ id, name, amount }] }]; left = 0: the day is already paid.
export function penaltyDays(habits, deposited) {
  const byDate = new Map()
  for (const { id, name, penaltyAmount, days } of habits) {
    for (const date of days) {
      const day = byDate.get(date) ?? { date, total: 0, habits: [] }
      day.total += penaltyAmount
      day.habits.push({ id, name, amount: penaltyAmount })
      byDate.set(date, day)
    }
  }

  let money = deposited // not used for any day yet
  return [...byDate.values()]
    .sort((a, b) => a.date.localeCompare(b.date))
    .map((day) => {
      const paid = Math.min(money, day.total)
      money -= paid
      return { ...day, left: day.total - paid }
    })
}
