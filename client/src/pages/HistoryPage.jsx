import { useCallback, useEffect, useRef, useState } from 'react'
import { useLocation, useSearchParams } from 'react-router-dom'
import { apiFetch } from '../api/client.js'
import ActivityHeatmap from '../components/ActivityHeatmap.jsx'
import BackLink from '../components/BackLink.jsx'
import CalendarGrid from '../components/CalendarGrid.jsx'
import DayHabitList from '../components/DayHabitList.jsx'
import Icon from '../components/Icon.jsx'
import LoadError from '../components/LoadError.jsx'
import PageHeader from '../components/PageHeader.jsx'
import { addMonths, calendarDates, heatmapStart, monthStart } from '../utils/calendar.js'
import { addDays, formatDate, isValidDate, localDateString, weekStart } from '../utils/dates.js'

const VIEWS = [
  { value: 'week', label: 'Tydzień' },
  { value: 'month', label: 'Miesiąc' },
]

// A horizontal swipe longer than this (in px) changes the week / month on touch screens.
const SWIPE_DISTANCE = 50

// e.g. "7 – 13 grudnia 2026", or "30 lis – 6 grudnia 2026" when the week spans two months.
function weekLabel(monday) {
  const sunday = addDays(monday, 6)
  const sameMonth = monday.slice(0, 7) === sunday.slice(0, 7)
  const start = formatDate(monday, sameMonth ? { day: 'numeric' } : { day: 'numeric', month: 'short' })
  return `${start} – ${formatDate(sunday, { day: 'numeric', month: 'long', year: 'numeric' })}`
}

const longDate = (date) => formatDate(date, { weekday: 'long', day: 'numeric', month: 'long' })

// The 7-day edit window (today and 6 days before) as a short range, e.g. "15–21 gru" or "28 lis – 4 gru"
function editWindowLabel(today) {
  const from = addDays(today, -6)
  const to = formatDate(today, { day: 'numeric', month: 'short' })
  if (from.slice(0, 7) === today.slice(0, 7)) return `${Number(from.slice(8))}–${to}`
  return `${formatDate(from, { day: 'numeric', month: 'short' })} – ${to}`
}

export default function HistoryPage() {
  const [today] = useState(localDateString)
  // The selected day and the calendar view are kept in the address (/history?date=2026-12-10&view=month),
  // so the "Uzupełnij poprzednie dni" card can link to a day and a refresh keeps the view.
  // A missing, invalid or future date means today; the week view is the default.
  const [searchParams, setSearchParams] = useSearchParams()
  const { state } = useLocation()
  const param = searchParams.get('date')
  const date = isValidDate(param) && param <= today ? param : today
  const view = searchParams.get('view') === 'month' ? 'month' : 'week'

  const [data, setData] = useState(null) // { date, editable, habits }; null = still loading
  const [days, setDays] = useState({}) // calendar day summaries by date: { '2026-12-10': {...} }
  const [yearDays, setYearDays] = useState([]) // activity tracker: summaries of the last year, oldest first
  const [loadError, setLoadError] = useState('')

  // The dates shown in the calendar. The calendar is loaded again only when they change
  // (another week or month), not when another day of the same week / month is selected.
  const dates = calendarDates(date, view)
  const from = dates[0]
  const to = dates.at(-1)
  // Whether any shown day (of this month in the month view) is in the 7-day edit window. If not, the whole
  // week / month is locked: no lock on every day, one sentence under the calendar instead.
  const editFrom = addDays(today, -6)
  const hasEditable = dates.some(
    (d) => d >= editFrom && d <= today && (view === 'week' || d.slice(0, 7) === date.slice(0, 7)),
  )

  const loadDay = useCallback(() => apiFetch(`/habits/history?date=${date}`).then(setData), [date])
  const loadCalendar = useCallback(
    () =>
      apiFetch(`/habits/calendar?from=${from}&to=${to}`).then((result) =>
        setDays(Object.fromEntries(result.days.map((day) => [day.date, day]))),
      ),
    [from, to],
  )
  // The activity tracker always shows the last year, so it is loaded once (and after every change).
  const loadYear = useCallback(
    () => apiFetch(`/habits/calendar?from=${heatmapStart(today)}&to=${today}`).then((result) => setYearDays(result.days)),
    [today],
  )

  useEffect(() => {
    loadDay().then(
      () => setLoadError(''),
      (err) => setLoadError(err.message),
    )
  }, [loadDay])

  useEffect(() => {
    loadCalendar().catch((err) => setLoadError(err.message))
  }, [loadCalendar])

  useEffect(() => {
    loadYear().catch((err) => setLoadError(err.message))
  }, [loadYear])

  // "Spróbuj ponownie" (LoadError): loads the day, the calendar and the tracker again.
  const retry = () =>
    Promise.all([loadDay(), loadCalendar(), loadYear()]).then(
      () => setLoadError(''),
      (err) => setLoadError(err.message),
    )

  // replace: true - changing the day or the view does not add entries to the browser's "back" history.
  // state: kept, so the back link still leads to the page that opened History.
  const show = (newDate, newView = view) => {
    const params = { date: newDate }
    if (newView === 'month') params.view = 'month'
    setSearchParams(params, { replace: true, state })
  }

  // Arrows: one week or one month back / forward. Forward never goes past today.
  const isCurrentPeriod = view === 'week' ? weekStart(date) === weekStart(today) : monthStart(date) === monthStart(today)
  const step = (direction) => {
    const newDate = view === 'week' ? addDays(date, 7 * direction) : addMonths(date, direction)
    show(newDate > today ? today : newDate)
  }
  const previous = () => step(-1)
  const next = () => {
    if (!isCurrentPeriod) step(1)
  }

  // Swipe left / right on the calendar (phones): the same as the arrows.
  const touchStart = useRef(null)
  const onTouchStart = (event) => {
    const touch = event.touches[0]
    touchStart.current = { x: touch.clientX, y: touch.clientY }
  }
  const onTouchEnd = (event) => {
    if (!touchStart.current) return
    const touch = event.changedTouches[0]
    const dx = touch.clientX - touchStart.current.x
    const dy = touch.clientY - touchStart.current.y
    touchStart.current = null
    // Mostly horizontal and long enough, so scrolling the page up and down does not change the week.
    if (Math.abs(dx) < SWIPE_DISTANCE || Math.abs(dx) < Math.abs(dy) * 2) return
    if (dx > 0) previous()
    else next()
  }

  const periodLabel =
    view === 'week' ? weekLabel(weekStart(date)) : formatDate(date, { month: 'long', year: 'numeric' })

  return (
    // page--wide + history: on wide screens the calendar is a side column on the left and the selected
    // day's habits are next to it (index.css, section 15); the activity tracker is below both.
    <section className="page--wide">
      {/* a tab of its own, so the back link is shown only when another page opened it (e.g. a habit) */}
      <PageHeader title="Historia" subtitle={state?.back && <BackLink />} />

      <div className="history">
        <div className="history__aside">
          <div className="card section history__calendar" onTouchStart={onTouchStart} onTouchEnd={onTouchEnd}>
            <div className="calendar-toolbar">
              <div className="segmented" role="radiogroup" aria-label="Widok kalendarza">
                {VIEWS.map((option) => (
                  <label key={option.value} className="segmented__option">
                    <input
                      type="radio"
                      name="calendar-view"
                      checked={view === option.value}
                      onChange={() => show(date, option.value)}
                    />
                    <span>{option.label}</span>
                  </label>
                ))}
              </div>
              {date !== today && (
                <button type="button" className="button button--ghost calendar-toolbar__today" onClick={() => show(today)}>
                  Dziś
                </button>
              )}
            </div>

            <div className="week-nav">
              <button
                type="button"
                className="button button--ghost button--icon"
                onClick={previous}
                aria-label={view === 'week' ? 'Poprzedni tydzień' : 'Poprzedni miesiąc'}
              >
                <Icon name="chevronLeft" />
              </button>
              <strong className="week-nav__label">
                {periodLabel}
                {/* a fully locked week / month: one lock next to its name instead of a lock on every day */}
                {!hasEditable && (
                  <span className="week-nav__lock" title="Tylko do podglądu">
                    <Icon name="lock" size={14} strokeWidth={2.5} />
                    <span className="visually-hidden"> (tylko do podglądu)</span>
                  </span>
                )}
              </strong>
              <button
                type="button"
                className="button button--ghost button--icon"
                onClick={next}
                disabled={isCurrentPeriod}
                aria-label={view === 'week' ? 'Następny tydzień' : 'Następny miesiąc'}
              >
                <Icon name="chevronRight" />
              </button>
            </div>

            <CalendarGrid
              dates={dates}
              days={days}
              month={view === 'month' ? date.slice(0, 7) : null}
              selected={date}
              today={today}
              onSelect={(newDate) => show(newDate)}
              showLocks={hasEditable}
            />
            {/* explains the two small icons in the corners of the days; a fully locked week / month has neither,
                so the notes are hidden there, but keep their space (no jump while browsing) */}
            <div className={`calendar__notes${hasEditable ? '' : ' calendar__notes--hidden'}`}>
              <p className="calendar__note">
                <Icon name="lock" size={14} strokeWidth={2.5} /> Tylko do podglądu (zmieniać możesz {editWindowLabel(today)})
              </p>
              <p className="calendar__note">
                <Icon name="pencil" size={14} strokeWidth={2.5} /> Nic nie zaznaczono, do uzupełnienia
              </p>
            </div>
          </div>
        </div>

        <div className="history__main">
          {loadError && <LoadError message={loadError} onRetry={retry} />}

          {data && (
            <div className="section">
              <h2 className="section__title">{longDate(data.date)}</h2>
              {!data.editable && (
                <p className="history-note">
                  <Icon name="lock" size={14} /> Ten dzień jest tylko do podglądu. Wpisy można zmieniać do 7 dni wstecz.
                </p>
              )}
              {data.habits.length === 0 ? (
                <p className="card">W tym dniu nie było jeszcze żadnych nawyków.</p>
              ) : (
                // key: a new list for every day, so an open value form does not stay open after switching days.
                // After a change the day, the calendar markers and the activity tracker are loaded again.
                <DayHabitList
                  key={data.date}
                  habits={data.habits}
                  date={data.date}
                  editable={data.editable}
                  // "Nieudany" only for days that are over: today can still become a success.
                  showLogStatus={data.date < today}
                  onChange={() => Promise.all([loadDay(), loadCalendar(), loadYear()])}
                />
              )}
            </div>
          )}
        </div>
      </div>

      {/* At the very bottom, across the whole width, outside the two columns (on wide screens the sticky
          calendar column would otherwise slide over it) */}
      {/* hidden until the data arrives (e.g. without a connection there would be an empty card) */}
      {yearDays.length > 0 && (
        <div className="card section history__heatmap">
          <h2 className="heatmap__title">Aktywność w ostatnim roku</h2>
          <ActivityHeatmap days={yearDays} selected={date} onSelect={(newDate) => show(newDate)} />
        </div>
      )}
    </section>
  )
}
