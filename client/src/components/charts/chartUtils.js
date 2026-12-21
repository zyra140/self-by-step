// Shared helpers for the charts on the Statistics screen (Recharts).
import { addDays, formatDate } from '../../utils/dates.js'
import { formatNumber } from '../../utils/habits.js'

// Reads a color from the CSS variables in index.css, e.g. cssVar('--color-success') -> '#12805c'.
// Recharts writes colors into SVG attributes (fill="..."), where var(--...) does not work,
// so the charts get the real value. One source of colors: the design tokens.
export function cssVar(name) {
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim()
}

// The number format is shared with the habit tiles, so it lives in utils/habits.js.
export { formatNumber }

// Short weekday names, the same as in the History calendar (Intl gives longer ones, e.g. "niedz.", "czw.",
// and on a phone Recharts then skipped a label that did not fit).
const WEEKDAYS = ['nd', 'pn', 'wt', 'śr', 'cz', 'pt', 'sb'] // getUTCDay(): 0 = Sunday

// Label of one point on the X axis: a weekday for 7 days ("pn"), a date for 30 days ("9 gru"),
// the Monday of the week for weekly points ("7 gru").
export function axisLabel(date, unit, pointCount) {
  if (unit === 'day' && pointCount <= 7) return WEEKDAYS[new Date(`${date}T00:00:00Z`).getUTCDay()]
  return formatDate(date, { day: 'numeric', month: 'short' })
}

// Up to 7 points every label fits, so all are shown (interval 0); more points: Recharts skips the ones that do not fit.
export const axisInterval = (pointCount) => (pointCount <= 7 ? 0 : 'preserveEnd')

// Full label of a point, for the tooltip and the table: "wtorek, 9 grudnia" / "tydzień 7–13 grudnia"
// (a week across two months: "tydzień 28 września – 4 października").
export function pointLabel(date, unit) {
  if (unit === 'week') {
    const sunday = addDays(date, 6)
    const to = formatDate(sunday, { day: 'numeric', month: 'long' })
    if (sunday.slice(0, 7) === date.slice(0, 7)) return `tydzień ${Number(date.slice(8))}–${to}`
    return `tydzień ${formatDate(date, { day: 'numeric', month: 'long' })} – ${to}`
  }
  return formatDate(date, { weekday: 'long', day: 'numeric', month: 'long' })
}

// Axis and grid settings shared by both charts: thin, gray and quiet, so the data stands out.
export function axisProps() {
  const tick = { fontSize: 12, fill: cssVar('--color-text-secondary') }
  return {
    grid: { vertical: false, stroke: cssVar('--color-separator') },
    xAxis: { tickLine: false, axisLine: false, tick, minTickGap: 8 },
    yAxis: { tickLine: false, axisLine: false, tick },
  }
}

// "Nice" ticks for the Y axis: 5 evenly spaced round numbers from 0, covering `max`.
// The step is 1, 2, 2.5 or 5 times a power of ten, e.g. max 7 -> [0, 2, 4, 6, 8],
// max 2750 -> [0, 1000, 2000, 3000, 4000], max 8.5 -> [0, 2.5, 5, 7.5, 10].
export function niceTicks(max) {
  const roughStep = Math.max(max, 1) / 4
  const power = 10 ** Math.floor(Math.log10(roughStep))
  const step = [1, 2, 2.5, 5, 10].map((m) => m * power).find((candidate) => candidate >= roughStep)
  return [0, 1, 2, 3, 4].map((i) => Math.round(i * step * 1000) / 1000)
}

// Width of the Y axis in pixels, so that the longest tick label fits (about 8 px per character).
export function axisWidth(ticks) {
  return Math.max(...ticks.map((tick) => formatNumber(tick).length)) * 8 + 12
}

// Empty points before the first one, so a chart of a new user has at least `min` slots and its only
// point stays on the right instead of in the middle of the chart. stepDays = 1 (days) or 7 (weeks);
// `empty` = the fields of an empty point, e.g. { value: null }. Returns { points, padding }.
export function padStart(points, min, stepDays, empty) {
  const padding = Math.max(0, min - points.length)
  const added = Array.from({ length: padding }, (_, i) => ({
    ...empty,
    date: addDays(points[0].date, (i - padding) * stepDays),
  }))
  return { points: [...added, ...points], padding }
}
