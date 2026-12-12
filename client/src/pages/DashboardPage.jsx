import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { apiFetch } from '../api/client.js'
import { FirstHabitState } from '../components/EmptyState.jsx'
import HabitTile from '../components/HabitTile.jsx'
import Icon from '../components/Icon.jsx'
import PageHeader from '../components/PageHeader.jsx'

// e.g. "sobota, 12 grudnia"
function formatToday() {
  return new Date().toLocaleDateString('pl-PL', { weekday: 'long', day: 'numeric', month: 'long' })
}

export default function DashboardPage() {
  const [habits, setHabits] = useState(null) // null = still loading
  const [error, setError] = useState('')

  useEffect(() => {
    apiFetch('/habits')
      .then((data) => setHabits(data.habits.filter((habit) => !habit.archived)))
      .catch((err) => setError(err.message))
  }, [])

  let content = null
  if (error) {
    content = <p className="form__error" role="alert">{error}</p>
  } else if (habits && habits.length === 0) {
    content = <FirstHabitState />
  } else if (habits) {
    // Marking habits as done comes in step 4; for now the tiles only show the list.
    content = (
      <div className="section">
        <h2 className="section__title">Nawyki</h2>
        <ul className="list">
          {habits.map((habit) => (
            <li key={habit.id}>
              <HabitTile habit={habit} />
            </li>
          ))}
        </ul>
        <p className="page-link">
          <Link to="/habits">Zarządzaj nawykami</Link>
        </p>
      </div>
    )
  }

  return (
    <section>
      <PageHeader
        subtitle={formatToday()}
        title="Dzisiaj"
        action={
          <Link to="/habits/new" className="button button--icon" aria-label="Dodaj nawyk">
            <Icon name="plus" />
          </Link>
        }
      />
      {content}
    </section>
  )
}
