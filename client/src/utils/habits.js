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
