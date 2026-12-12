import { useState } from 'react'
import { apiFetch } from '../api/client.js'
import HabitTile from './HabitTile.jsx'

// Small form under a numeric habit: enter the day's value, save it or clear it.
function ValueEditor({ habit, isBusy, onSave, onClear }) {
  const [value, setValue] = useState(habit.log?.value != null ? String(habit.log.value) : '')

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
      {habit.log && (
        <button type="button" className="button button--ghost" onClick={onClear} disabled={isBusy}>
          Wyczyść
        </button>
      )}
    </form>
  )
}

// List of habits for one day, used by the "Today" and "History" screens.
// habits:        habits from the API, each with `log` (the day's log or null) and `success`
// date:          the day ('YYYY-MM-DD') that the logs are saved for
// editable:      false = read-only list (days outside the 7-day edit window)
// showLogStatus: show "Brak wpisu" / "Nieudany" on the tiles (History)
// onChange:      called after a log was saved or deleted; should reload the data (returns a promise)
export default function DayHabitList({ habits, date, editable = true, showLogStatus = false, onChange }) {
  const [error, setError] = useState('')
  const [busyId, setBusyId] = useState(null) // habit being saved, to block double clicks
  const [editingId, setEditingId] = useState(null) // numeric habit with the value form open

  // Sends a change to the server and reloads the data, so streaks and progress update at once.
  async function saveChange(habit, request) {
    setError('')
    setBusyId(habit.id)
    try {
      await request()
      await onChange()
      setEditingId(null)
    } catch (err) {
      setError(err.message)
    } finally {
      setBusyId(null)
    }
  }

  const logPath = (habit) => `/habits/${habit.id}/logs/${date}`

  function handleToggle(habit) {
    if (busyId) return
    if (habit.targetValue != null) {
      // Numeric habit: open or close the value form.
      setEditingId(editingId === habit.id ? null : habit.id)
      return
    }
    // Yes/no habit: a log means "done", so marking creates it and unmarking deletes it.
    const method = habit.log ? 'DELETE' : 'PUT'
    saveChange(habit, () => apiFetch(logPath(habit), { method }))
  }

  return (
    <>
      {error && <p className="form__error section" role="alert">{error}</p>}
      <ul className="list">
        {habits.map((habit) => (
          <li key={habit.id}>
            <HabitTile
              habit={habit}
              onToggle={editable ? () => handleToggle(habit) : undefined}
              isExpanded={editingId === habit.id}
              showLogStatus={showLogStatus}
            >
              {editable && editingId === habit.id && (
                <ValueEditor
                  habit={habit}
                  isBusy={busyId === habit.id}
                  onSave={(value) => saveChange(habit, () => apiFetch(logPath(habit), { method: 'PUT', body: { value } }))}
                  onClear={() => saveChange(habit, () => apiFetch(logPath(habit), { method: 'DELETE' }))}
                />
              )}
            </HabitTile>
          </li>
        ))}
      </ul>
    </>
  )
}
