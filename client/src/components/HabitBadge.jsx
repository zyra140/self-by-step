// The habit's icon (emoji) on a round colored background, shown before its name.
// Nothing is shown when the habit has no icon. Without a chosen color the background is gray.
// aria-hidden: the icon is decoration, the habit name next to it says everything.
export default function HabitBadge({ habit }) {
  if (!habit.icon) return null
  const colorClass = habit.color ? ` habit-badge--${habit.color}` : ''
  return (
    <span className={`habit-badge${colorClass}`} aria-hidden="true">
      {habit.icon}
    </span>
  )
}
