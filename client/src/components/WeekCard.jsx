import { Link } from 'react-router-dom'
import { addDays, formatDate, weekStart } from '../utils/dates.js'
import { DAY_STATUSES } from '../utils/dayStatuses.js'
import HabitBadge from './HabitBadge.jsx'
import StatusMark from './StatusMark.jsx'

const DAY_NAMES = ['pn', 'wt', 'śr', 'cz', 'pt', 'sb', 'nd'] // the same as on the weekday chart

// "14–20 grudnia", or "30 listopada – 6 grudnia" when the week is in two months.
function weekLabel(monday, sunday) {
  const full = { day: 'numeric', month: 'long' }
  if (monday.slice(0, 7) !== sunday.slice(0, 7)) return `${formatDate(monday, full)} – ${formatDate(sunday, full)}`
  return `${Number(monday.slice(8))}–${formatDate(sunday, full)}`
}

// Successful days and the weekly goal, e.g. { done: 3, required: 4 }. A daily habit added mid-week
// needs only the days since it was added.
function weekResult(habit) {
  const done = habit.week.filter((status) => status === 'done').length
  const existing = habit.week.filter((status) => status !== null).length
  return { done, required: habit.daysPerWeek === 7 ? existing : habit.daysPerWeek }
}

// "Ten tydzień" card on Today: one row per habit with the 7 days of the current week and the result.
// The day names link to that day in History, where recent logs can be corrected.
//   habits - from GET /api/habits/today (habit.week = 7 statuses, Monday first)
//   today  - 'YYYY-MM-DD'
export default function WeekCard({ habits, today }) {
  const monday = weekStart(today)
  const dates = [0, 1, 2, 3, 4, 5, 6].map((offset) => addDays(monday, offset))

  return (
    <div className="section">
      <div className="week-card__header">
        <h2 className="section__title">Ten tydzień</h2>
        <span className="week-card__range">{weekLabel(monday, dates[6])}</span>
      </div>
      <div className="card week-card">
        <div className="week-card__row week-card__row--head">
          <div className="week-card__days">
            {dates.map((date, index) => {
              const name = DAY_NAMES[index]
              if (date > today) return <span key={date}>{name}</span>
              return (
                <Link
                  key={date}
                  to={`/history?date=${date}`}
                  className={date === today ? 'week-card__today' : undefined}
                  aria-label={`${formatDate(date, { weekday: 'long', day: 'numeric', month: 'long' })}: otwórz w Historii`}
                >
                  {name}
                </Link>
              )
            })}
          </div>
        </div>
        <ul className="week-card__list">
          {habits.map((habit) => {
            const { done, required } = weekResult(habit)
            return (
              <li key={habit.id} className="week-card__row">
                <span className="week-card__name">
                  <HabitBadge habit={habit} />
                  {habit.name}
                </span>
                <div className="week-card__days">
                  {habit.week.map((status, index) => (
                    <span key={dates[index]}>
                      {DAY_STATUSES[status] && (
                        <>
                          <StatusMark status={status} />
                          <span className="visually-hidden">
                            {formatDate(dates[index], { weekday: 'long' })}: {DAY_STATUSES[status].label}
                          </span>
                        </>
                      )}
                    </span>
                  ))}
                </div>
                <span className={`week-card__result${done >= required ? ' week-card__result--done' : ''}`}>
                  {done} z {required}
                </span>
              </li>
            )
          })}
        </ul>
      </div>
    </div>
  )
}
