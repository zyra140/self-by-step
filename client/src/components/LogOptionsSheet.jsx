import { formatDate } from '../utils/dates.js'
import { dayState } from '../utils/habits.js'
import HabitBadge from './HabitBadge.jsx'
import Icon from './Icon.jsx'
import Sheet from './Sheet.jsx'

// Options of a numeric weekly habit for one day, opened with the "⋯" button (step 10a):
// "Pomiń dzień" (limited per week) and "Wyczyść".
// The window itself (opening, closing, focus): Sheet.jsx.
//   onSkip - "Pomiń dzień" was chosen; onClear - "Wyczyść"; onClose - closed
export default function LogOptionsSheet({ habit, date, isBusy, onSkip, onClear, onClose }) {
  const isSkipped = dayState(habit) === 'skipped'
  const { used, allowed } = habit.skips
  // The current day's skip is already counted in `used`, so a skipped day can always stay skipped.
  const skipsLeft = allowed - used
  const canClear = habit.log && !habit.log.auto

  const skipHint =
    isSkipped
      ? `Dzień wolny (${used} z ${allowed} w tym tygodniu)`
      : skipsLeft > 0
        ? `Dzień wolny, seria się nie przerywa. Zostało ${skipsLeft} z ${allowed} w tym tygodniu`
        : 'W tym tygodniu nie zostały już dni wolne'

  return (
    <Sheet onClose={onClose}>
      <div className="sheet__header">
        <HabitBadge habit={habit} variant="tile" />
        <div>
          <h2 id="sheet-title" className="sheet__title" tabIndex={-1}>{habit.name}</h2>
          <p className="sheet__date">{formatDate(date, { weekday: 'long', day: 'numeric', month: 'long' })}</p>
        </div>
      </div>

      <div className="sheet__options">
        <SheetOption
          icon="skip"
          label="Pomiń dzień"
          hint={skipHint}
          isActive={isSkipped}
          disabled={isBusy || (skipsLeft <= 0 && !isSkipped)}
          onClick={onSkip}
        />
        {canClear && (
          <SheetOption icon="trash" label="Wyczyść" hint="Usuń wpis z tego dnia" disabled={isBusy} onClick={onClear} />
        )}
      </div>

      <button type="button" className="button button--outline button--block" onClick={onClose}>
        Anuluj
      </button>
    </Sheet>
  )
}

// One option row: round icon, name, explanation; a check mark when it is the current state.
function SheetOption({ icon, label, hint, isActive = false, disabled, onClick }) {
  return (
    <button type="button" className="sheet__option" aria-pressed={isActive} disabled={disabled} onClick={onClick}>
      <span className="sheet__icon" aria-hidden="true">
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
