// Ready-made habits for the "Szybki start" section of the add habit form.
// A template only fills in the form: the user can still change everything before saving.
// Fields as in the form state of HabitFormPage (inputs hold strings, e.g. targetValue: '2000').
export const HABIT_TEMPLATES = [
  { label: 'Woda', form: { name: 'Woda', kind: 'do', daysPerWeek: 7, hasTarget: true, unit: 'ml', targetValue: '2000' } },
  { label: 'Sen', form: { name: 'Sen', kind: 'do', daysPerWeek: 7, hasTarget: true, unit: 'h', targetValue: '7' } },
  { label: 'Kroki', form: { name: 'Kroki', kind: 'do', daysPerWeek: 7, hasTarget: true, unit: 'kroków', targetValue: '8000' } },
  { label: 'Siłownia', form: { name: 'Siłownia', kind: 'do', daysPerWeek: 3, hasTarget: false } },
  { label: 'Czytanie', form: { name: 'Czytanie', kind: 'do', daysPerWeek: 7, hasTarget: true, unit: 'min', targetValue: '20' } },
  { label: 'Bez słodyczy', form: { name: 'Bez słodyczy', kind: 'avoid', daysPerWeek: 7, hasTarget: false } },
]
