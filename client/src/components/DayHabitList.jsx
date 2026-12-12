import { useState } from 'react'
import { apiFetch } from '../api/client.js'
import { dayState } from '../utils/habits.js'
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

// Options under a habit, opened with the "⋯" button (step 10a):
// "Niewykonane" (yes/no habits), "Pomiń" (weekly habits, limited per week) and "Wyczyść".
// The option matching the current state is highlighted (aria-pressed).
function LogOptions({ habit, isBusy, onStatus, onClear }) {
  const state = dayState(habit)
  const skips = habit.skips
  // The current day's skip is already counted in `used`, so a skipped day can always stay skipped.
  const skipsLeft = skips ? skips.allowed - skips.used : 0
  const optionClass = (isActive) => `button ${isActive ? 'button--secondary' : 'button--ghost'} log-options__button`

  return (
    <div className="log-options">
      {habit.targetValue == null && (
        <button
          type="button"
          className={optionClass(state === 'missed')}
          aria-pressed={state === 'missed'}
          onClick={() => onStatus('missed')}
          disabled={isBusy}
        >
          Niewykonane
        </button>
      )}
      {skips && (
        <button
          type="button"
          className={optionClass(state === 'skipped')}
          aria-pressed={state === 'skipped'}
          onClick={() => onStatus('skipped')}
          disabled={isBusy || (skipsLeft <= 0 && state !== 'skipped')}
        >
          Pomiń
          <span className="log-options__hint">
            {state === 'skipped' ? `${skips.used} z ${skips.allowed} w tym tygodniu` : `zostało ${skipsLeft} z ${skips.allowed}`}
          </span>
        </button>
      )}
      {habit.log && (
        <button type="button" className={optionClass(false)} onClick={onClear} disabled={isBusy}>
          Wyczyść
        </button>
      )}
    </div>
  )
}

// Next state of a yes/no habit after a tap on its round button. Repeated taps go round:
// none -> done -> skipped -> missed -> none. "Skipped" is left out for daily habits and when the
// week has no skips left. Returns the status for the API, or null = delete the log.
function nextStatus(habit) {
  const state = dayState(habit)
  // When the day is not skipped yet, `used` does not include it, so used < allowed means one is left.
  const canSkipToday = habit.skips != null && habit.skips.used < habit.skips.allowed
  if (state === 'none') return 'done'
  if (state === 'done') return canSkipToday ? 'skipped' : 'missed'
  if (state === 'skipped') return 'missed'
  return null // missed -> back to no log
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
  // The habit with something open under it: { id, panel: 'value' | 'options' }, or null.
  // 'value' = the form for entering a numeric value, 'options' = "not done / skip" (the "⋯" button).
  const [expanded, setExpanded] = useState(null)

  // Sends a change to the server and reloads the data, so streaks and progress update at once.
  async function saveChange(habit, request) {
    setError('')
    setBusyId(habit.id)
    try {
      await request()
      await onChange()
      setExpanded(null)
    } catch (err) {
      setError(err.message)
    } finally {
      setBusyId(null)
    }
  }

  const logPath = (habit) => `/habits/${habit.id}/logs/${date}`

  const isOpen = (habit, panel) => expanded?.id === habit.id && expanded.panel === panel
  const togglePanel = (habit, panel) => setExpanded(isOpen(habit, panel) ? null : { id: habit.id, panel })

  function handleToggle(habit) {
    if (busyId) return
    if (habit.targetValue != null) {
      // Numeric habit: open or close the value form.
      togglePanel(habit, 'value')
      return
    }
    // Yes/no habit: every tap moves to the next state (see nextStatus above).
    const status = nextStatus(habit)
    if (status) saveChange(habit, () => apiFetch(logPath(habit), { method: 'PUT', body: { status } }))
    else saveChange(habit, () => apiFetch(logPath(habit), { method: 'DELETE' }))
  }

  // The "⋯" button: yes/no habits can be "not done", weekly habits can be skipped.
  // A daily numeric habit has nothing to offer here (its value decides), so it gets no button.
  const hasOptions = (habit) => habit.targetValue == null || habit.skips != null

  return (
    <>
      {error && <p className="form__error section" role="alert">{error}</p>}
      <ul className="list">
        {habits.map((habit) => (
          <li key={habit.id}>
            <HabitTile
              habit={habit}
              onToggle={editable ? () => handleToggle(habit) : undefined}
              onMore={editable && hasOptions(habit) ? () => togglePanel(habit, 'options') : undefined}
              isExpanded={expanded?.id === habit.id}
              isMenuOpen={isOpen(habit, 'options')}
              showLogStatus={showLogStatus}
            >
              {editable && isOpen(habit, 'options') && (
                <LogOptions
                  habit={habit}
                  isBusy={busyId === habit.id}
                  onStatus={(status) => saveChange(habit, () => apiFetch(logPath(habit), { method: 'PUT', body: { status } }))}
                  onClear={() => saveChange(habit, () => apiFetch(logPath(habit), { method: 'DELETE' }))}
                />
              )}
              {editable && isOpen(habit, 'value') && (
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
