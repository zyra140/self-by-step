import { streakLabel } from '../utils/habits.js'
import Icon from './Icon.jsx'

// Text with the day's value: "1500 / 2000 ml" for a target, "1 / limit 2 kawy" for a limit.
function valueText(habit, value) {
  if (habit.kind === 'avoid') {
    return value == null ? `limit ${habit.targetValue} ${habit.unit}` : `${value} / limit ${habit.targetValue} ${habit.unit}`
  }
  return `${value ?? 0} / ${habit.targetValue} ${habit.unit}`
}

// One habit as a list row: round check button, name, details.
// habit: { name, kind, unit, targetValue, success, log, streak, weekProgress }
//   success      - whether the day is a success (calculated by the server, lib/streaks.js)
//   log          - the day's log or null; for numeric habits log.value is the entered value
//   streak       - { count, unit: 'day' | 'week' } (optional, only on the "Today" screen)
//   weekProgress - { done, required, isFirstWeek } for weekly habits, null for daily ones (optional);
//                  when done >= required the tile shows "Cel tygodnia osiągnięty"
// onToggle: called when the round button is pressed (no onToggle = read-only tile).
// showLogStatus: for numeric habits show "Brak wpisu" (no value entered) or "Nieudany" (value entered,
//   but the target was missed / the limit exceeded); used in History. Yes/no habits need no label:
//   for them a log means "done", so an empty circle already means "not done".
// children: shown under the row, e.g. the form for entering a value.
export default function HabitTile({ habit, onToggle, isExpanded = false, showLogStatus = false, children }) {
  const isNumeric = habit.targetValue != null
  const value = habit.log?.value ?? null
  const isOverLimit = isNumeric && habit.kind === 'avoid' && value != null && value > habit.targetValue
  // The progress bar shows how close a "do" habit is to its target.
  const progress = isNumeric && habit.kind === 'do' ? Math.min(100, ((value ?? 0) / habit.targetValue) * 100) : null
  const week = habit.weekProgress
  // Weekly habit whose week is already complete (e.g. gym 4/4): today can be a rest day,
  // so instead of "4/4 w tym tygodniu" the tile says the weekly goal is reached.
  const isWeekDone = week != null && week.done >= week.required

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
            {showLogStatus && isNumeric && !habit.log && <span className="badge badge--empty">Brak wpisu</span>}
            {showLogStatus && isNumeric && habit.log && !habit.success && (
              <span className="badge badge--failed">Nieudany</span>
            )}
            {isNumeric && (
              <span className={isOverLimit ? 'habit-tile__over' : undefined}>{valueText(habit, value)}</span>
            )}
            {isWeekDone && <span className="badge badge--do">Cel tygodnia osiągnięty</span>}
            {week && !isWeekDone && (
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
