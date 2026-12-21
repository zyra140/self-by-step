import { useEffect, useRef, useState } from 'react'
import { Link, useLocation, useSearchParams } from 'react-router-dom'
import { apiFetch } from '../api/client.js'
import { useBackHere } from '../hooks/useBackHere.js'
import { addMonths, calendarDates, monthStart } from '../utils/calendar.js'
import { addDays, formatDate, isValidDate, weekStart } from '../utils/dates.js'
import { DAY_STATUSES } from '../utils/dayStatuses.js'
import { pluralize } from '../utils/habits.js'
import HabitMonth, { MonthLegend } from './HabitMonth.jsx'
import PeriodNav from './PeriodNav.jsx'
import StatusMark from './StatusMark.jsx'

const DAY_NAMES = ['pn', 'wt', 'śr', 'cz', 'pt', 'sb', 'nd'] // the same as on the weekday chart
const VIEWS = [
  { value: 'week', label: 'Tydzień' },
  { value: 'month', label: 'Miesiąc' },
]

// A habit opened from this card leads back to it, not to the top of Today.
const CARD_ID = 'jak-mi-idzie'

// "14–20 grudnia", or "30 listopada – 6 grudnia" when the week is in two months.
function weekLabel(monday) {
  const sunday = addDays(monday, 6)
  const full = { day: 'numeric', month: 'long' }
  if (monday.slice(0, 7) !== sunday.slice(0, 7)) return `${formatDate(monday, full)} – ${formatDate(sunday, full)}`
  return `${Number(monday.slice(8))}–${formatDate(sunday, full)}`
}

const countOf = (habit, status) => Object.values(habit.statuses).filter((value) => value === status).length

// Successful days and the weekly goal, e.g. { done: 3, required: 4 }. A daily habit added mid-week
// needs only the days since it was added.
function weekResult(habit) {
  const existing = Object.values(habit.statuses).filter((status) => status !== null).length
  return { done: countOf(habit, 'done'), required: habit.daysPerWeek === 7 ? existing : habit.daysPerWeek }
}

// One thin row per habit: the name, 7 small squares and the result.
function WeekTable({ habits, monday, today }) {
  const backHere = useBackHere('Dzisiaj', `#${CARD_ID}`)
  const dates = calendarDates(monday, 'week')
  return (
    <>
      <div className="week-card__row week-card__row--head" aria-hidden="true">
        <span />
        <div className="week-card__days">
          {dates.map((date, index) => (
            <span key={date} className={date === today ? 'week-card__today' : undefined}>{DAY_NAMES[index]}</span>
          ))}
        </div>
      </div>
      <ul className="week-card__list">
        {habits.map((habit) => {
          const { done, required } = weekResult(habit)
          return (
            <li key={habit.id}>
              <Link to={`/habits/${habit.id}`} state={backHere} className="week-card__row">
                <span className="week-card__name" title={habit.name}>{habit.name}</span>
                <span className="week-card__days">
                  {dates.map((date) => {
                    const status = habit.statuses[date]
                    return (
                      <span key={date}>
                        {DAY_STATUSES[status] && (
                          <>
                            <StatusMark status={status} />
                            <span className="visually-hidden">
                              {formatDate(date, { weekday: 'long' })}: {DAY_STATUSES[status].label}
                            </span>
                          </>
                        )}
                      </span>
                    )
                  })}
                </span>
                <span className={`week-card__result${done >= required ? ' week-card__result--done' : ''}`}>
                  {done}/{required}
                </span>
              </Link>
            </li>
          )
        })}
      </ul>
    </>
  )
}

// A small calendar per habit, two next to each other, so the whole month fits on about one screen.
function MonthCards({ habits, month }) {
  const backHere = useBackHere('Dzisiaj', `#${CARD_ID}`)
  return (
    <ul className="month-cards">
      {habits.map((habit) => {
        const done = countOf(habit, 'done')
        const failed = countOf(habit, 'failed')
        const result = `${done} ${pluralize(done, 'udany', 'udane', 'udanych')}, ${failed} ${pluralize(failed, 'nieudany', 'nieudane', 'nieudanych')}`
        return (
          <li key={habit.id}>
            <Link to={`/habits/${habit.id}`} state={backHere} className="month-cards__item">
              <strong className="month-cards__name">{habit.name}</strong>
              <span className="month-cards__result">{result}</span>
              <HabitMonth month={month} statuses={habit.statuses} isSmall />
            </Link>
          </li>
        )
      })}
    </ul>
  )
}

// "Jak mi idzie" card on Today: every habit in a week (squares) or in a month (small calendars).
// The arrows go back to earlier periods; a habit opens its own page.
// The chosen view and period are kept in the address (/?view=month&start=2026-11-01), like in History,
// so they are the same after coming back from the habit page.
//   habits - from GET /api/habits/today (habit.week = the statuses of the current week, so the card is
//            complete at once; other periods are loaded from GET /api/habits/overview)
//   today  - 'YYYY-MM-DD'
export default function OverviewCard({ habits, today }) {
  const [searchParams, setSearchParams] = useSearchParams()
  const { hash } = useLocation()
  const cardRef = useRef(null)
  const [loaded, setLoaded] = useState(null) // { view, start, habits } of the last loaded period
  const [error, setError] = useState('')

  const firstOf = (kind, date) => (kind === 'week' ? weekStart(date) : monthStart(date))
  const view = searchParams.get('view') === 'month' ? 'month' : 'week'
  // the first day of the chosen week / month; a missing, invalid or future date means the current one
  const param = searchParams.get('start')
  const start = firstOf(view, isValidDate(param) && param <= today ? param : today)
  const isCurrentWeek = view === 'week' && start === weekStart(today)

  // Loads the chosen period; also after a habit was marked (`habits` changes then).
  useEffect(() => {
    if (isCurrentWeek) return
    let ignore = false
    const end = view === 'week' ? addDays(start, 6) : addDays(addMonths(start, 1), -1)
    apiFetch(`/habits/overview?from=${start}&to=${end}`).then(
      (data) => {
        if (ignore) return
        setLoaded({ view, start, habits: data.habits })
        setError('')
      },
      (err) => !ignore && setError(err.message),
    )
    return () => {
      ignore = true // a late answer must not replace a newer period
    }
  }, [view, start, isCurrentWeek, habits])

  // Back from a habit page (the address ends with #jak-mi-idzie): scrolls to this card, once its period is loaded.
  const isReady = isCurrentWeek || (loaded?.view === view && loaded.start === start)
  useEffect(() => {
    if (isReady && hash === `#${CARD_ID}`) cardRef.current.scrollIntoView()
  }, [isReady, hash])

  // Until a new period is loaded, the previous one stays on the screen, so the card does not jump.
  // Only one of the same view: a month loaded earlier must not flash while going back a week.
  const currentWeek = {
    view: 'week',
    start: weekStart(today),
    habits: habits.map((habit) => ({ ...habit, statuses: habit.week })),
  }
  const shown = isCurrentWeek || !loaded || loaded.view !== view ? currentWeek : loaded
  // a habit added later has no days in an earlier period
  const shownHabits = shown.habits.filter((habit) => Object.values(habit.statuses).some((status) => status !== null))
  const firstDay = habits.reduce((first, habit) => (habit.createdDate < first ? habit.createdDate : first), today)

  // replace: true - no new entries in the browser's "back" history, like in History.
  function show(newView, newStart) {
    setSearchParams({ view: newView, start: newStart }, { replace: true })
    setError('')
  }

  return (
    <div id={CARD_ID} ref={cardRef} className="card section week-card">
      <h2 className="week-card__title">Jak mi idzie</h2>
      <div className="segmented" role="radiogroup" aria-label="Okres">
        {VIEWS.map((option) => (
          <label key={option.value} className="segmented__option">
            <input
              type="radio"
              name="overview-view"
              checked={view === option.value}
              onChange={() => show(option.value, firstOf(option.value, today))}
            />
            <span>{option.label}</span>
          </label>
        ))}
      </div>
      <PeriodNav
        label={shown.view === 'week' ? weekLabel(shown.start) : formatDate(shown.start, { month: 'long', year: 'numeric' })}
        unit={view === 'week' ? 'tydzień' : 'miesiąc'}
        hasPrevious={start > firstOf(view, firstDay)}
        hasNext={start < firstOf(view, today)}
        onChange={(step) => show(view, view === 'week' ? addDays(start, 7 * step) : addMonths(start, step))}
      />
      {error && <p className="form__error" role="alert">{error}</p>}
      {shown.view === 'week' ? (
        <WeekTable habits={shownHabits} monday={shown.start} today={today} />
      ) : (
        <>
          <MonthCards habits={shownHabits} month={shown.start.slice(0, 7)} />
          <MonthLegend />
        </>
      )}
    </div>
  )
}
