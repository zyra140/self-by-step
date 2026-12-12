import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { apiFetch } from '../api/client.js'
import { FirstHabitState } from '../components/EmptyState.jsx'
import HabitTile from '../components/HabitTile.jsx'
import Icon from '../components/Icon.jsx'
import PageHeader from '../components/PageHeader.jsx'
import ProgressCard from '../components/ProgressCard.jsx'
import { localDateString } from '../utils/dates.js'

// e.g. "sobota, 12 grudnia"
function formatToday() {
  return new Date().toLocaleDateString('pl-PL', { weekday: 'long', day: 'numeric', month: 'long' })
}

// Small form under a numeric habit: enter today's value, save it or clear it.
function ValueEditor({ habit, isBusy, onSave, onClear }) {
  const [value, setValue] = useState(habit.todayLog?.value != null ? String(habit.todayLog.value) : '')

  function handleSubmit(event) {
    event.preventDefault()
    onSave(Number(value))
  }

  return (
    <form className="value-editor" onSubmit={handleSubmit}>
      <input
        type="number"
        className="input"
        inputMode="decimal"
        min="0"
        step="any"
        value={value}
        onChange={(e) => setValue(e.target.value)}
        aria-label={`${habit.name} (${habit.unit})`}
        placeholder={habit.unit}
        autoFocus
        required
      />
      <button type="submit" className="button" disabled={isBusy}>Zapisz</button>
      {habit.todayLog && (
        <button type="button" className="button button--ghost" onClick={onClear} disabled={isBusy}>
          Wyczyść
        </button>
      )}
    </form>
  )
}

export default function DashboardPage() {
  // The date is taken once, when the page opens (after midnight a refresh shows the new day).
  const [today] = useState(localDateString)
  const [habits, setHabits] = useState(null) // null = still loading
  const [loadError, setLoadError] = useState('')
  const [actionError, setActionError] = useState('')
  const [busyId, setBusyId] = useState(null) // habit being saved, to block double clicks
  const [editingId, setEditingId] = useState(null) // numeric habit with the value form open

  // Loads the habits with today's status, streaks and week progress (calculated by the server).
  // useCallback keeps the same function between renders (it changes only if `today` changes),
  // so the effect below runs once, when the page opens.
  const loadHabits = useCallback(
    () => apiFetch(`/habits/today?date=${today}`).then((data) => setHabits(data.habits)),
    [today],
  )

  useEffect(() => {
    loadHabits().catch((err) => setLoadError(err.message))
  }, [loadHabits])

  // Sends a change to the server and reloads the list, so streaks and progress update at once.
  async function saveChange(habit, request) {
    setActionError('')
    setBusyId(habit.id)
    try {
      await request()
      await loadHabits()
      setEditingId(null)
    } catch (err) {
      setActionError(err.message)
    } finally {
      setBusyId(null)
    }
  }

  const logPath = (habit) => `/habits/${habit.id}/logs/${today}`

  function handleToggle(habit) {
    if (busyId) return
    if (habit.targetValue != null) {
      // Numeric habit: open or close the value form.
      setEditingId(editingId === habit.id ? null : habit.id)
      return
    }
    // Yes/no habit: a log means "done", so marking creates it and unmarking deletes it.
    const method = habit.todayLog ? 'DELETE' : 'PUT'
    saveChange(habit, () => apiFetch(logPath(habit), { method }))
  }

  const header = (
    <PageHeader
      subtitle={formatToday()}
      title="Dzisiaj"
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
  if (!habits) return header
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
      {actionError && <p className="form__error section" role="alert">{actionError}</p>}
      <div className="section">
        <h2 className="section__title">Nawyki</h2>
        <ul className="list">
          {habits.map((habit) => (
            <li key={habit.id}>
              <HabitTile habit={habit} onToggle={() => handleToggle(habit)} isExpanded={editingId === habit.id}>
                {editingId === habit.id && (
                  <ValueEditor
                    habit={habit}
                    isBusy={busyId === habit.id}
                    onSave={(value) =>
                      saveChange(habit, () => apiFetch(logPath(habit), { method: 'PUT', body: { value } }))
                    }
                    onClear={() => saveChange(habit, () => apiFetch(logPath(habit), { method: 'DELETE' }))}
                  />
                )}
              </HabitTile>
            </li>
          ))}
        </ul>
        <p className="page-link">
          <Link to="/habits">Zarządzaj nawykami</Link>
        </p>
      </div>
    </section>
  )
}
