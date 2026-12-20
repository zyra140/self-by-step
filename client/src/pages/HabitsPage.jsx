import { useCallback, useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { apiFetch } from '../api/client.js'
import BackLink from '../components/BackLink.jsx'
import { FirstHabitState } from '../components/EmptyState.jsx'
import HabitBadge from '../components/HabitBadge.jsx'
import Icon from '../components/Icon.jsx'
import LoadError from '../components/LoadError.jsx'
import PageHeader from '../components/PageHeader.jsx'
import { frequencyLabel, targetLabel } from '../utils/habits.js'

// One habit as a link to its details page (/habits/:id): name, kind, frequency and target.
// children: an extra button at the end of the row, shown instead of the arrow ("Przywróć").
function HabitRow({ habit, children }) {
  return (
    <li className="habit-item">
      <Link to={`/habits/${habit.id}`} className="list-row list-row--link habit-row">
        <HabitBadge habit={habit} variant="tile" />
        <span className="habit-tile__body">
          <span className="habit-tile__name">{habit.name}</span>
          <span className="habit-tile__meta">
            {habit.kind === 'avoid' && <span className="badge badge--avoid">Unikaj</span>}
            <span>{[frequencyLabel(habit.daysPerWeek), targetLabel(habit)].filter(Boolean).join(' · ')}</span>
          </span>
        </span>
        {!children && <Icon name="chevronRight" size={20} />}
      </Link>
      {children}
    </li>
  )
}

// "Twoje nawyki": all habits of the user, active ones first, archived ones below.
export default function HabitsPage() {
  const [habits, setHabits] = useState(null) // null = still loading
  const [error, setError] = useState('')
  const [restoringId, setRestoringId] = useState(null) // the habit being restored now
  const [restoreError, setRestoreError] = useState('')
  const activeTitleRef = useRef(null)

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

  // "Przywróć": the habit moves from the archive to the active ones.
  async function handleRestore(habit) {
    setRestoreError('')
    setRestoringId(habit.id)
    try {
      await apiFetch(`/habits/${habit.id}`, { method: 'PUT', body: { ...habit, archived: false } })
      await load()
      // The pressed button is gone, so the focus (and the screen) moves to the list with the restored habit.
      activeTitleRef.current?.focus()
    } catch (err) {
      setRestoreError(err.message)
    } finally {
      setRestoringId(null)
    }
  }

  const header = (
    <PageHeader
      title="Twoje nawyki"
      subtitle={<BackLink to="/profile" label="Profil" />}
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
        <h2 className="section__title" ref={activeTitleRef} tabIndex={-1}>Aktywne</h2>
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
          {restoreError && <p className="form__error" role="alert">{restoreError}</p>}
          <ul className="list">
            {archived.map((habit) => (
              <HabitRow key={habit.id} habit={habit}>
                <button
                  type="button"
                  className="button button--outline habit-item__restore"
                  onClick={() => handleRestore(habit)}
                  disabled={restoringId !== null}
                  aria-label={`Przywróć: ${habit.name}`}
                >
                  Przywróć
                </button>
              </HabitRow>
            ))}
          </ul>
        </div>
      )}
    </section>
  )
}
