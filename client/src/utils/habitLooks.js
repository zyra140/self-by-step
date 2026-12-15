// The look of a habit (optional): an emoji icon and a background color for it.
// The same lists are checked by the server (server/src/routes/habits.js), so only these values are saved.
// Emoji are plain text, so no icon files are needed; they look slightly different on each system.
export const HABIT_ICONS = [
  '💧', '😴', '🚶', '🏃', '🏋️', '🚴', '🧘', '📖', '✍️', '🎯',
  '🍎', '🥗', '🍬', '☕', '🍺', '🚭', '📱', '💊', '🦷', '🌱',
]

// Palette keys with Polish names (for screen readers). The colors themselves are CSS variables
// (--habit-blue etc. in index.css), light enough for the emoji to stay readable on them.
export const HABIT_COLORS = [
  { key: 'blue', label: 'niebieski' },
  { key: 'teal', label: 'turkusowy' },
  { key: 'green', label: 'zielony' },
  { key: 'yellow', label: 'żółty' },
  { key: 'orange', label: 'pomarańczowy' },
  { key: 'red', label: 'czerwony' },
  { key: 'pink', label: 'różowy' },
  { key: 'purple', label: 'fioletowy' },
]

// CSS classes for a habit row in its color (side stripe, light tint, progress bar), '' without a color.
export function habitColorClass(habit) {
  return habit.color ? ` habit-color habit-color--${habit.color}` : ''
}
