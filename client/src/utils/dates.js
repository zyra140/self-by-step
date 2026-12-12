// Today's date on the user's device as 'YYYY-MM-DD' (e.g. '2026-12-12').
// toISOString() is not used on purpose: it gives the UTC date, which in Poland
// is still "yesterday" between midnight and 1:00 (2:00 in summer).
export function localDateString(date = new Date()) {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}
