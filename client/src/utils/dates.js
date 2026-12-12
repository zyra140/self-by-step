// Today's date on the user's device as 'YYYY-MM-DD' (e.g. '2026-12-12').
// toISOString() is not used on purpose: it gives the UTC date, which in Poland
// is still "yesterday" between midnight and 1:00 (2:00 in summer).
export function localDateString(date = new Date()) {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

// Date arithmetic on 'YYYY-MM-DD' strings, calculated in UTC so daylight saving time never shifts a day
// (the same functions as in server/src/lib/streaks.js).
export function addDays(date, days) {
  const d = new Date(`${date}T00:00:00Z`)
  d.setUTCDate(d.getUTCDate() + days)
  return d.toISOString().slice(0, 10)
}

// Monday of the week that contains `date` (weeks run Monday-Sunday).
export function weekStart(date) {
  const daysSinceMonday = (new Date(`${date}T00:00:00Z`).getUTCDay() + 6) % 7
  return addDays(date, -daysSinceMonday)
}

// Checks that a value (e.g. from the address bar) is a real 'YYYY-MM-DD' date.
export function isValidDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  const date = new Date(`${value}T00:00:00Z`)
  return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(value)
}

// Formats a 'YYYY-MM-DD' date in Polish, e.g. formatDate('2026-12-10', { weekday: 'long', day: 'numeric', month: 'long' })
// -> "czwartek, 10 grudnia". timeZone: 'UTC' matches how the string is read, so the day never shifts.
export function formatDate(date, options) {
  return new Date(`${date}T00:00:00Z`).toLocaleDateString('pl-PL', { ...options, timeZone: 'UTC' })
}
