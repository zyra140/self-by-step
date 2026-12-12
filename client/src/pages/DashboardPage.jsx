import { Link } from 'react-router-dom'
import { FirstHabitState } from '../components/EmptyState.jsx'
import Icon from '../components/Icon.jsx'
import PageHeader from '../components/PageHeader.jsx'

// e.g. "sobota, 12 grudnia"
function formatToday() {
  return new Date().toLocaleDateString('pl-PL', { weekday: 'long', day: 'numeric', month: 'long' })
}

export default function DashboardPage() {
  return (
    <section>
      <PageHeader
        subtitle={formatToday()}
        title="Dzisiaj"
        action={
          <Link to="/habits/new" className="button button--icon" aria-label="Dodaj nawyk">
            <Icon name="plus" />
          </Link>
        }
      />
      {/* Habits are not loaded yet (step 4), so every user sees the welcome screen for now. */}
      <FirstHabitState />
    </section>
  )
}
