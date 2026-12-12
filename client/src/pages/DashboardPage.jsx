import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { apiFetch } from '../api/client.js'
import CatchUpCard from '../components/CatchUpCard.jsx'
import DayHabitList from '../components/DayHabitList.jsx'
import { FirstHabitState } from '../components/EmptyState.jsx'
import Icon from '../components/Icon.jsx'
import PageHeader from '../components/PageHeader.jsx'
import ProgressCard from '../components/ProgressCard.jsx'
import { useAuth } from '../context/AuthContext.jsx'
import { formatDate, localDateString } from '../utils/dates.js'

export default function DashboardPage() {
  const { user } = useAuth()
  // The date is taken once, when the page opens (after midnight a refresh shows the new day).
  const [today] = useState(localDateString)
  const [data, setData] = useState(null) // { habits, missingDays }; null = still loading
  const [loadError, setLoadError] = useState('')

  // Loads the habits with today's status, streaks and week progress (calculated by the server).
  // useCallback keeps the same function between renders (it changes only if `today` changes),
  // so the effect below runs once, when the page opens.
  const loadHabits = useCallback(() => apiFetch(`/habits/today?date=${today}`).then(setData), [today])

  useEffect(() => {
    loadHabits().catch((err) => setLoadError(err.message))
  }, [loadHabits])

  const header = (
    <PageHeader
      subtitle={formatDate(today, { weekday: 'long', day: 'numeric', month: 'long' })}
      title="Dzisiaj"
      note={user.name ? `Cześć, ${user.name}!` : null}
      action={
        <Link to="/habits/new" className="button button--icon" aria-label="Dodaj nawyk">
          <Icon name="plus" />
        </Link>
      }
    />
  )

  if (loadError) {
    return (
      <section>
        {header}
        <p className="form__error" role="alert">{loadError}</p>
      </section>
    )
  }
  if (!data) return header

  const { habits, missingDays } = data
  if (habits.length === 0) {
    return (
      <section>
        {header}
        <FirstHabitState />
      </section>
    )
  }

  const doneCount = habits.filter((habit) => habit.success).length

  return (
    <section>
      {header}
      <ProgressCard done={doneCount} total={habits.length} />
      <CatchUpCard days={missingDays} />
      <div className="section">
        <h2 className="section__title">Nawyki</h2>
        <DayHabitList habits={habits} date={today} onChange={loadHabits} />
        <p className="page-link">
          <Link to="/habits">Zarządzaj nawykami</Link>
        </p>
      </div>
    </section>
  )
}
