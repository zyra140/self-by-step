// Small text helpers for describing a habit in the UI (Polish).

// 7 -> "Codziennie", 1 -> "1 raz w tygodniu", 4 -> "4 razy w tygodniu"
export function frequencyLabel(daysPerWeek) {
  if (daysPerWeek === 7) return 'Codziennie'
  return `${daysPerWeek} ${daysPerWeek === 1 ? 'raz' : 'razy'} w tygodniu`
}

// "Cel: 2000 ml" for a "do" habit, "Limit: 2 kawy" for an "avoid" habit, null for yes/no habits.
export function targetLabel(habit) {
  if (habit.targetValue == null) return null
  const prefix = habit.kind === 'avoid' ? 'Limit' : 'Cel'
  return `${prefix}: ${habit.targetValue} ${habit.unit}`
}

// Polish plural forms: 1 tydzień, 2-4 tygodnie (also 22-24...), 5+ tygodni (also 12-14).
export function pluralize(count, one, few, many) {
  if (count === 1) return one
  const lastDigit = count % 10
  const lastTwoDigits = count % 100
  if (lastDigit >= 2 && lastDigit <= 4 && (lastTwoDigits < 12 || lastTwoDigits > 14)) return few
  return many
}

// Streak from the API ({ count, unit: 'day' | 'week' }) -> "5 dni", "1 dzień", "3 tygodnie".
export function streakLabel(streak) {
  if (streak.unit === 'week') return `${streak.count} ${pluralize(streak.count, 'tydzień', 'tygodnie', 'tygodni')}`
  return `${streak.count} ${streak.count === 1 ? 'dzień' : 'dni'}`
}
