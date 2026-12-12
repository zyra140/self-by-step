import Icon from './Icon.jsx'

// Polish: 1 dzień, 2 dni, 5 dni...
function daysLabel(count) {
  return count === 1 ? 'dzień' : 'dni'
}

// One habit as a list row: round check button, name, details.
// habit: { name, kind: 'do' | 'avoid', done, streak, unit, targetValue, value }
// A numeric habit (with targetValue) counts as done when value reaches the target.
export default function HabitTile({ habit, onToggle }) {
  const isNumeric = habit.targetValue != null
  const value = habit.value ?? 0
  const isDone = isNumeric ? value >= habit.targetValue : habit.done
  const progress = isNumeric ? Math.min(100, (value / habit.targetValue) * 100) : 0

  return (
    <div className={`habit-tile${isDone ? ' habit-tile--done' : ''}`}>
      <button
        type="button"
        className="habit-tile__check"
        onClick={onToggle}
        disabled={!onToggle}
        aria-pressed={isDone}
        aria-label={`${habit.name}: ${isDone ? 'wykonane' : 'niewykonane'}`}
      >
        {isDone && <Icon name="check" size={16} strokeWidth={3} />}
      </button>

      <div className="habit-tile__body">
        <span className="habit-tile__name">{habit.name}</span>
        <span className="habit-tile__meta">
          {habit.kind === 'avoid' && <span className="badge badge--avoid">Unikaj</span>}
          {isNumeric && <span>{value} / {habit.targetValue} {habit.unit}</span>}
          {habit.streak > 0 && (
            <span className="habit-tile__streak">
              <Icon name="flame" size={14} />
              {habit.streak} {daysLabel(habit.streak)}
            </span>
          )}
        </span>
        {isNumeric && (
          <span className="progress">
            <span className="progress__bar" style={{ width: `${progress}%` }} />
          </span>
        )}
      </div>
    </div>
  )
}
