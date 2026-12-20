import { Link } from 'react-router-dom'
import EmptyState from '../components/EmptyState.jsx'
import { usePageTitle } from '../hooks/usePageTitle.js'

export default function NotFoundPage() {
  usePageTitle('Nie znaleziono strony')

  return (
    <main className="auth">
      <EmptyState
        heading="h1"
        title="Nie znaleziono strony"
        text="Ta ścieżka nigdzie nie prowadzi. Wróć na właściwy szlak."
        action={<Link to="/" className="button">Wróć na stronę główną</Link>}
      />
    </main>
  )
}
