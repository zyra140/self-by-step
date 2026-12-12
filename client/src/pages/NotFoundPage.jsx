import { Link } from 'react-router-dom'
import EmptyState from '../components/EmptyState.jsx'

export default function NotFoundPage() {
  return (
    <section className="auth">
      <EmptyState
        title="Nie znaleziono strony"
        text="Ta ścieżka nigdzie nie prowadzi. Wróć na właściwy szlak."
        action={<Link to="/" className="button">Wróć na stronę główną</Link>}
      />
    </section>
  )
}
