import { useCallback, useEffect, useRef, useState } from 'react'
import { apiFetch } from '../api/client.js'
import { dayState, formatNumber } from '../utils/habits.js'
import HabitTile from './HabitTile.jsx'
import LogOptionsSheet from './LogOptionsSheet.jsx'
import UndoToast from './UndoToast.jsx'

// Words for the "Cofnij" bar after a status change, e.g. "Siłownia: wykonane".
const STATUS_TEXTS = { done: 'wykonane', missed: 'niewykonane', skipped: 'pominięte' }

// The request that brings back a habit's previous log (the "Cofnij" button). It uses the same
// API as a normal change, so undo is no special case for the server: no log (or an automatic mark) -> delete,
// skipped -> skip again, numeric habit -> the old value, yes/no habit -> done or not done.
function restoreLog(habit, path, log) {
  if (!log || log.auto) return apiFetch(path, { method: 'DELETE' })
  if (log.skipped) return apiFetch(path, { method: 'PUT', body: { status: 'skipped' } })
  if (habit.targetValue != null) return apiFetch(path, { method: 'PUT', body: { value: log.value } })
  return apiFetch(path, { method: 'PUT', body: { status: log.completed ? 'done' : 'missed' } })
}

// Small form under a numeric habit: enter the day's value, save it or clear it.
// onClose: a click outside the form (closes it without saving)
function ValueEditor({ habit, isBusy, onSave, onClear, onClose }) {
  const [value, setValue] = useState(habit.log?.value != null ? String(habit.log.value) : '')
  const formRef = useRef(null)

  useEffect(() => {
    function handleClick(event) {
      if (!formRef.current.contains(event.target)) onClose(habit.id)
    }
    // setTimeout: start listening after the click that opened the form, otherwise it would close it at once.
    const timer = setTimeout(() => document.addEventListener('click', handleClick))
    return () => {
      clearTimeout(timer)
      document.removeEventListener('click', handleClick)
    }
  }, [habit.id, onClose])

  function handleSubmit(event) {
    event.preventDefault()
    onSave(Number(value))
  }

  return (
    <form ref={formRef} className="value-editor" onSubmit={handleSubmit}>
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
      {habit.log && !habit.log.auto && (
        <button type="button" className="button button--ghost" onClick={onClear} disabled={isBusy}>
          Wyczyść
        </button>
      )}
    </form>
  )
}

// Next state of a yes/no habit after a tap on its round button. Repeated taps go round:
// none -> done -> skipped -> missed -> none. "Skipped" is left out for daily habits and when the
// week has no skips left. Returns the status for the API, or null = delete the log.
// A past day is never unmarked, so there it goes from missed straight to done. The first tap on a day
// marked automatically (log.auto) also means done: the user is filling it in.
function nextStatus(habit) {
  const state = dayState(habit)
  // When the day is not skipped yet, `used` does not include it, so used < allowed means one is left.
  const canSkipToday = habit.skips != null && habit.skips.used < habit.skips.allowed
  if (state === 'none' || habit.log.auto) return 'done'
  if (state === 'done') return canSkipToday ? 'skipped' : 'missed'
  if (state === 'skipped') return 'missed'
  return habit.isPast ? 'done' : null // missed -> back to no log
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
  // 'value' = the form for entering a numeric value, 'options' = the "⋯" sheet (LogOptionsSheet).
  const [expanded, setExpanded] = useState(null)
  // The last change that can still be undone: { key, text, habit, path, previousLog }, or null.
  // Only the last change can be undone; the next one replaces it.
  const [undo, setUndo] = useState(null)
  // useCallback keeps the same function between renders, so the bar's timer is not restarted.
  const closeUndo = useCallback(() => setUndo(null), [])
  // Closes only the value form: the same click may have just opened something else (another form or the "⋯" sheet).
  const closeValueEditor = useCallback(
    (habitId) => setExpanded((current) => (current?.id === habitId && current.panel === 'value' ? null : current)),
    [],
  )

  const logPath = (habit) => `/habits/${habit.id}/logs/${date}`

  // Sends a change to the server and reloads the data, so streaks and progress update at once.
  // undoText: the text of the "Cofnij" bar shown after the change (null = no bar, used by undo itself).
  // habit.log is the log from before the change, so it is what "Cofnij" brings back.
  async function saveChange(habit, request, undoText = null) {
    setError('')
    setBusyId(habit.id)
    try {
      await request()
      await onChange()
      setExpanded(null)
      if (undoText) {
        setUndo({ key: Date.now(), text: undoText, habit, path: logPath(habit), previousLog: habit.log })
      }
    } catch (err) {
      setError(err.message)
    } finally {
      setBusyId(null)
    }
  }

  // The three kinds of change, each with its "Cofnij" text.
  const setStatus = (habit, status) =>
    saveChange(habit, () => apiFetch(logPath(habit), { method: 'PUT', body: { status } }), `${habit.name}: ${STATUS_TEXTS[status]}`)
  const setValue = (habit, value) =>
    saveChange(
      habit,
      () => apiFetch(logPath(habit), { method: 'PUT', body: { value } }),
      `${habit.name}: zapisano ${formatNumber(value)} ${habit.unit}`,
    )
  const clearLog = (habit) =>
    saveChange(habit, () => apiFetch(logPath(habit), { method: 'DELETE' }), `${habit.name}: wyczyszczono`)

  function handleUndo() {
    const { habit, path, previousLog } = undo
    setUndo(null)
    saveChange(habit, () => restoreLog(habit, path, previousLog))
  }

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
    if (status) setStatus(habit, status)
    else clearLog(habit)
  }

  // The "⋯" button is only for numeric weekly habits: their round button opens the value form, so this is
  // the only way to skip a day. Yes/no habits do everything with taps, daily habits cannot be skipped.
  const hasOptions = (habit) => habit.targetValue != null && habit.skips != null
  const optionsHabit = habits.find((habit) => isOpen(habit, 'options'))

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
              isExpanded={isOpen(habit, 'value')}
              isMenuOpen={isOpen(habit, 'options')}
              showLogStatus={showLogStatus}
              locked={!editable}
            >
              {editable && isOpen(habit, 'value') && (
                <ValueEditor
                  habit={habit}
                  isBusy={busyId === habit.id}
                  onSave={(value) => setValue(habit, value)}
                  onClear={() => clearLog(habit)}
                  onClose={closeValueEditor}
                />
              )}
            </HabitTile>
          </li>
        ))}
      </ul>
      {/* "⋯" options of the habit whose sheet is open (rendered once, outside the list) */}
      {editable && optionsHabit && (
        <LogOptionsSheet
          habit={optionsHabit}
          date={date}
          isBusy={busyId === optionsHabit.id}
          onSkip={() => setStatus(optionsHabit, 'skipped')}
          onClear={() => clearLog(optionsHabit)}
          onClose={() => setExpanded(null)}
        />
      )}
      {/* The live region is always on the page, so screen readers read each new message in it. */}
      <div className="toast-region" role="status">
        {undo && <UndoToast key={undo.key} text={undo.text} onUndo={handleUndo} onClose={closeUndo} />}
      </div>
    </>
  )
}
