// Ready-made habits for the "Szybki start" section of the add habit form.
// A template only fills in the form: the user can still change everything before saving.
// Fields as in the form state of HabitFormPage (inputs hold strings, e.g. targetValue: '2000');
// icon and color come from the lists in utils/habitLooks.js.
export const HABIT_TEMPLATES = [
  { label: 'Woda', form: { name: 'Woda', kind: 'do', daysPerWeek: 7, hasTarget: true, unit: 'ml', targetValue: '2000', icon: '💧', color: 'blue' } },
  { label: 'Sen', form: { name: 'Sen', kind: 'do', daysPerWeek: 7, hasTarget: true, unit: 'h', targetValue: '7', icon: '😴', color: 'purple' } },
  { label: 'Kroki', form: { name: 'Kroki', kind: 'do', daysPerWeek: 7, hasTarget: true, unit: 'kroków', targetValue: '8000', icon: '🚶', color: 'green' } },
  { label: 'Siłownia', form: { name: 'Siłownia', kind: 'do', daysPerWeek: 3, hasTarget: false, icon: '🏋️', color: 'red' } },
  { label: 'Czytanie', form: { name: 'Czytanie', kind: 'do', daysPerWeek: 7, hasTarget: true, unit: 'min', targetValue: '20', icon: '📖', color: 'yellow' } },
  { label: 'Bez słodyczy', form: { name: 'Bez słodyczy', kind: 'avoid', daysPerWeek: 7, hasTarget: false, icon: '🍬', color: 'pink' } },
]
