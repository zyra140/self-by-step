import { Link } from 'react-router-dom'
import { formatDate } from '../utils/dates.js'
import { pluralize } from '../utils/habits.js'
import Icon from './Icon.jsx'

// "Uzupełnij poprzednie dni" card on the "Today" screen.
// days: [{ date: 'YYYY-MM-DD', count }] from the API (/habits/today, missingDays):
// earlier days of the 7-day edit window with no logs at all. Each day links to History.
export default function CatchUpCard({ days }) {
  if (days.length === 0) return null

  return (
    <div className="card section catch-up">
      <h2 className="catch-up__title">Uzupełnij poprzednie dni</h2>
      <p className="catch-up__text">
        Te dni nie mają żadnych wpisów. Możesz je uzupełnić do 7 dni wstecz.
      </p>
      <ul className="catch-up__days">
        {days.map((day) => (
          <li key={day.date}>
            <Link to={`/history?date=${day.date}`} className="catch-up__day">
              <span>{formatDate(day.date, { weekday: 'long', day: 'numeric', month: 'long' })}</span>
              <span className="catch-up__count">
                {day.count} {pluralize(day.count, 'nawyk', 'nawyki', 'nawyków')}
                <Icon name="chevronRight" size={16} />
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  )
}
