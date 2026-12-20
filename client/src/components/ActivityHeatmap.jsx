import { useEffect, useRef } from 'react'
import { HABIT_DAY_LABELS, HEATMAP_WEEKS, activityLevel, habitDayState } from '../utils/calendar.js'
import { addDays, formatDate } from '../utils/dates.js'

const LEVELS = [0, 1, 2, 3, 4]
// Weekday names on the left, Monday ... Sunday; only every second one is shown, like on GitHub.
// The empty ones still take their cell, so the column covers the squares scrolling under it.
const WEEKDAY_LABELS = ['pn', '', 'śr', '', 'pt', '', '']

// One habit (habit details page): CSS class of a day state; gray for missed and empty days.
const HABIT_LEVELS = { done: 4, skipped: 'skipped', missed: 0, empty: 0 }

// e.g. "czwartek, 10 grudnia 2026: 4 z 6 nawyków udanych", for one habit "...: udany"
function squareTitle(day, habit) {
  const date = formatDate(day.date, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })
  if (habit) return `${date}: ${HABIT_DAY_LABELS[habitDayState(day)]}`
  return `${date}: ${day.successful} z ${day.active} nawyków udanych`
}

// Activity tracker (like the GitHub contribution graph): one square per day of the last year,
// columns = weeks, rows = Monday ... Sunday. The darker the green, the bigger the share of
// successful habits on that day (activityLevel() in utils/calendar.js).
// Clicking a square selects that day, so it is also a quick way to jump months back.
// The squares are not reachable with Tab (370 stops would be too many); keyboard users
// switch days with the calendar above.
//   days     - summaries from GET /api/habits/calendar, from heatmapStart(today) to today (utils/calendar.js)
//   selected - the selected date; onSelect(date) - a square was clicked (optional: without it
//              the squares cannot be clicked)
//   habit    - optional: the tracker of this one habit (habit details page) in the habit's color:
//              successful days dark, skipped days light, the rest gray (habitDayState() in utils/calendar.js)
export default function ActivityHeatmap({ days, selected, onSelect, habit }) {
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

  // The square color of one day: 0-4 / 'skipped', or null = only an outline (no habit yet, not a button).
  const levelOf = (day) => (habit ? HABIT_LEVELS[habitDayState(day)] ?? null : activityLevel(day))
  // The habit's color for the squares (CSS variables used by .heatmap--habit in index.css).
  const habitStyle = habit?.color
    ? { '--heatmap-strong': `var(--habit-${habit.color}-strong)`, '--heatmap-light': `var(--habit-${habit.color})` }
    : undefined

  return (
    <div className={habit ? 'heatmap heatmap--habit' : 'heatmap'} style={habitStyle}>
      {/* tabIndex: on phones the year does not fit, so it must also scroll with the arrow keys (WCAG 2.1.1) */}
      <div
        className="heatmap__scroll"
        ref={scrollRef}
        tabIndex={0}
        role="region"
        aria-label={habit ? `${habit.name}: ostatni rok` : 'Aktywność w ostatnim roku'}
      >
        {/* One grid: column 1 = weekday names, columns 2-54 = weeks; row 1 = month names, rows 2-8 = Mon-Sun.
            The columns share the width of the card, so on a wide screen the whole year is visible. */}
        <div className="heatmap__grid">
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
            const level = levelOf(day)
            const classes = ['heatmap__square', `heatmap__square--${level ?? 'none'}`]
            if (day.date === selected) classes.push('heatmap__square--selected')
            const style = { gridColumn: Math.floor(index / 7) + 2, gridRow: (index % 7) + 2 }
            // A day before the first habit has nothing to show or select: a plain square, not a
            // button (a button without a name would be read out by screen readers).
            if (level === null) {
              return <span key={day.date} className={classes.join(' ')} style={style} aria-hidden="true" />
            }
            return (
              <button
                key={day.date}
                type="button"
                className={classes.join(' ')}
                style={style}
                onClick={() => onSelect(day.date)}
                disabled={!onSelect}
                tabIndex={-1}
                title={squareTitle(day, habit)}
                aria-label={squareTitle(day, habit)}
              />
            )
          })}
        </div>
      </div>

      {habit ? (
        // Skipped days exist only for weekly habits, so daily ones do not explain them.
        <div className="heatmap__legend heatmap__legend--habit" aria-hidden="true">
          <span className="heatmap__key">
            <span className="heatmap__square heatmap__square--0" /> nieudany lub brak wpisu
          </span>
          {habit.daysPerWeek < 7 && (
            <span className="heatmap__key">
              <span className="heatmap__square heatmap__square--skipped" /> pominięty
            </span>
          )}
          <span className="heatmap__key">
            <span className="heatmap__square heatmap__square--4" /> udany
          </span>
        </div>
      ) : (
        <div className="heatmap__legend" aria-hidden="true">
          mniej
          {LEVELS.map((level) => (
            <span key={level} className={`heatmap__square heatmap__square--${level}`} />
          ))}
          więcej
        </div>
      )}
    </div>
  )
}
