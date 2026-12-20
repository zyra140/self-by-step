import { calendarDates } from '../utils/calendar.js'
import { formatDate } from '../utils/dates.js'
import { DAY_STATUSES } from '../utils/dayStatuses.js'

const WEEKDAYS = ['pn', 'wt', 'śr', 'cz', 'pt', 'sb', 'nd']

// One habit in one month: a calendar with every day colored by its status.
//   month    - 'YYYY-MM'
//   statuses - { [date]: 'done' | 'failed' | 'skipped' | 'open' | 'future' | null } from the API
//   isSmall  - the small version on Today: only a picture, the place that uses it describes it with text
//   onSelect(date) - the days are buttons; without it they are plain numbers
export default function HabitMonth({ month, statuses, isSmall = false, onSelect }) {
  return (
    <div className={`habit-month${isSmall ? ' habit-month--small' : ''}`} aria-hidden={isSmall || undefined}>
      {WEEKDAYS.map((weekday) => (
        <span key={weekday} className="habit-month__weekday" aria-hidden="true">
          {isSmall ? weekday[0] : weekday}
        </span>
      ))}
      {calendarDates(`${month}-01`, 'month').map((date) => {
        if (!date.startsWith(month)) return <span key={date} />
        const status = DAY_STATUSES[statuses[date]] ? statuses[date] : 'none' // future, or before the habit
        const className = `habit-month__day habit-month__day--${status}`
        const number = Number(date.slice(8))
        if (isSmall) return <span key={date} className={className}>{number}</span>

        const label = [formatDate(date, { day: 'numeric', month: 'long' }), DAY_STATUSES[status]?.label]
        if (!onSelect || status === 'none') {
          return (
            <span key={date} className={className}>
              <span aria-hidden="true">{number}</span>
              {status !== 'none' && <span className="visually-hidden">{label.join(': ')}</span>}
            </span>
          )
        }
        return (
          <button key={date} type="button" className={className} onClick={() => onSelect(date)} aria-label={label.join(': ')}>
            {number}
          </button>
        )
      })}
    </div>
  )
}

// What the colors mean, e.g. below the calendars on Today.
export function MonthLegend() {
  return (
    <ul className="month-legend">
      {['done', 'failed', 'skipped'].map((status) => (
        <li key={status}>
          <span className={`habit-month__day habit-month__day--${status}`} aria-hidden="true" />
          {DAY_STATUSES[status].label}
        </li>
      ))}
    </ul>
  )
}
