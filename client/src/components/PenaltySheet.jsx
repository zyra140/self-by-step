import { useState } from 'react'
import { Link } from 'react-router-dom'
import { addMonths, calendarDates } from '../utils/calendar.js'
import { formatDate } from '../utils/dates.js'
import { pluralize } from '../utils/habits.js'
import Icon from './Icon.jsx'
import Sheet from './Sheet.jsx'

const WEEKDAYS = ['pn', 'wt', 'śr', 'cz', 'pt', 'sb', 'nd']

// Button next to the amount to put into the jar (JarCard on Today, JarPage): opens the window below.
export function PenaltyButton({ jar, today, peek }) {
  const [isOpen, setIsOpen] = useState(false)
  // With the balance hidden only the days still to be paid are shown: the paid ones would reveal the sum in the jar.
  const days = peek ? jar.days : jar.days.filter((day) => day.left > 0)
  if (days.length === 0) return null

  return (
    <>
      <button type="button" className="jar__why" onClick={() => setIsOpen(true)}>
        <Icon name="history" size={18} />
        {jar.toDeposit > 0 ? `Za co te ${jar.toDeposit} zł?` : 'Zobacz dni z karami'}
      </button>
      {isOpen && (
        <PenaltySheet days={days} toDeposit={jar.toDeposit} today={today} onClose={() => setIsOpen(false)} />
      )}
    </>
  )
}

// The habits of several days added up: [{ id, name, count, amount }], the most expensive first.
function sumByHabit(days) {
  const habits = new Map()
  for (const { id, name, amount } of days.flatMap((day) => day.habits)) {
    const sum = habits.get(id) ?? { id, name, count: 0, amount: 0 }
    habits.set(id, { ...sum, count: sum.count + 1, amount: sum.amount + amount })
  }
  return [...habits.values()].sort((a, b) => b.amount - a.amount)
}

// "What is it for?": a small month calendar with the penalty of every failed day.
//   days - from GET /api/jar, oldest first: [{ date, total, left, habits: [{ id, name, amount }] }]
// Below the calendar: the whole month added up by habit, or one day after tapping it (tap again = the month).
function PenaltySheet({ days, toDeposit, today, onClose }) {
  const [month, setMonth] = useState(days.at(-1).date.slice(0, 7)) // starts where the newest penalty is
  const [selected, setSelected] = useState(null)

  const byDate = new Map(days.map((day) => [day.date, day]))
  const shown = selected ? [byDate.get(selected)] : days.filter((day) => day.date.startsWith(month))
  const total = shown.reduce((sum, day) => sum + day.total, 0)
  const left = shown.reduce((sum, day) => sum + day.left, 0)
  const habits = sumByHabit(shown)
  // so the month never seems to disagree with the amount in the title
  const leftEarlier = days.filter((day) => day.date < `${month}-01`).reduce((sum, day) => sum + day.left, 0)

  function changeMonth(step) {
    setMonth(addMonths(`${month}-01`, step).slice(0, 7))
    setSelected(null)
  }

  return (
    <Sheet onClose={onClose}>
      <h2 id="sheet-title" className="sheet__title" tabIndex={-1}>
        {toDeposit > 0 ? `Do wrzucenia ${toDeposit} zł` : 'Wszystko wrzucone'}
      </h2>

      <div>
        <div className="week-nav">
          <button
            type="button"
            className="button button--ghost button--icon"
            onClick={() => changeMonth(-1)}
            disabled={month <= days[0].date.slice(0, 7)}
            aria-label="Poprzedni miesiąc"
          >
            <Icon name="chevronLeft" />
          </button>
          <strong className="week-nav__label" aria-live="polite">
            {formatDate(`${month}-01`, { month: 'long', year: 'numeric' })}
          </strong>
          <button
            type="button"
            className="button button--ghost button--icon"
            onClick={() => changeMonth(1)}
            disabled={month >= today.slice(0, 7)}
            aria-label="Następny miesiąc"
          >
            <Icon name="chevronRight" />
          </button>
        </div>

        <div className="calendar penalty-calendar">
          {WEEKDAYS.map((weekday) => (
            <span key={weekday} className="calendar__weekday" aria-hidden="true">{weekday}</span>
          ))}
          {calendarDates(`${month}-01`, 'month').map((date) => {
            const day = byDate.get(date)
            const number = Number(date.slice(8))
            if (!date.startsWith(month)) return <span key={date} />
            if (!day) return <span key={date} className="penalty-day" aria-hidden="true">{number}</span>
            const isPaid = day.left === 0
            return (
              <button
                key={date}
                type="button"
                className={`penalty-day penalty-day--${isPaid ? 'paid' : 'due'}`}
                onClick={() => setSelected(date === selected ? null : date)}
                aria-pressed={date === selected}
                aria-label={`${formatDate(date, { day: 'numeric', month: 'long' })}: ${isPaid ? 'kara wrzucona' : `do wrzucenia ${day.left} zł`}`}
              >
                {number}
                <span className="penalty-day__amount">
                  {isPaid ? <Icon name="check" size={14} strokeWidth={3} /> : `−${day.left}`}
                </span>
              </button>
            )
          })}
        </div>
      </div>

      <div className="penalty-sum" aria-live="polite">
        <p className="penalty-sum__row">
          <strong className="penalty-sum__title">
            {selected ? formatDate(selected, { weekday: 'long', day: 'numeric', month: 'long' }) : 'Cały miesiąc'}
          </strong>
          <strong>{total} zł</strong>
        </p>
        {habits.length === 0 && <p className="jar__note">Brak kar w tym miesiącu.</p>}
        {habits.map((habit) => (
          <p key={habit.id} className="penalty-sum__row">
            <span>
              {habit.name}
              {!selected && (
                <span className="jar__muted"> · {habit.count} {pluralize(habit.count, 'dzień', 'dni', 'dni')}</span>
              )}
            </span>
            <span>{habit.amount} zł</span>
          </p>
        ))}
        {left < total && (
          <p className="jar__note">{left > 0 ? `Do wrzucenia zostało ${left} zł, reszta już wrzucona.` : 'Już wrzucone.'}</p>
        )}
        {selected ? (
          <Link to={`/history?date=${selected}`} className="penalty-sum__link">Zobacz ten dzień w Historii</Link>
        ) : (
          <>
            {leftEarlier > 0 && (
              <button type="button" className="penalty-sum__earlier" onClick={() => changeMonth(-1)}>
                Do tego {leftEarlier} zł z wcześniejszych miesięcy
                <Icon name="chevronRight" size={16} />
              </button>
            )}
            {habits.length > 0 && <p className="jar__note">Wybierz dzień, żeby zobaczyć, za co jest kara.</p>}
          </>
        )}
      </div>

      <button type="button" className="button button--outline button--block" onClick={onClose}>Zamknij</button>
    </Sheet>
  )
}
