import { dayStatus, isToFill } from '../utils/calendar.js'
import { formatDate } from '../utils/dates.js'
import Icon from './Icon.jsx'

const WEEKDAYS = ['pn', 'wt', 'śr', 'cz', 'pt', 'sb', 'nd']

// The result of one day: successful habits of all that counted, e.g. "4/6" (green = all, amber = some,
// red = none). The number says it without knowing the colors. A rest day of every habit: a dash.
function DayResult({ day, status }) {
  return (
    <span className={`day-result day-result--${status}`} aria-hidden="true">
      {/* a no-break space when there is no result yet, so the day keeps its height while the month loads */}
      {status === 'rest' ? '–' : status === 'none' ? '\u00a0' : `${day.successful}/${day.active}`}
    </span>
  )
}

const MONTH_CELLS = 6 * 7

// An empty cell with the size of a day (invisible): a day of another month in the month view.
function Blank() {
  return (
    <span className="calendar__day calendar__blank" aria-hidden="true">
      <span className="calendar__number">{'\u00a0'}</span>
      <span className="day-result">{'\u00a0'}</span>
    </span>
  )
}

// The calendar of the History screen: a row of weekday names and the days below it.
// The week view has one row, the month view whole weeks of the month (4-6 rows).
//   dates    - 'YYYY-MM-DD' strings, a multiple of 7, starting on a Monday
//   days     - { [date]: summary } from GET /api/habits/calendar (missing = no data, e.g. after today)
//   month    - 'YYYY-MM' in the month view: days of other months are left empty; null in the week view
//   selected - the selected date; today - the user's today; onSelect(date) - a day was clicked
//   showLocks - lock icons on locked days; false when the whole week / month is locked (the note under the
//               calendar says it once instead of a lock on every day)
export default function CalendarGrid({ dates, days, month, selected, today, onSelect, showLocks = true }) {
  // the month view always has 6 rows (42 cells): months of 4-5 weeks get empty rows at the end
  const cells = month ? [...dates, ...Array(Math.max(0, MONTH_CELLS - dates.length)).fill(null)] : dates
  return (
    <div className="calendar">
      {WEEKDAYS.map((weekday) => (
        <span key={weekday} className="calendar__weekday" aria-hidden="true">
          {weekday}
        </span>
      ))}

      {cells.map((date, index) => {
        // month view: days of the previous / next month are empty cells (the grid still starts on a Monday);
        // a blank keeps the height of a day, so every month is 6 rows high and the page below does not jump
        if (month && date?.slice(0, 7) !== month) return <Blank key={date ?? `blank-${index}`} />

        const day = days[date]
        const status = dayStatus(day)
        const canFill = isToFill(day)
        // outside the 7-day edit window: a small lock in the corner (only days with habits, nothing to lock otherwise)
        const locked = day && !day.editable && status !== 'none'
        const isSelected = date === selected
        const classes = ['calendar__day']
        if (locked) classes.push('calendar__day--locked') // faded a little, like a closed page
        if (isSelected) classes.push('calendar__day--selected')
        if (date === today) classes.push('calendar__day--today')

        // e.g. "czwartek, 10 grudnia: 4 z 6 nawyków, można uzupełnić" or "…: 4 z 6 nawyków, tylko do podglądu"
        const result = status === 'rest' ? 'dzień wolny' : `${day?.successful} z ${day?.active} nawyków`
        const extra = canFill ? ', można uzupełnić' : locked ? ', tylko do podglądu' : ''
        const details = status === 'none' ? '' : `${result}${extra}`
        const longDate = formatDate(date, { weekday: 'long', day: 'numeric', month: 'long' })

        return (
          <button
            key={date}
            type="button"
            className={classes.join(' ')}
            onClick={() => onSelect(date)}
            disabled={date > today}
            aria-pressed={isSelected}
            aria-label={details ? `${longDate}: ${details}` : longDate}
          >
            <span className="calendar__number">{Number(date.slice(8))}</span>
            <DayResult day={day} status={status} />
            {canFill && (
              <span className="calendar__badge" aria-hidden="true">
                <Icon name="pencil" size={11} strokeWidth={2.5} />
              </span>
            )}
            {locked && showLocks && (
              <span className="calendar__badge calendar__badge--lock" aria-hidden="true">
                <Icon name="lock" size={10} strokeWidth={2.5} />
              </span>
            )}
          </button>
        )
      })}
    </div>
  )
}
