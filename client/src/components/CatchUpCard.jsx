import { Link } from 'react-router-dom'
import { useBackHere } from '../hooks/useBackHere.js'
import { formatDate } from '../utils/dates.js'
import Icon from './Icon.jsx'

// "Uzupełnij poprzednie dni" on the "Today" screen: one row per day, e.g. "Uzupełnij poniedziałek, 14 grudnia".
// days: [{ date: 'YYYY-MM-DD', count }] from the API (/habits/today, missingDays):
// earlier days of the 7-day edit window with no logs at all. Each day links to History.
// Kept compact (one short row per day) so the habit list starts high on phones.
export default function CatchUpCard({ days }) {
  const backHere = useBackHere('Dzisiaj')
  if (days.length === 0) return null

  return (
    <nav className="section catch-up" aria-label="Uzupełnij poprzednie dni">
      <ul className="catch-up__days">
        {days.map((day) => (
          <li key={day.date}>
            <Link to={`/history?date=${day.date}`} state={backHere} className="catch-up__day">
              <span>
                Uzupełnij <strong>{formatDate(day.date, { weekday: 'long', day: 'numeric', month: 'long' })}</strong>
              </span>
              <Icon name="chevronRight" size={18} />
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  )
}
