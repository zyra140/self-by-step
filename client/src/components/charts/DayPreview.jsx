import { Link } from 'react-router-dom'
import { useBackHere } from '../../hooks/useBackHere.js'
import { formatDate } from '../../utils/dates.js'
import { DAY_STATUSES } from '../../utils/dayStatuses.js'
import HabitBadge from '../HabitBadge.jsx'
import StatusMark from '../StatusMark.jsx'

// The preview of one day under the "Udane nawyki" chart: the day's result ("3/5") and every habit's icon
// with its status mark. The whole preview is a link to that day in History (the back arrow returns here).
// With the keyboard, ← / → on the link switch to the previous / next day (onMove(-1 / +1)).
//   point  - { date, active, successful } of the chosen bar
//   habits - chart.days from GET /api/habits/stats: [{ id, name, icon, color, statuses: { [date]: status } }]
export default function DayPreview({ point, habits, onMove }) {
  const backHere = useBackHere('Statystyki')
  const dayHabits = habits.filter((habit) => habit.statuses[point.date])
  const longDate = formatDate(point.date, { weekday: 'long', day: 'numeric', month: 'long' })

  function handleKeyDown(event) {
    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      event.preventDefault()
      onMove(event.key === 'ArrowLeft' ? -1 : 1)
    }
  }

  return (
    <Link
      to={`/history?date=${point.date}`}
      state={backHere}
      className="day-preview"
      onKeyDown={handleKeyDown}
      aria-label={`${longDate}: ${point.successful} z ${point.active} nawyków udanych. Otwórz dzień w Historii`}
      aria-keyshortcuts="ArrowLeft ArrowRight"
    >
      <span className="day-preview__head">
        <strong>{longDate}</strong>
        <span className="day-preview__score">
          {point.successful}/{point.active}
        </span>
      </span>
      <span className="day-preview__habits">
        {dayHabits.map((habit) => {
          const status = habit.statuses[point.date]
          return (
            <span key={habit.id} className="day-preview__habit" title={`${habit.name}: ${DAY_STATUSES[status].label}`}>
              <HabitBadge habit={habit} variant="tile" />
              <StatusMark status={status} />
            </span>
          )
        })}
      </span>
      <span className="day-preview__open" aria-hidden="true">
        Otwórz dzień ›
      </span>
    </Link>
  )
}
