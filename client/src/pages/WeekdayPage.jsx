import { useEffect, useRef, useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { apiFetch } from '../api/client.js'
import EmptyState from '../components/EmptyState.jsx'
import HabitBadge from '../components/HabitBadge.jsx'
import Icon from '../components/Icon.jsx'
import LoadError from '../components/LoadError.jsx'
import PageHeader from '../components/PageHeader.jsx'
import { formatDate, localDateString } from '../utils/dates.js'

const TITLES = ['Poniedziałki', 'Wtorki', 'Środy', 'Czwartki', 'Piątki', 'Soboty', 'Niedziele']

// How each status from the API looks (an icon, so the meaning never depends on the color alone)
// and how it is called in the legend and for screen readers.
const STATUSES = {
  done: { icon: 'check', label: 'udany' },
  failed: { icon: 'close', label: 'nieudany' },
  skipped: { icon: 'minus', label: 'pominięty lub odpoczynek' },
  empty: { icon: null, label: 'brak wpisu' }, // an empty ring
}

function StatusMark({ status }) {
  const { icon } = STATUSES[status]
  return (
    <span className={`weekday-mark weekday-mark--${status}`} aria-hidden="true">
      {icon && <Icon name={icon} size={16} />}
    </span>
  )
}

// One weekday in detail (/stats/weekday/3?days=30), opened from the "Dni tygodnia" chart:
// a table with habits in rows and the dates of that weekday in columns.
// Data: GET /api/habits/stats/weekday/:weekday (the same rules as the chart, so the percent is the same).
export default function WeekdayPage() {
  const { weekday } = useParams()
  const [searchParams] = useSearchParams()
  const period = searchParams.get('days') === 'all' ? 'all' : '30'
  const [today] = useState(localDateString)
  const [data, setData] = useState(null) // null = loading
  const [error, setError] = useState('')
  const [attempt, setAttempt] = useState(0) // "Spróbuj ponownie" (LoadError) increases it, which loads again
  const scrollRef = useRef(null)

  useEffect(() => {
    let ignore = false
    apiFetch(`/habits/stats/weekday/${weekday}?date=${today}&days=${period}`)
      .then((result) => {
        if (!ignore) setData(result)
      })
      .catch((err) => {
        if (!ignore) setError(err.message)
      })
    return () => {
      ignore = true
    }
  }, [weekday, period, today, attempt])

  // Many dates ("Wszystko") do not fit on the screen: start at the newest ones, on the right.
  useEffect(() => {
    if (scrollRef.current) scrollRef.current.scrollLeft = scrollRef.current.scrollWidth
  }, [data])

  const title = TITLES[weekday - 1] ?? 'Dzień tygodnia'
  const backLink = (
    <Link to={`/stats?days=${period}`} className="back-link">
      <Icon name="chevronLeft" size={16} />
      Statystyki
    </Link>
  )

  if (error) {
    return (
      <section className="page--wide">
        <PageHeader title={title} subtitle={backLink} />
        <LoadError
          message={error}
          onRetry={() => {
            setError('')
            setAttempt((count) => count + 1)
          }}
        />
      </section>
    )
  }
  if (!data) {
    return (
      <section className="page--wide">
        <PageHeader title={title} subtitle={backLink} />
      </section>
    )
  }

  const periodLabel = period === 'all' ? 'cała historia' : 'ostatnie 30 dni'
  const summary =
    data.rate === null ? periodLabel : `${data.rate}% udanych (${data.successful} z ${data.active}), ${periodLabel}`

  return (
    <section className="page--wide">
      <PageHeader title={title} subtitle={backLink} note={summary} />

      {data.habits.length === 0 ? (
        <EmptyState title="Brak danych" text="W tym okresie nie było jeszcze takiego dnia z Twoimi nawykami." />
      ) : (
        <div className="card section weekday-card">
          {/* only the table scrolls sideways, not the page; the column with names stays in place */}
          <div className="weekday-scroll" ref={scrollRef} tabIndex={0} role="region" aria-label="Nawyki według dat">
            <table className="weekday-table">
              <thead>
                <tr>
                  <th scope="col">Nawyk</th>
                  {data.dates.map((date) => (
                    <th key={date} scope="col">
                      <Link
                        to={`/history?date=${date}`}
                        aria-label={`${formatDate(date, { day: 'numeric', month: 'long' })}: otwórz w Historii`}
                      >
                        {formatDate(date, { day: 'numeric', month: '2-digit' })}
                      </Link>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {data.habits.map((habit) => (
                  <tr key={habit.id}>
                    <th scope="row">
                      <Link to={`/habits/${habit.id}`}>
                        <HabitBadge habit={habit} />
                        <span>
                          {habit.name}
                          {habit.archived && <span className="weekday-table__note"> (archiwum)</span>}
                        </span>
                      </Link>
                    </th>
                    {habit.statuses.map((status, index) => (
                      <td key={data.dates[index]}>
                        {status && <StatusMark status={status} />}
                        <span className="visually-hidden">
                          {status ? STATUSES[status].label : 'nawyku nie było'}
                        </span>
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <ul className="weekday-legend">
            {Object.keys(STATUSES).map((status) => (
              <li key={status}>
                <StatusMark status={status} />
                {STATUSES[status].label}
              </li>
            ))}
          </ul>
        </div>
      )}

      {data.habits.length > 0 && (
        <p className="form__hint">
          Pominięte dni i dni odpoczynku nie obniżają procentu. Kliknij datę, żeby zobaczyć cały dzień w Historii.
        </p>
      )}
    </section>
  )
}
