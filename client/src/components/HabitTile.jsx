import { streakLabel } from '../utils/habits.js'
import Icon from './Icon.jsx'

// Text with today's value: "1500 / 2000 ml" for a target, "1 / limit 2 kawy" for a limit.
function valueText(habit, value) {
  if (habit.kind === 'avoid') {
    return value == null ? `limit ${habit.targetValue} ${habit.unit}` : `${value} / limit ${habit.targetValue} ${habit.unit}`
  }
  return `${value ?? 0} / ${habit.targetValue} ${habit.unit}`
}

// One habit as a list row: round check button, name, details.
// habit: { name, kind, unit, targetValue, success, todayLog, streak, weekProgress }
//   success      - whether today is a success (calculated by the server, lib/streaks.js)
//   todayLog     - today's log or null; for numeric habits todayLog.value is the entered value
//   streak       - { count, unit: 'day' | 'week' }
//   weekProgress - { done, required, isFirstWeek } for weekly habits, null for daily ones
// onToggle: called when the round button is pressed (no onToggle = read-only tile).
// children: shown under the row, e.g. the form for entering a value.
export default function HabitTile({ habit, onToggle, isExpanded = false, children }) {
  const isNumeric = habit.targetValue != null
  const value = habit.todayLog?.value ?? null
  const isOverLimit = isNumeric && habit.kind === 'avoid' && value != null && value > habit.targetValue
  // The progress bar shows how close a "do" habit is to its target.
  const progress = isNumeric && habit.kind === 'do' ? Math.min(100, ((value ?? 0) / habit.targetValue) * 100) : null
  const week = habit.weekProgress

  const buttonLabel = isNumeric
    ? `${habit.name}: wpisz wartość`
    : `${habit.name}: ${habit.success ? 'wykonane' : 'niewykonane'}`

  return (
    <div className={`habit-tile${habit.success ? ' habit-tile--done' : ''}`}>
      <div className="habit-tile__row">
        <button
          type="button"
          className="habit-tile__check"
          onClick={onToggle}
          disabled={!onToggle}
          aria-label={buttonLabel}
          {...(isNumeric ? { 'aria-expanded': isExpanded } : { 'aria-pressed': habit.success })}
        >
          {habit.success && <Icon name="check" size={16} strokeWidth={3} />}
        </button>

        <div className="habit-tile__body">
          <span className="habit-tile__name">{habit.name}</span>
          <span className="habit-tile__meta">
            {habit.kind === 'avoid' && <span className="badge badge--avoid">Unikaj</span>}
            {isNumeric && (
              <span className={isOverLimit ? 'habit-tile__over' : undefined}>{valueText(habit, value)}</span>
            )}
            {week && (
              <span>
                {week.done}/{week.required} w tym tygodniu{week.isFirstWeek && ' (pierwszy tydzień)'}
              </span>
            )}
            {habit.streak?.count > 0 && (
              <span className="habit-tile__streak">
                <Icon name="flame" size={14} />
                {streakLabel(habit.streak)}
              </span>
            )}
          </span>
          {progress !== null && (
            <span className="progress">
              <span className="progress__bar" style={{ width: `${progress}%` }} />
            </span>
          )}
        </div>
      </div>
      {children}
    </div>
  )
}
