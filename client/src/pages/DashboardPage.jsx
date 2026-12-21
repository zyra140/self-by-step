import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { apiFetch } from '../api/client.js'
import CatchUpCard from '../components/CatchUpCard.jsx'
import DayStairs from '../components/DayStairs.jsx'
import DayHabitList from '../components/DayHabitList.jsx'
import { FirstHabitState } from '../components/EmptyState.jsx'
import Icon from '../components/Icon.jsx'
import JarCard from '../components/JarCard.jsx'
import LoadError from '../components/LoadError.jsx'
import PageHeader from '../components/PageHeader.jsx'
import OverviewCard from '../components/OverviewCard.jsx'
import { useAuth } from '../context/AuthContext.jsx'
import { formatDate, localDateString } from '../utils/dates.js'
import { dayState } from '../utils/habits.js'

// The big title of the Today screen: a greeting that depends on the time of day, e.g. "Dzień dobry, Hubert!"
// (the tab at the bottom already says this is Today; the browser tab title stays "Dzisiaj").
function greeting(name) {
  const hour = new Date().getHours()
  const text = hour >= 5 && hour < 18 ? 'Dzień dobry' : 'Dobry wieczór'
  return name ? `${text}, ${name}!` : `${text}!`
}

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

  // Loads the page data; on failure the page shows LoadError, whose button calls this again.
  const loadPage = useCallback(
    () => loadHabits().then(() => setLoadError(''), (err) => setLoadError(err.message)),
    [loadHabits],
  )

  useEffect(() => {
    loadPage()
  }, [loadPage])

  const header = (
    <PageHeader
      subtitle={formatDate(today, { weekday: 'long', day: 'numeric', month: 'long' })}
      title={greeting(user.name)}
      tabTitle="Dzisiaj"
      action={
        <Link to="/habits/new" className="button button--icon" aria-label="Dodaj nawyk">
          <Icon name="plus" />
        </Link>
      }
    />
  )

  // page--wide: on wide screens the page is not limited to the narrow column and the habit list
  // gets a side column (index.css, section 15). Every state uses it, so the title does not jump.
  if (loadError) {
    return (
      <section className="page--wide today-page">
        {header}
        <LoadError message={loadError} onRetry={loadPage} />
      </section>
    )
  }
  if (!data) return <section className="page--wide today-page">{header}</section>

  const { habits, missingDays } = data
  if (habits.length === 0) {
    return (
      <section className="page--wide today-page">
        {header}
        <FirstHabitState />
      </section>
    )
  }

  return (
    <section className="page--wide today-page">
      {header}
      <div className="today">
        {/* side column: first in HTML, so on phones it stays above the habit list */}
        <div className="today__aside">
          {/* one step per habit, colored by its state (skipped ones stay as dashed steps) */}
          <DayStairs states={habits.map(dayState)} />
          <CatchUpCard days={missingDays} />
        </div>
        <div className="section today__main">
          <h2 className="section__title">Nawyki</h2>
          <DayHabitList habits={habits} date={today} onChange={loadHabits} />
          <OverviewCard habits={habits} today={today} />
        </div>
        {/* money jar: the last thing on phones; on wide screens in the side column, below the progress
            (index.css, section 15) */}
        <div className="today__jar">
          <JarCard today={today} refreshKey={habits} />
        </div>
      </div>
    </section>
  )
}
