import { Link } from 'react-router-dom'
import Icon from './Icon.jsx'

// Footprints leading to a flag: the first step is solid, the next ones are faint,
// because they are still ahead of the user. Colors match the tokens in index.css.
const FOOTPRINTS = [
  { x: 49, y: 139, opacity: 1 },
  { x: 58, y: 115, opacity: 0.55 },
  { x: 83, y: 107, opacity: 0.45 },
  { x: 92, y: 83, opacity: 0.35 },
  { x: 117, y: 75, opacity: 0.28 },
  { x: 126, y: 51, opacity: 0.22 },
]

function StepsIllustration() {
  return (
    <svg className="empty-state__art" viewBox="0 0 200 170" aria-hidden="true">
      <circle cx="100" cy="90" r="78" fill="#e3f3e7" />
      {FOOTPRINTS.map((step, index) => (
        <ellipse
          key={index}
          cx={step.x}
          cy={step.y}
          rx="5.5"
          ry="9"
          transform={`rotate(47 ${step.x} ${step.y})`}
          fill="#1f7a36"
          opacity={step.opacity}
        />
      ))}
      <ellipse cx="152" cy="62" rx="10" ry="3" fill="#1f7a36" opacity="0.15" />
      <path d="M150 62V22" stroke="#1c1c1e" strokeWidth="3" strokeLinecap="round" />
      <path d="M151 22l23 8-23 8Z" fill="#1f7a36" />
    </svg>
  )
}

// Friendly screen shown when there is nothing to display yet,
// e.g. a new user without habits. `action` is usually a button or a link;
// `art` replaces the default footprints drawing (e.g. the money box on /jar); `title` is optional
// (left out when the page heading already says it); `heading` is the title's tag: 'h1' on a page without PageHeader.
export default function EmptyState({ title, text, action, art, heading: Heading = 'h2' }) {
  return (
    <div className="empty-state">
      {art ?? <StepsIllustration />}
      {title && <Heading className="empty-state__title">{title}</Heading>}
      <p className="empty-state__text">{text}</p>
      {action}
    </div>
  )
}

// Welcome screen for a user who has no habits yet (e.g. right after registration).
export function FirstHabitState() {
  return (
    <EmptyState
      title="Rozpocznij swój marsz"
      text="Każda wielka zmiana zaczyna się od jednego kroku. Dodaj swój pierwszy nawyk i obserwuj, jak z dnia na dzień robisz postępy."
      action={
        <Link to="/habits/new" className="button">
          <Icon name="plus" size={20} />
          Dodaj pierwszy krok
        </Link>
      }
    />
  )
}
