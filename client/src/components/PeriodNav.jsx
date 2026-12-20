import Icon from './Icon.jsx'

// "‹ Grudzień 2026 ›": the arrows above a calendar.
//   unit - 'tydzień' or 'miesiąc', used in the labels for screen readers
//   onChange(step) - step = -1 (previous) or 1 (next); an arrow without anywhere to go is hidden
export default function PeriodNav({ label, unit, hasPrevious, hasNext, onChange }) {
  return (
    <div className="week-nav">
      <button
        type="button"
        className="button button--ghost button--icon"
        onClick={() => onChange(-1)}
        disabled={!hasPrevious}
        aria-label={`Poprzedni ${unit}`}
      >
        <Icon name="chevronLeft" />
      </button>
      <strong className="week-nav__label" aria-live="polite">{label}</strong>
      <button
        type="button"
        className="button button--ghost button--icon"
        onClick={() => onChange(1)}
        disabled={!hasNext}
        aria-label={`Następny ${unit}`}
      >
        <Icon name="chevronRight" />
      </button>
    </div>
  )
}
