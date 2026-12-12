import { useEffect, useRef } from 'react'
import { HEATMAP_WEEKS, activityLevel } from '../utils/calendar.js'
import { addDays, formatDate } from '../utils/dates.js'

const LEVELS = [0, 1, 2, 3, 4]
// Weekday names on the left, Monday ... Sunday; only every second one is shown, like on GitHub.
// The empty ones still take their cell, so the column covers the squares scrolling under it.
const WEEKDAY_LABELS = ['pn', '', 'śr', '', 'pt', '', '']

// e.g. "czwartek, 10 grudnia 2026: 4 z 6 nawyków udanych"
function squareTitle(day) {
  const date = formatDate(day.date, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })
  return `${date}: ${day.successful} z ${day.active} nawyków udanych`
}

// Activity tracker (like the GitHub contribution graph): one square per day of the last year,
// columns = weeks, rows = Monday ... Sunday. The darker the green, the bigger the share of
// successful habits on that day (activityLevel() in utils/calendar.js).
// Clicking a square selects that day, so it is also a quick way to jump months back.
// The squares are not reachable with Tab (370 stops would be too many); keyboard users
// switch days with the calendar above.
//   days     - summaries from GET /api/habits/calendar, from heatmapStart(today) to today (utils/calendar.js)
//   selected - the selected date; onSelect(date) - a square was clicked
export default function ActivityHeatmap({ days, selected, onSelect }) {
  const scrollRef = useRef(null)
  const hasDays = days.length > 0

  // On narrow screens the tracker does not fit: start scrolled to the right end (today).
  useEffect(() => {
    if (hasDays && scrollRef.current) scrollRef.current.scrollLeft = scrollRef.current.scrollWidth
  }, [hasDays])

  if (!hasDays) return null
  const start = days[0].date

  // Month names above the first column of every month, e.g. "sty", "lut".
  const monthLabels = []
  for (let week = 0; week < HEATMAP_WEEKS; week++) {
    const monday = addDays(start, week * 7)
    const previousMonday = addDays(monday, -7)
    if (week === 0 || monday.slice(0, 7) !== previousMonday.slice(0, 7)) {
      monthLabels.push({ week, label: formatDate(monday, { month: 'short' }) })
    }
  }
  // The first label is dropped when the next one comes right after it (they would overlap).
  if (monthLabels.length > 1 && monthLabels[1].week - monthLabels[0].week < 3) monthLabels.shift()

  return (
    <div className="heatmap">
      <div className="heatmap__scroll" ref={scrollRef}>
        {/* One grid: column 1 = weekday names, columns 2-54 = weeks; row 1 = month names, rows 2-8 = Mon-Sun.
            The columns share the width of the card, so on a wide screen the whole year is visible. */}
        <div className="heatmap__grid" role="group" aria-label="Aktywność w ostatnim roku">
          {WEEKDAY_LABELS.map((label, index) => (
            <span key={index} className="heatmap__weekday" style={{ gridRow: index + 2 }} aria-hidden="true">
              {label}
            </span>
          ))}
          {monthLabels.map(({ week, label }) => (
            <span key={week} className="heatmap__month" style={{ gridColumn: week + 2 }} aria-hidden="true">
              {label}
            </span>
          ))}
          {days.map((day, index) => {
            const level = activityLevel(day)
            const classes = ['heatmap__square', `heatmap__square--${level ?? 'none'}`]
            if (day.date === selected) classes.push('heatmap__square--selected')
            return (
              <button
                key={day.date}
                type="button"
                className={classes.join(' ')}
                style={{ gridColumn: Math.floor(index / 7) + 2, gridRow: (index % 7) + 2 }}
                onClick={() => onSelect(day.date)}
                disabled={level === null}
                tabIndex={-1}
                title={level === null ? undefined : squareTitle(day)}
                aria-label={level === null ? undefined : squareTitle(day)}
              />
            )
          })}
        </div>
      </div>

      <div className="heatmap__legend" aria-hidden="true">
        mniej
        {LEVELS.map((level) => (
          <span key={level} className={`heatmap__square heatmap__square--${level}`} />
        ))}
        więcej
      </div>
    </div>
  )
}
