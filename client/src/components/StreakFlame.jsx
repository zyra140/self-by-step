// The streak flame next to "5 dni z rzędu": an orange flame with a yellow core that flickers gently
// (CSS animation in index.css, turned off for users who prefer reduced motion).
// Two colors on purpose: a plain orange icon could be mistaken for the orange "Unikaj" badge.
// Decorative only (aria-hidden): the text next to it says the streak.
export default function StreakFlame({ size = 16 }) {
  return (
    <svg className="streak-flame" width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
      <path
        className="streak-flame__outer"
        d="M12 22c-4.2 0-7-2.8-7-6.7 0-3.4 2.5-5.4 3.9-7.8.4 1.7 1.3 2.8 2.4 3.3C11.5 7.2 12.9 4.2 15.3 2.5c-.3 3.2 3.7 6 3.7 12 0 4.5-2.8 7.5-7 7.5Z"
      />
      <path
        className="streak-flame__core"
        d="M12 21c-2 0-3.4-1.4-3.4-3.3 0-1.9 1.5-3 2.5-4.6.3 1.1 1 1.8 1.7 2.1.3-1.1 1-2 1.7-2.5 0 1.8 1 2.9 1 4.8 0 2.1-1.5 3.5-3.5 3.5Z"
      />
    </svg>
  )
}
