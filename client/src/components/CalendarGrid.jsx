import { STATUS_LABELS, dayEditState, dayStatus } from '../utils/calendar.js'
import { formatDate } from '../utils/dates.js'
import Icon from './Icon.jsx'

const WEEKDAYS = ['pn', 'wt', 'śr', 'cz', 'pt', 'sb', 'nd']

// Icons inside the status markers. The markers differ in color AND shape (check, half circle,
// cross, minus, dashed ring), so they can be told apart also without seeing colors well.
const MARKER_ICONS = { full: 'check', failed: 'close', rest: 'minus' }

// The status marker of one day (also used in the legend).
export function DayMarker({ status }) {
  const icon = MARKER_ICONS[status]
  return (
    <span className={`day-marker day-marker--${status}`} aria-hidden="true">
      {icon && <Icon name={icon} size={12} strokeWidth={3} />}
    </span>
  )
}

const EDIT_LABELS = { locked: 'tylko do podglądu', todo: 'można uzupełnić' }

// The calendar of the History screen: a row of weekday names and the days below it.
// The week view has one row, the month view whole weeks of the month (4-6 rows).
//   dates    - 'YYYY-MM-DD' strings, a multiple of 7, starting on a Monday
//   days     - { [date]: summary } from GET /api/habits/calendar (missing = no data, e.g. after today)
//   month    - 'YYYY-MM' in the month view: days of other months are dimmed; null in the week view
//   selected - the selected date; today - the user's today; onSelect(date) - a day was clicked
export default function CalendarGrid({ dates, days, month, selected, today, onSelect }) {
  return (
    <div className="calendar">
      {WEEKDAYS.map((weekday) => (
        <span key={weekday} className="calendar__weekday" aria-hidden="true">
          {weekday}
        </span>
      ))}

      {dates.map((date) => {
        const day = days[date]
        const status = dayStatus(day)
        const edit = dayEditState(day)
        const isSelected = date === selected
        const classes = ['calendar__day']
        if (isSelected) classes.push('calendar__day--selected')
        if (date === today) classes.push('calendar__day--today')
        if (month && date.slice(0, 7) !== month) classes.push('calendar__day--outside')

        // e.g. "czwartek, 10 grudnia: część wykonana, tylko do podglądu"
        const details = [STATUS_LABELS[status], EDIT_LABELS[edit]].filter(Boolean).join(', ')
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
            <DayMarker status={status} />
            {edit && (
              <span className={`calendar__badge calendar__badge--${edit}`} aria-hidden="true">
                <Icon name={edit === 'locked' ? 'lock' : 'pencil'} size={11} strokeWidth={2.5} />
              </span>
            )}
          </button>
        )
      })}
    </div>
  )
}
