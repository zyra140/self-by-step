import { habitColorClass } from '../utils/habitLooks.js'
import { dayState, formatNumber, streakLabel } from '../utils/habits.js'
import HabitBadge from './HabitBadge.jsx'
import Icon from './Icon.jsx'

// Text with the day's value: "1500 / 2000 ml" for a target, "1 / limit 2 kawy" for a limit.
// Numbers in the Polish format ("7,5", "1 000 000"), the same as on the Statistics screen.
function valueText(habit, value) {
  const target = formatNumber(habit.targetValue)
  if (habit.kind === 'avoid') {
    return value == null ? `limit ${target} ${habit.unit}` : `${formatNumber(value)} / limit ${target} ${habit.unit}`
  }
  return `${formatNumber(value ?? 0)} / ${target} ${habit.unit}`
}

const STATE_LABELS = { done: 'wykonane', missed: 'niewykonane', skipped: 'pominięte', none: 'nieoznaczone' }
const STATE_ICONS = { done: 'check', missed: 'close', skipped: 'minus' }

// One habit as a list row: round check button, name, details.
// habit: { name, kind, unit, targetValue, success, log, streak, weekProgress, skips }
//   success      - whether the day is a success (calculated by the server, lib/streaks.js)
//   log          - the day's log or null; for numeric habits log.value is the entered value;
//                  log.completed = false means "not done", log.skipped = true a skipped day
//   streak       - { count, unit: 'day' | 'week' } (optional, only on the "Today" screen)
//   weekProgress - { done, required, isFirstWeek } for weekly habits, null for daily ones (optional);
//                  when done >= required the tile shows "Cel tygodnia osiągnięty"
//   skips        - { used, allowed } skipped days in the week, null for daily habits (optional)
// onToggle: called when the round button is pressed (no onToggle = read-only tile).
// onMore:   called when the "⋯" button is pressed (no onMore = no button); it opens the
//   "not done / skip" options, shown as children. isExpanded = the value form or the options are open.
// showLogStatus: for numeric habits show "Brak wpisu" (no value entered) or "Nieudany" (value entered,
//   but the target was missed / the limit exceeded); used in History. Yes/no habits need no label:
//   the round button already shows done / not done / skipped.
// children: shown under the row, e.g. the form for entering a value.
export default function HabitTile({ habit, onToggle, onMore, isExpanded = false, isMenuOpen = false, showLogStatus = false, children }) {
  const isNumeric = habit.targetValue != null
  const state = dayState(habit)
  const isSkipped = state === 'skipped'
  const value = habit.log?.value ?? null
  const isOverLimit = isNumeric && habit.kind === 'avoid' && value != null && value > habit.targetValue
  // The progress bar shows how close a "do" habit is to its target (not on a skipped day).
  const progress =
    isNumeric && habit.kind === 'do' && !isSkipped ? Math.min(100, ((value ?? 0) / habit.targetValue) * 100) : null
  const week = habit.weekProgress
  // Weekly habit whose week is already complete (e.g. gym 4/4): today can be a rest day,
  // so instead of "4/4 w tym tygodniu" the tile says the weekly goal is reached.
  const isWeekDone = week != null && week.done >= week.required

  const buttonLabel = isNumeric ? `${habit.name}: wpisz wartość` : `${habit.name}: ${STATE_LABELS[state]}`

  return (
    <div className={`habit-tile habit-tile--${state}${habitColorClass(habit)}`}>
      <div className="habit-tile__row">
        <button
          type="button"
          className="habit-tile__check"
          onClick={onToggle}
          disabled={!onToggle}
          aria-label={buttonLabel}
          {...(isNumeric ? { 'aria-expanded': isExpanded && !isMenuOpen } : { 'aria-pressed': habit.success })}
        >
          {STATE_ICONS[state] && <Icon name={STATE_ICONS[state]} size={16} strokeWidth={3} />}
        </button>

        <div className="habit-tile__body">
          <span className="habit-tile__name">
            <HabitBadge habit={habit} />
            {habit.name}
          </span>
          <span className="habit-tile__meta">
            {habit.kind === 'avoid' && <span className="badge badge--avoid">Unikaj</span>}
            {isSkipped && <span className="badge badge--empty">Pominięty</span>}
            {showLogStatus && isNumeric && !habit.log && <span className="badge badge--empty">Brak wpisu</span>}
            {showLogStatus && isNumeric && habit.log && !isSkipped && !habit.success && (
              <span className="badge badge--failed">Nieudany</span>
            )}
            {isNumeric && !isSkipped && (
              <span className={isOverLimit ? 'habit-tile__over' : undefined}>{valueText(habit, value)}</span>
            )}
            {isWeekDone && <span className="badge badge--do">Cel tygodnia osiągnięty</span>}
            {week && !isWeekDone && (
              <span>
                {week.done}/{week.required} w tym tygodniu{week.isFirstWeek && ' (pierwszy tydzień)'}
              </span>
            )}
            {habit.skips?.used > 0 && (
              <span>
                pominięto {habit.skips.used} z {habit.skips.allowed}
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

        {onMore && (
          <button
            type="button"
            className="habit-tile__more"
            onClick={onMore}
            aria-expanded={isMenuOpen}
            aria-label={`${habit.name}: więcej opcji`}
          >
            <Icon name="more" strokeWidth={3} />
          </button>
        )}
      </div>
      {children}
    </div>
  )
}
