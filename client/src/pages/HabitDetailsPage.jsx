import { useEffect, useState } from 'react'
import { Link, useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { apiFetch } from '../api/client.js'
import ActivityHeatmap from '../components/ActivityHeatmap.jsx'
import BackLink from '../components/BackLink.jsx'
import HabitMonth, { MonthLegend } from '../components/HabitMonth.jsx'
import HabitBadge from '../components/HabitBadge.jsx'
import Icon from '../components/Icon.jsx'
import LoadError from '../components/LoadError.jsx'
import PageHeader from '../components/PageHeader.jsx'
import PeriodNav from '../components/PeriodNav.jsx'
import { useAuth } from '../context/AuthContext.jsx'
import { useBackHere } from '../hooks/useBackHere.js'
import ValueChart from '../components/charts/ValueChart.jsx'
import { addMonths } from '../utils/calendar.js'
import { formatDate, isValidDate, localDateString } from '../utils/dates.js'
import { formatAverage, frequencyLabel, streakUnitLabel, targetLabel } from '../utils/habits.js'

// One stat tile: a label, a big value with a unit and an optional note below.
function StatTile({ label, value, unit, note }) {
  return (
    <div className="card stat">
      <span className="stat__label">{label}</span>
      <span className="stat__value">
        {value ?? '–'}
        {value != null && unit && <span className="stat__unit"> {unit}</span>}
      </span>
      {note && <span className="stat__note">{note}</span>}
    </div>
  )
}

// "88%", or "–" when no day counts yet.
function percentText(rate) {
  return rate.percent === null ? '–' : `${rate.percent}%`
}

// The habit's month, day by day, with arrows to earlier months (at most a year back, like the tracker below).
// The month is kept in the address (?month=2026-11), so it is still there after coming back from History.
function MonthCard({ statuses, onSelect }) {
  const dates = Object.keys(statuses).filter((date) => statuses[date] !== null)
  const first = dates[0].slice(0, 7)
  const last = dates.at(-1).slice(0, 7)
  const [searchParams, setSearchParams] = useSearchParams()
  const { state } = useLocation()
  const param = searchParams.get('month')
  const month = isValidDate(`${param}-01`) && param >= first && param <= last ? param : last

  return (
    <div className="card section habit-month-card">
      <PeriodNav
        label={formatDate(`${month}-01`, { month: 'long', year: 'numeric' })}
        unit="miesiąc"
        hasPrevious={month > first}
        hasNext={month < last}
        onChange={(step) =>
          // replace: no new entry in the browser's "back" history; state: the back link keeps its target
          setSearchParams({ month: addMonths(`${month}-01`, step).slice(0, 7) }, { replace: true, state })
        }
      />
      <HabitMonth month={month} statuses={statuses} onSelect={onSelect} />
      <MonthLegend />
    </div>
  )
}

// Habit details (/habits/:id): streaks, completion rate, average, the habit's own activity tracker
// and its value chart. Opened from the habit list, Today and Statistics.
// All numbers come from GET /api/habits/:id/details (the same rules as the Statistics screen).
export default function HabitDetailsPage() {
  const { id } = useParams()
  const navigate = useNavigate()
  const { user } = useAuth()
  const [today] = useState(localDateString)
  const [data, setData] = useState(null) // null = loading
  const [error, setError] = useState('')
  const [attempt, setAttempt] = useState(0) // "Spróbuj ponownie" (LoadError) increases it, which loads again

  useEffect(() => {
    let ignore = false
    apiFetch(`/habits/${id}/details?date=${today}`)
      .then((result) => {
        if (!ignore) setData(result)
      })
      .catch((err) => {
        if (!ignore) setError(err.message)
      })
    return () => {
      ignore = true // a late answer for a previous habit must not overwrite this one
    }
  }, [id, today, attempt])

  const backLink = <BackLink to="/habits" label="Twoje nawyki" />
  const backHere = useBackHere(data?.habit.name)

  if (error) {
    return (
      <section>
        <PageHeader title="Nawyk" subtitle={backLink} />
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
  if (!data) return <PageHeader title="Nawyk" subtitle={backLink} />

  const { habit, currentStreak, longestStreak, rate, average } = data
  // "Unikaj · 4 razy w tygodniu · Limit: 2 kawy · Kara: 5 zł"
  const rules = [
    habit.kind === 'avoid' && 'Unikaj',
    frequencyLabel(habit.daysPerWeek),
    targetLabel(habit),
    // with the jar's balance hidden (Profile setting) the amount is not shown, like on the /jar page
    habit.penaltyAmount && (user.jar_hidden ? 'Kara: ukryta' : `Kara: ${habit.penaltyAmount} zł`),
  ].filter(Boolean)
  // A day opens in History (only active habits are shown there).
  const openDay = habit.archived ? undefined : (date) => navigate(`/history?date=${date}`, { state: backHere })
  const hasValues = data.values?.some((point) => point.value !== null)

  return (
    <section className="page--wide">
      <PageHeader
        subtitle={backLink}
        title={
          <>
            <HabitBadge habit={habit} />
            {habit.name}
          </>
        }
        tabTitle={habit.name}
        note={(habit.archived ? ['Zarchiwizowany', ...rules] : rules).join(' · ')}
        action={
          <Link to={`/habits/${habit.id}/edit`} className="button button--icon" aria-label="Edytuj nawyk">
            <Icon name="pencil" />
          </Link>
        }
      />

      <div className="stat-grid section">
        {currentStreak && (
          <StatTile label="Obecna seria" value={currentStreak.count} unit={streakUnitLabel(currentStreak)} />
        )}
        <StatTile label="Rekord" value={longestStreak.count} unit={streakUnitLabel(longestStreak)} />
        <StatTile
          label="Skuteczność (30 dni)"
          value={percentText(rate.month)}
          note={`Od początku: ${percentText(rate.all)}`}
        />
        {average && (
          <StatTile
            label="Średnio (30 dni)"
            value={average.month.value === null ? null : formatAverage(average.month.value)}
            unit={habit.unit}
            note={
              average.all.value === null ? null : `Od początku: ${formatAverage(average.all.value)} ${habit.unit}`
            }
          />
        )}
      </div>

      {Object.values(data.statuses).some((status) => status !== null) && (
        <MonthCard key={habit.id} statuses={data.statuses} onSelect={openDay} />
      )}

      {data.days.length > 0 && (
        <div className="card section">
          <h2 className="heatmap__title">Ostatni rok</h2>
          <ActivityHeatmap
            days={data.days}
            habit={habit}
            onSelect={openDay}
          />
        </div>
      )}

      {hasValues && (
        <div className="section">
          <ValueChart habit={habit} points={data.values} unit="day" />
        </div>
      )}
    </section>
  )
}
