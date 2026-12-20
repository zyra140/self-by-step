// Small text helpers for describing a habit in the UI (Polish).

// 1850.5 -> "1850,5", 1000000 -> "1 000 000" (Polish number format: decimal comma, spaces)
export function formatNumber(value) {
  return value.toLocaleString('pl-PL')
}

// An average without useless precision: 2194.4 -> "2194", but 7.2 -> "7,2".
export function formatAverage(value) {
  return formatNumber(value >= 100 ? Math.round(value) : value)
}

// 7 -> "Codziennie", 1 -> "1 raz w tygodniu", 4 -> "4 razy w tygodniu"
export function frequencyLabel(daysPerWeek) {
  if (daysPerWeek === 7) return 'Codziennie'
  return `${daysPerWeek} ${daysPerWeek === 1 ? 'raz' : 'razy'} w tygodniu`
}

// "Cel: 2000 ml" for a "do" habit, "Limit: 2 kawy" for an "avoid" habit, null for yes/no habits.
export function targetLabel(habit) {
  if (habit.targetValue == null) return null
  const prefix = habit.kind === 'avoid' ? 'Limit' : 'Cel'
  return `${prefix}: ${formatNumber(habit.targetValue)} ${habit.unit}`
}

// Polish plural forms: 1 tydzień, 2-4 tygodnie (also 22-24...), 5+ tygodni (also 12-14).
export function pluralize(count, one, few, many) {
  if (count === 1) return one
  const lastDigit = count % 10
  const lastTwoDigits = count % 100
  if (lastDigit >= 2 && lastDigit <= 4 && (lastTwoDigits < 12 || lastTwoDigits > 14)) return few
  return many
}

// The unit word of a streak from the API ({ count, unit: 'day' | 'week' }): "dni", "dzień", "tygodnie".
export function streakUnitLabel(streak) {
  if (streak.unit === 'week') return pluralize(streak.count, 'tydzień', 'tygodnie', 'tygodni')
  return streak.count === 1 ? 'dzień' : 'dni'
}

// Streak -> "5 dni", "1 dzień", "3 tygodnie"; isShort -> "3 tyg." (the habit row has little space).
export function streakLabel(streak, isShort = false) {
  if (isShort && streak.unit === 'week') return `${streak.count} tyg.`
  return `${streak.count} ${streakUnitLabel(streak)}`
}

// State of the day for one habit (step 10a):
//   'done'    - a success (marked, or the numeric target was met)
//   'missed'  - marked as "not done" (by the user, or automatically when the day was over: log.auto),
//               a daily limit exceeded (e.g. 3 of 2 coffees), or a past day with a number below the target
//   'skipped' - a planned rest day of a weekly habit
//   'none'    - nothing marked yet (for numeric habits: no value, or today's value still below the target)
export function dayState(habit) {
  if (habit.success) return 'done'
  if (habit.log?.skipped) return 'skipped'
  if (habit.targetValue == null && habit.log && !habit.log.completed) return 'missed'
  if (habit.log && habit.isPast) return 'missed'
  // Unlike water below its target, an exceeded limit cannot become a success later in the day.
  if (habit.targetValue != null && habit.kind === 'avoid' && habit.log?.value > habit.targetValue) return 'missed'
  return 'none'
}
