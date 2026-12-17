import { useLayoutEffect, useRef } from 'react'
import { formatDate } from '../utils/dates.js'
import { dayState } from '../utils/habits.js'
import HabitBadge from './HabitBadge.jsx'
import Icon from './Icon.jsx'

// Options of one habit for one day, opened with the "⋯" button (step 10a):
// "Niewykonane" (yes/no habits), "Pomiń dzień" (weekly habits, limited per week) and "Wyczyść".
// Shown as a sheet sliding up from the bottom on phones and as a small window on wider screens.
// It is a native <dialog> opened with showModal(): the browser keeps the keyboard focus inside it,
// closes it with Esc and gives the focus back to the "⋯" button afterwards.
//   onStatus(status) - 'missed' or 'skipped' was chosen; onClear - "Wyczyść"; onClose - closed
export default function LogOptionsSheet({ habit, date, isBusy, onStatus, onClear, onClose }) {
  const dialogRef = useRef(null)
  const state = dayState(habit)
  const skips = habit.skips
  // The current day's skip is already counted in `used`, so a skipped day can always stay skipped.
  const skipsLeft = skips ? skips.allowed - skips.used : 0

  // Open the window when the component appears, close it when it disappears (e.g. after saving).
  // useLayoutEffect: the cleanup runs before the element is removed, so the focus goes back properly.
  useLayoutEffect(() => {
    const dialog = dialogRef.current
    dialog.showModal()
    return () => dialog.open && dialog.close()
  }, [])

  // A click on the dimmed background (outside the sheet's content) closes the sheet.
  function handleClick(event) {
    if (event.target === dialogRef.current) onClose()
  }

  // The browser's "close" event (Esc). It arrives a moment after the dialog closed, so it is ignored
  // when the dialog is open again (in development React runs the effect above twice: open, close, open).
  function handleClose() {
    if (!dialogRef.current.open) onClose()
  }

  const skipHint =
    state === 'skipped'
      ? `Pominięty (${skips?.used} z ${skips?.allowed} w tym tygodniu)`
      : skipsLeft > 0
        ? `Dzień wolny, seria się nie przerywa. Zostało ${skipsLeft} z ${skips?.allowed} w tym tygodniu`
        : 'W tym tygodniu nie zostało już pominięć'

  return (
    <dialog ref={dialogRef} className="sheet" aria-labelledby="sheet-title" onClose={handleClose} onClick={handleClick}>
      <div className="sheet__content">
        <span className="sheet__handle" aria-hidden="true" />
        <div className="sheet__header">
          <HabitBadge habit={habit} variant="tile" />
          <div>
            <h2 id="sheet-title" className="sheet__title">{habit.name}</h2>
            <p className="sheet__date">{formatDate(date, { weekday: 'long', day: 'numeric', month: 'long' })}</p>
          </div>
        </div>

        <div className="sheet__options">
          {habit.targetValue == null && (
            <SheetOption
              icon="close"
              tone="danger"
              label="Niewykonane"
              hint="Dzień liczy się jako nieudany"
              isActive={state === 'missed'}
              disabled={isBusy}
              onClick={() => onStatus('missed')}
            />
          )}
          {skips && (
            <SheetOption
              icon="skip"
              label="Pomiń dzień"
              hint={skipHint}
              isActive={state === 'skipped'}
              disabled={isBusy || (skipsLeft <= 0 && state !== 'skipped')}
              onClick={() => onStatus('skipped')}
            />
          )}
          {habit.log && (
            <SheetOption icon="trash" label="Wyczyść" hint="Usuń wpis z tego dnia" disabled={isBusy} onClick={onClear} />
          )}
        </div>

        <button type="button" className="button button--outline button--block" onClick={onClose}>
          Anuluj
        </button>
      </div>
    </dialog>
  )
}

// One option row: round icon, name, explanation; a check mark when it is the current state.
function SheetOption({ icon, tone, label, hint, isActive = false, disabled, onClick }) {
  return (
    <button type="button" className="sheet__option" aria-pressed={isActive} disabled={disabled} onClick={onClick}>
      <span className={`sheet__icon${tone ? ` sheet__icon--${tone}` : ''}`} aria-hidden="true">
        <Icon name={icon} size={18} strokeWidth={2.6} />
      </span>
      <span className="sheet__text">
        <span className="sheet__label">{label}</span>
        <span className="sheet__hint">{hint}</span>
      </span>
      {isActive && (
        <span className="sheet__check">
          <Icon name="check" size={20} strokeWidth={3} />
        </span>
      )}
    </button>
  )
}
