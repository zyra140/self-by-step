// Helpers for the History calendar: day statuses, the month grid and the activity tracker levels.
import { addDays, weekStart } from './dates.js'

// Status of one calendar day, from the counts sent by GET /api/habits/calendar
// (daySummary() in server/src/lib/streaks.js: active, logged, successful and skipped habits).
// Skipped habits are not in `active`, so a day where everything else was done is full.
// A past day without any marks has failed (the server marks it, withAutoMarks() in streaks.js).
// `day` is undefined for days the API did not return (after today).
export function dayStatus(day) {
  if (!day || day.active + day.skipped === 0) return 'none' // future day or no habits yet: no marker
  if (day.active === 0) return 'rest' // every habit was skipped or had a rest day
  if (day.successful === day.active) return 'full'
  if (day.logged === 0 && !day.isPast) return 'empty' // today, nothing marked yet
  if (day.successful > 0) return 'partial'
  return 'failed' // no habit was a success
}

// The markers explained in the legend (and read by screen readers on each day).
export const STATUS_LABELS = {
  full: 'wszystkie wykonane',
  partial: 'część wykonana',
  failed: 'nic nie wykonano',
  rest: 'dzień wolny',
  empty: 'dziś, jeszcze nic nie zaznaczono',
}

// What the user can do with a past day, shown as a small icon in the corner of the day:
//   'locked' - outside the 7-day edit window, view only (lock icon)
//   'todo'   - in the edit window, but the user marked nothing: it can still be filled in (pencil icon)
//   null     - no icon (editable day that already has logs, future day, day before the first habit)
export function dayEditState(day) {
  if (!day || dayStatus(day) === 'none') return null
  if (!day.editable) return 'locked'
  return day.logged === 0 && day.active > 0 ? 'todo' : null
}

// Activity tracker (like the GitHub contribution graph): the share of successful habits
// of a day as one of 5 levels, 0 = nothing successful ... 4 = everything successful.
// null = no square color (future day or no habits yet).
export function activityLevel(day) {
  const status = dayStatus(day)
  if (status === 'none') return null
  if (status === 'full') return 4
  if (status === 'rest') return 0
  const share = day.successful / day.active
  if (share === 0) return 0
  if (share < 1 / 3) return 1
  if (share < 2 / 3) return 2
  return 3
}

// Activity tracker of ONE habit (habit details page): the API counts for a single habit are 0 or 1,
// so a day is one of: 'done' (a success), 'skipped' (a planned rest day), 'missed' (not a
// success), 'empty' (today, nothing marked yet), or null (before the habit was added, or a future day).
export function habitDayState(day) {
  if (!day || day.active + day.skipped === 0) return null
  if (day.skipped > 0) return 'skipped'
  if (day.successful > 0) return 'done'
  return day.logged > 0 || day.isPast ? 'missed' : 'empty'
}

export const HABIT_DAY_LABELS = {
  done: 'udany',
  skipped: 'wolny',
  missed: 'nieudany',
  empty: 'jeszcze nie zaznaczono',
}

// How many weeks the activity tracker shows: the current week and the 52 before it (about a year).
export const HEATMAP_WEEKS = 53

// The first day of the activity tracker: the Monday 52 weeks before the current week.
export function heatmapStart(today) {
  return addDays(weekStart(today), -(HEATMAP_WEEKS - 1) * 7)
}

// The 1st day of the month of `date`, e.g. '2026-12-12' -> '2026-12-01'.
export function monthStart(date) {
  return `${date.slice(0, 8)}01`
}

// The same day `months` months later (or earlier, for negative numbers). The day is cut to the
// length of the new month, e.g. 31 March - 1 month = 28 (or 29) February.
export function addMonths(date, months) {
  const [year, month, day] = date.split('-').map(Number)
  const first = new Date(Date.UTC(year, month - 1 + months, 1))
  const daysInMonth = new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + 1, 0)).getUTCDate()
  first.setUTCDate(Math.min(day, daysInMonth))
  return first.toISOString().slice(0, 10)
}

// All dates from `from` to `to`, inclusive.
export function dateRange(from, to) {
  const dates = []
  for (let date = from; date <= to; date = addDays(date, 1)) dates.push(date)
  return dates
}

// Dates shown in the calendar: the week (Mon-Sun) of `date`, or in the month view whole weeks
// that cover the month of `date` (so the grid starts on a Monday and ends on a Sunday).
export function calendarDates(date, view) {
  if (view === 'week') return dateRange(weekStart(date), addDays(weekStart(date), 6))
  const first = monthStart(date)
  const last = addDays(monthStart(addMonths(first, 1)), -1)
  return dateRange(weekStart(first), addDays(weekStart(last), 6))
}
