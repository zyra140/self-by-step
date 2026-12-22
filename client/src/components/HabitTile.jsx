import { dayState, formatNumber, streakLabel } from '../utils/habits.js'
import HabitBadge from './HabitBadge.jsx'
import Icon from './Icon.jsx'
import StreakFlame from './StreakFlame.jsx'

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
// A shorter streak is not shown yet, so the rows stay calm.
const MIN_STREAK = { day: 3, week: 2 }
const STATE_ICONS = { done: 'check', missed: 'close', skipped: 'skip' }

// One habit as a row of a white sheet: icon, name, details, then the "⋯" button and the round
// state button on the right (where the thumb reaches on a phone).
// habit: { name, kind, unit, targetValue, success, log, streak, weekProgress }
//   success      - whether the day is a success (calculated by the server, lib/streaks.js)
//   log          - the day's log or null; for numeric habits log.value is the entered value;
//                  log.completed = false means "not done", log.skipped = true a skipped day
//   streak       - { count, unit: 'day' | 'week' } (optional, only on the "Today" screen),
//                  shown from 3 days / 2 weeks (MIN_STREAK)
//   weekProgress - { done, required, isFirstWeek } for weekly habits, null for daily ones (optional);
//                  when done >= required the tile shows "Tydzień zaliczony"
// onToggle: called when the round button is pressed (no onToggle = read-only tile).
// onMore:   called when the "⋯" button is pressed (no onMore = no button); it opens the
//   "skip the day" options sheet (LogOptionsSheet). isExpanded = the value form is open,
//   isMenuOpen = the options sheet is open.
// showLogStatus: for numeric habits show "Brak wpisu" (today, no value yet) or "Nieudany" (value entered,
//   but the target was missed / the limit exceeded); used in History. Yes/no habits need no label:
//   the round button already shows done / not done / skipped.
// A mark added automatically after an unmarked day (log.auto) is explained: "Nie zaznaczono" or
// "Nie zaznaczono, dzień wolny" (plain text, the round button shows the result), and while the day can still
// be changed the circle gets a small clock ("marked by itself after the day ended").
// children: shown under the row, e.g. the form for entering a value.
export default function HabitTile({ habit, onToggle, onMore, isExpanded = false, isMenuOpen = false, showLogStatus = false, locked = false, children }) {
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
  // so instead of "4/4 w tygodniu" the tile says the weekly goal is reached.
  const isWeekDone = week != null && week.done >= week.required

  // A mark added automatically on a day that can still be changed: a clock on the circle says "marked automatically".
  const isAutoMark = Boolean(habit.log?.auto) && !locked
  const buttonLabel =
    (isNumeric ? `${habit.name}: wpisz wartość` : `${habit.name}: ${STATE_LABELS[state]}`) +
    (isAutoMark ? ' (nie zaznaczono, możesz uzupełnić)' : '')
  // Hint shown on hover over the circle of an automatic mark: why the app filled the day in by itself.
  const autoMarkHint = !isAutoMark
    ? undefined
    : `Tego dnia nic nie zaznaczono, więc aplikacja ${
        isSkipped
          ? 'policzyła go jako dzień wolny (w tygodniu zostały jeszcze wolne dni)'
          : 'policzyła go jako niewykonany'
      }. ${isNumeric ? 'Kliknij, żeby wpisać wartość' : 'Kliknij, żeby to zmienić'}.`

  // Icon in the state button: the state's icon, "+" for a numeric habit without success
  // (tapping it opens the value form), nothing for an unmarked yes/no habit (empty circle).
  const buttonIcon = STATE_ICONS[state] ?? (isNumeric ? 'plus' : null)

  return (
    <div className={`habit-tile habit-tile--${state}`}>
      <div className="habit-tile__row">
        <HabitBadge habit={habit} variant="tile" />

        <div className="habit-tile__body">
          <span className="habit-tile__name">{habit.name}</span>
          <span className="habit-tile__meta">
            {/* The skip text replaces the week progress, so the row keeps its height when the state changes. */}
            {isSkipped && (
              <span>{habit.log.auto ? 'Nie zaznaczono, dzień wolny' : 'Pominięto'}</span>
            )}
            {/* plain text, the same as on a rest day: the red circle already says the day failed */}
            {state === 'missed' && habit.log.auto && <span>Nie zaznaczono</span>}
            {showLogStatus && isNumeric && !habit.log && <span className="badge badge--empty">Brak wpisu</span>}
            {showLogStatus && isNumeric && habit.log && !habit.log.auto && !isSkipped && !habit.success && (
              <span className="badge badge--failed">Nieudany</span>
            )}
            {isNumeric && !isSkipped && (
              <span className={isOverLimit ? 'habit-tile__over' : undefined}>{valueText(habit, value)}</span>
            )}
            {isWeekDone && !isSkipped && <span className="badge badge--success">Tydzień zaliczony</span>}
            {week && !isWeekDone && !isSkipped && (
              <span>
                {week.done}/{week.required} w {week.isFirstWeek ? '1. ' : ''}tygodniu
              </span>
            )}
            {habit.streak && habit.streak.count >= MIN_STREAK[habit.streak.unit] && (
              <span className="habit-tile__streak">
                <StreakFlame />
                {streakLabel(habit.streak, true)}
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
            aria-haspopup="dialog"
            aria-expanded={isMenuOpen}
            aria-label={`${habit.name}: więcej opcji`}
          >
            <Icon name="more" />
          </button>
        )}

        <button
          type="button"
          className="habit-tile__check"
          onClick={onToggle}
          disabled={!onToggle}
          aria-label={buttonLabel}
          title={autoMarkHint}
          {...(isNumeric ? { 'aria-expanded': isExpanded } : { 'aria-pressed': habit.success })}
        >
          {buttonIcon && <Icon name={buttonIcon} size={20} strokeWidth={3} />}
          {/* a small icon on the circle: a lock on a day outside the 7-day edit window (the same as in the
              calendar), a clock on an automatic mark that can still be changed */}
          {(locked || isAutoMark) && (
            <span className="habit-tile__corner" aria-hidden="true">
              <Icon name={locked ? 'lock' : 'clock'} size={10} strokeWidth={2.5} />
            </span>
          )}
        </button>
      </div>
      {children}
    </div>
  )
}
