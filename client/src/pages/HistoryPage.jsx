import { useCallback, useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { apiFetch } from '../api/client.js'
import DayHabitList from '../components/DayHabitList.jsx'
import Icon from '../components/Icon.jsx'
import PageHeader from '../components/PageHeader.jsx'
import { addDays, formatDate, isValidDate, localDateString, weekStart } from '../utils/dates.js'

const WEEKDAYS = ['pn', 'wt', 'śr', 'cz', 'pt', 'sb', 'nd']

// Status of one day in the week strip, from the counts sent by the API
// (daySummary() in server/src/lib/streaks.js: active, logged, successful and skipped habits).
// Skipped habits are not in `active`, so a day where everything else was done is full,
// and so is a day where every habit was skipped.
function dayStatus(day, today) {
  if (day.date > today || day.active + day.skipped === 0) return 'none' // future day or no habits yet: no dot
  if (day.successful === day.active) return 'full'
  if (day.logged === 0) return 'empty' // nothing logged (maybe forgotten)
  if (day.successful > 0) return 'partial'
  return 'failed' // something logged, but no habit was a success
}

// The dots explained under the week strip (and read by screen readers on each day).
const STATUS_LABELS = {
  full: 'wszystkie wykonane',
  partial: 'część wykonana',
  failed: 'nic nie wykonano',
  empty: 'brak wpisów',
}

// e.g. "7 – 13 grudnia 2026", or "30 lis – 6 grudnia 2026" when the week spans two months.
function weekLabel(monday) {
  const sunday = addDays(monday, 6)
  const sameMonth = monday.slice(0, 7) === sunday.slice(0, 7)
  const start = formatDate(monday, sameMonth ? { day: 'numeric' } : { day: 'numeric', month: 'short' })
  return `${start} – ${formatDate(sunday, { day: 'numeric', month: 'long', year: 'numeric' })}`
}

const longDate = (date) => formatDate(date, { weekday: 'long', day: 'numeric', month: 'long' })

export default function HistoryPage() {
  const [today] = useState(localDateString)
  // The selected day is kept in the address (/history?date=2026-12-10), so the "Uzupełnij
  // poprzednie dni" card can link to it. A missing, invalid or future date means today.
  const [searchParams, setSearchParams] = useSearchParams()
  const param = searchParams.get('date')
  const date = isValidDate(param) && param <= today ? param : today

  const [data, setData] = useState(null) // { date, editable, week, habits }; null = still loading
  const [loadError, setLoadError] = useState('')

  // Loads the selected day and its week. Runs again whenever the selected date changes.
  const loadDay = useCallback(() => apiFetch(`/habits/history?date=${date}`).then(setData), [date])

  useEffect(() => {
    loadDay().then(
      () => setLoadError(''),
      (err) => setLoadError(err.message),
    )
  }, [loadDay])

  // replace: true - changing the day does not add entries to the browser's "back" history.
  const selectDate = (newDate) => setSearchParams({ date: newDate }, { replace: true })

  const monday = weekStart(date)
  const isCurrentWeek = monday === weekStart(today)
  const nextWeekDate = addDays(date, 7) > today ? today : addDays(date, 7)

  return (
    // page--wide + history: on wide screens the week strip is a side column on the left
    // and the selected day's habits are next to it (index.css, section 15).
    <section className="page--wide">
      <PageHeader title="Historia" />

      <div className="history">
        <div className="card section history__aside">
          <div className="week-nav">
            <button
              type="button"
              className="button button--ghost button--icon"
              onClick={() => selectDate(addDays(date, -7))}
              aria-label="Poprzedni tydzień"
            >
              <Icon name="chevronLeft" />
            </button>
            <strong>{weekLabel(monday)}</strong>
            <button
              type="button"
              className="button button--ghost button--icon"
              onClick={() => selectDate(nextWeekDate)}
              disabled={isCurrentWeek}
              aria-label="Następny tydzień"
            >
              <Icon name="chevronRight" />
            </button>
          </div>

          {data && (
            <div className="week-strip">
              {data.week.map((day, index) => {
                const status = dayStatus(day, today)
                const isSelected = day.date === data.date
                return (
                  <button
                    key={day.date}
                    type="button"
                    className={`week-strip__day${isSelected ? ' week-strip__day--selected' : ''}`}
                    onClick={() => selectDate(day.date)}
                    disabled={day.date > today}
                    aria-pressed={isSelected}
                    aria-label={STATUS_LABELS[status] ? `${longDate(day.date)}: ${STATUS_LABELS[status]}` : longDate(day.date)}
                  >
                    <span className="week-strip__weekday">{WEEKDAYS[index]}</span>
                    <span className="week-strip__number">{Number(day.date.slice(8))}</span>
                    <span className={`week-strip__dot week-strip__dot--${status}`} />
                  </button>
                )
              })}
            </div>
          )}

          <ul className="week-legend" aria-hidden="true">
            {Object.entries(STATUS_LABELS).map(([status, label]) => (
              <li key={status}>
                <span className={`week-strip__dot week-strip__dot--${status}`} />
                {label}
              </li>
            ))}
          </ul>
        </div>

        <div className="history__main">
          {loadError && <p className="form__error section" role="alert">{loadError}</p>}

          {data && (
            <div className="section">
              <h2 className="section__title">{longDate(data.date)}</h2>
              {!data.editable && (
                <p className="history-note">Ten dzień jest tylko do podglądu. Wpisy można zmieniać do 7 dni wstecz.</p>
              )}
              {data.habits.length === 0 ? (
                <p className="card">W tym dniu nie było jeszcze żadnych nawyków.</p>
              ) : (
                // key: a new list for every day, so an open value form does not stay open after switching days
                <DayHabitList
                  key={data.date}
                  habits={data.habits}
                  date={data.date}
                  editable={data.editable}
                  showLogStatus
                  onChange={loadDay}
                />
              )}
            </div>
          )}
        </div>
      </div>
    </section>
  )
}
