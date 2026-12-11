import { Link } from 'react-router-dom'

export default function RegisterPage() {
  return (
    <section className="auth">
      <h1>Rejestracja</h1>
      <p>TODO: registration form (uses useAuth().register).</p>
      <Link to="/login">Masz już konto? Zaloguj się</Link>
    </section>
  )
}
