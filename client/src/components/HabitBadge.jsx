// The habit's icon (emoji) on its colored background.
//   variant 'inline' (default): a small circle before the name (Statistics, details page, chart picker);
//     nothing is shown when the habit has no icon.
//   variant 'tile': a bigger rounded square at the start of a habit row (Today, History, habit list).
//     It is always shown, so the names in a list line up; without an icon it holds the first letter
//     of the name. Without a chosen color the background is gray.
// aria-hidden: the icon is decoration, the habit name next to it says everything.
export default function HabitBadge({ habit, variant = 'inline' }) {
  const isTile = variant === 'tile'
  if (!habit.icon && !isTile) return null
  const colorClass = habit.color ? ` habit-badge--${habit.color}` : ''
  return (
    <span className={`habit-badge${isTile ? ' habit-badge--tile' : ''}${colorClass}`} aria-hidden="true">
      {habit.icon || habit.name.trim().charAt(0).toUpperCase()}
    </span>
  )
}
