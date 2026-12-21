import { startTransition, useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { apiFetch } from '../api/client.js'
import EmptyState from '../components/EmptyState.jsx'
import HabitBadge from '../components/HabitBadge.jsx'
import LoadError from '../components/LoadError.jsx'
import SuccessChart from '../components/charts/SuccessChart.jsx'
import TrendChart from '../components/charts/TrendChart.jsx'
import ValueChart from '../components/charts/ValueChart.jsx'
import WeekdayChart from '../components/charts/WeekdayChart.jsx'
import Icon from '../components/Icon.jsx'
import PageHeader from '../components/PageHeader.jsx'
import { useAuth } from '../context/AuthContext.jsx'
import { useBackHere } from '../hooks/useBackHere.js'
import { localDateString } from '../utils/dates.js'
import { formatAverage, formatNumber, streakLabel, streakUnitLabel } from '../utils/habits.js'

// Periods of the switcher; `value` is sent to the API as ?days=
const PERIODS = [
  { value: '7', label: '7 dni', note: 'ostatnie 7 dni' },
  { value: '30', label: '30 dni', note: 'ostatnie 30 dni' },
  { value: 'all', label: 'Wszystko', note: 'od początku' },
]

// "Średnio 1850 ml (cel 2000 ml)" for numeric habits, null for yes/no habits.
function averageLabel(habit) {
  if (!habit.average) return null
  const target = `${habit.kind === 'avoid' ? 'limit' : 'cel'} ${formatNumber(habit.targetValue)} ${habit.unit}`
  if (habit.average.value === null) return `Brak wpisów (${target})`
  return `Średnio ${formatAverage(habit.average.value)} ${habit.unit} (${target})`
}

// One row of the habit list: name, completion rate with a bar, streaks and average;
// a link to the habit details page.
function HabitStatsRow({ habit }) {
  const backHere = useBackHere('Statystyki')
  const { percent } = habit.rate
  const streaks = [
    habit.currentStreak && `Seria: ${streakLabel(habit.currentStreak)}`,
    `Rekord: ${streakLabel(habit.longestStreak)}`,
  ]
  const average = averageLabel(habit)

  return (
    <li>
      {/* the whole row opens the habit details page */}
      <Link to={`/habits/${habit.id}`} state={backHere} className="list-row list-row--link stats-row">
        <span className="list-row__label">
          <HabitBadge habit={habit} />
          {habit.name}
        </span>
        <span className="list-row__value">{percent === null ? '–' : `${percent}%`}</span>
        <span className="progress stats-row__bar">
          <span className="progress__bar" style={{ width: `${percent ?? 0}%` }} />
        </span>
        <span className="stats-row__meta">
          {streaks.filter(Boolean).join(' · ')}
          {average && <br />}
          {average}
        </span>
      </Link>
    </li>
  )
}

export default function StatsPage() {
  const { user } = useAuth()
  // The date is taken once, when the page opens (like on the "Today" screen).
  const [today] = useState(localDateString)
  // The period is kept in the address (/stats?days=all), so going back from another page restores it.
  const [searchParams, setSearchParams] = useSearchParams()
  const daysParam = searchParams.get('days')
  const period = PERIODS.some((option) => option.value === daysParam) ? daysParam : '30'
  const [data, setData] = useState(null) // the API response for `period`; null = loading
  const [loadError, setLoadError] = useState('')
  const [chartHabitId, setChartHabitId] = useState(null) // numeric habit picked for the value chart
  const [attempt, setAttempt] = useState(0) // "Spróbuj ponownie" (LoadError) increases it, which loads again

  // Reloads the statistics every time the period changes. Until the new data arrives,
  // the previous period stays on screen (no flicker). `ignore` drops a late answer:
  // when the user switches 7 -> 30 -> 7 quickly, an older response must not overwrite a newer one.
  useEffect(() => {
    let ignore = false
    apiFetch(`/habits/stats?date=${today}&days=${period}`)
      .then((result) => {
        if (ignore) return
        // Drawing the charts takes a moment (about 0.1-0.2 s). As a transition React may pause it
        // when the user does something more urgent, e.g. taps another tab, so the app keeps responding.
        startTransition(() => {
          setData(result)
          setLoadError('')
        })
      })
      .catch((err) => {
        if (!ignore) setLoadError(err.message)
      })
    return () => {
      ignore = true // cleanup: runs before the next request starts
    }
  }, [today, period, attempt])

  const header = <PageHeader title="Statystyki" />

  if (loadError) {
    return (
      <section className="page--wide">
        {header}
        <LoadError
          message={loadError}
          onRetry={() => {
            setLoadError('')
            setAttempt((count) => count + 1)
          }}
        />
      </section>
    )
  }

  const active = data?.habits.filter((habit) => !habit.archived) ?? []
  const archived = data?.habits.filter((habit) => habit.archived) ?? []

  // No habits at all, or none with a counted day yet (e.g. all added today and not done yet).
  if (data && !data.habits.some((habit) => habit.rate.countedDays > 0)) {
    return (
      <section className="page--wide">
        {header}
        <EmptyState
          title="Jeszcze za wcześnie"
          text="Statystyki pojawią się, gdy oznaczysz swoje nawyki przez kilka dni."
        />
      </section>
    )
  }

  const { rate, bestStreak } = data?.summary ?? {}

  // Numeric habits that have a value chart; the picked one, or the first by default.
  const numericHabits = active.filter((habit) => data.chart?.values[habit.id])
  const chartHabit = numericHabits.find((habit) => habit.id === chartHabitId) ?? numericHabits[0]

  return (
    // page--wide: on wide screens charts are side by side and the habit list has two columns
    // (index.css, section 15). Every state uses it, so the title does not jump.
    <section className="page--wide">
      {header}

      <div className="segmented section stats-period" role="radiogroup" aria-label="Okres">
        {PERIODS.map((option) => (
          <label key={option.value} className="segmented__option">
            <input
              type="radio"
              name="period"
              checked={period === option.value}
              onChange={() => setSearchParams({ days: option.value }, { replace: true })}
            />
            <span>{option.label}</span>
          </label>
        ))}
      </div>

      {data && (
        <>
          <div className="stat-grid section">
            <div className="card stat">
              <span className="stat__label">Skuteczność</span>
              <span className="stat__value">
                {rate ?? '–'}
                {rate != null && <span className="stat__unit">%</span>}
              </span>
              <span className="stat__note">{PERIODS.find((option) => option.value === String(data.period))?.note}</span>
            </div>
            <div className="card stat">
              <span className="stat__label">Najdłuższa obecna seria</span>
              {bestStreak ? (
                <>
                  <span className="stat__value">
                    {bestStreak.count}{' '}
                    <span className="stat__unit">{streakUnitLabel(bestStreak)}</span>
                  </span>
                  <span className="stat__note">{bestStreak.name}</span>
                </>
              ) : (
                <span className="stat__value">–</span>
              )}
            </div>
            {/* money jar (step 10b): shown only when some habit has a penalty; with the jar's balance
                hidden (Profile setting) no amounts, like on the /jar page */}
            {data.penalties && user.jar_hidden && (
              <div className="card stat">
                <span className="stat__label">Kary do skarbonki</span>
                <span className="stat__value stat__value--hidden">
                  <Icon name="eyeOff" size={22} />
                  ukryte
                </span>
                <span className="stat__note">Pokażesz je w Profilu</span>
              </div>
            )}
            {data.penalties && !user.jar_hidden && (
              <div className="card stat">
                <span className="stat__label">Kary do skarbonki</span>
                <span className="stat__value">
                  {data.penalties.total} <span className="stat__unit">zł</span>
                </span>
                {data.penalties.top && (
                  <span className="stat__note">
                    Najwięcej: {data.penalties.top.name} ({data.penalties.top.total} zł)
                  </span>
                )}
              </div>
            )}
          </div>

          {data.chart && (
            <div className="section chart-list">
              {/* days: successful / failed per day; "Wszystko" (weeks): the trend of the weekly success rate */}
              {data.chart.unit === 'week' ? (
                <TrendChart points={data.chart.success} today={today} />
              ) : (
                <SuccessChart points={data.chart.success} habits={data.chart.days} />
              )}

              {/* a chart for 30 days and "Wszystko"; for 7 days (null) a note in the same card */}
              <WeekdayChart points={data.chart.weekdays} period={data.period} />

              {/* on wide screens across both columns, below the two bar charts;
                  the habit picker is inside the chart's card, above the chart */}
              {chartHabit && (
                <ValueChart
                  habit={chartHabit}
                  points={data.chart.values[chartHabit.id]}
                  unit={data.chart.unit}
                  picker={
                    numericHabits.length > 1 && (
                      <div className="segmented chart__picker" role="radiogroup" aria-label="Nawyk na wykresie">
                        {numericHabits.map((habit) => (
                          <label key={habit.id} className="segmented__option">
                            <input
                              type="radio"
                              name="chart-habit"
                              checked={habit.id === chartHabit.id}
                              onChange={() => setChartHabitId(habit.id)}
                            />
                            <span>
                              <HabitBadge habit={habit} />
                              {habit.name}
                            </span>
                          </label>
                        ))}
                      </div>
                    )
                  }
                />
              )}

            </div>
          )}

          {active.length > 0 && (
            <div className="section">
              <h2 className="section__title">Skuteczność nawyków</h2>
              <ul className="list stats-list">
                {active.map((habit) => (
                  <HabitStatsRow key={habit.id} habit={habit} />
                ))}
              </ul>
            </div>
          )}

          {/* Archived habits with days in the period, e.g. the old version of a habit whose
              target was changed. Collapsed by default (<details> needs no JavaScript). */}
          {archived.length > 0 && (
            <details className="section stats-archived">
              <summary className="section__title">Zarchiwizowane ({archived.length})</summary>
              <ul className="list stats-list">
                {archived.map((habit) => (
                  <HabitStatsRow key={habit.id} habit={habit} />
                ))}
              </ul>
            </details>
          )}

          <p className="form__hint">
            Skuteczność to udane dni w stosunku do zaplanowanych (np. 4 z każdych 7 przy 4 razach w tygodniu).
            Dzisiejszy dzień liczy się, gdy jest już udany.
          </p>
        </>
      )}
    </section>
  )
}
