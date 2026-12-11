import { Link } from 'react-router-dom'

export default function LoginPage() {
  return (
    <section className="auth">
      <h1>Logowanie</h1>
      <p>TODO: login form (uses useAuth().login).</p>
      <Link to="/register">Nie masz konta? Zarejestruj się</Link>
    </section>
  )
}
