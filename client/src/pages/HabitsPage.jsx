import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { apiFetch } from '../api/client.js'
import { FirstHabitState } from '../components/EmptyState.jsx'
import HabitBadge from '../components/HabitBadge.jsx'
import Icon from '../components/Icon.jsx'
import LoadError from '../components/LoadError.jsx'
import PageHeader from '../components/PageHeader.jsx'
import { habitColorClass } from '../utils/habitLooks.js'
import { frequencyLabel, targetLabel } from '../utils/habits.js'

// One habit as a link to its details page (/habits/:id): name, kind, frequency and target.
function HabitRow({ habit }) {
  return (
    <li>
      <Link to={`/habits/${habit.id}`} className={`list-row list-row--link${habitColorClass(habit)}`}>
        <span className="habit-tile__body">
          <span className="habit-tile__name">
            <HabitBadge habit={habit} />
            {habit.name}
          </span>
          <span className="habit-tile__meta">
            {habit.kind === 'avoid' && <span className="badge badge--avoid">Unikaj</span>}
            <span>{[frequencyLabel(habit.daysPerWeek), targetLabel(habit)].filter(Boolean).join(' · ')}</span>
          </span>
        </span>
        <Icon name="chevronRight" size={20} />
      </Link>
    </li>
  )
}

// "Twoje nawyki": all habits of the user, active ones first, archived ones below.
export default function HabitsPage() {
  const [habits, setHabits] = useState(null) // null = still loading
  const [error, setError] = useState('')

  // Loads the list; on failure LoadError shows the message and calls this again on "Spróbuj ponownie".
  const load = useCallback(
    () =>
      apiFetch('/habits').then(
        (data) => {
          setHabits(data.habits)
          setError('')
        },
        (err) => setError(err.message),
      ),
    [],
  )

  useEffect(() => {
    load()
  }, [load])

  const header = (
    <PageHeader
      title="Twoje nawyki"
      action={
        <Link to="/habits/new" className="button button--icon" aria-label="Dodaj nawyk">
          <Icon name="plus" />
        </Link>
      }
    />
  )

  if (error) {
    return (
      <section>
        {header}
        <LoadError message={error} onRetry={load} />
      </section>
    )
  }
  if (!habits) return header

  if (habits.length === 0) {
    return (
      <section>
        {header}
        <FirstHabitState />
      </section>
    )
  }

  const active = habits.filter((habit) => !habit.archived)
  const archived = habits.filter((habit) => habit.archived)

  return (
    <section>
      {header}
      <div className="section">
        <h2 className="section__title">Aktywne</h2>
        {active.length > 0 ? (
          <ul className="list">
            {active.map((habit) => <HabitRow key={habit.id} habit={habit} />)}
          </ul>
        ) : (
          <p className="card">Wszystkie nawyki są zarchiwizowane.</p>
        )}
      </div>
      {archived.length > 0 && (
        <div className="section">
          <h2 className="section__title">Zarchiwizowane</h2>
          <ul className="list">
            {archived.map((habit) => <HabitRow key={habit.id} habit={habit} />)}
          </ul>
        </div>
      )}
    </section>
  )
}
