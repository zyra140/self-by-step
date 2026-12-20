import { useState } from 'react'
import { Link, Navigate, useNavigate } from 'react-router-dom'
import Logo from '../components/Logo.jsx'
import { useAuth } from '../context/AuthContext.jsx'
import { usePageTitle } from '../hooks/usePageTitle.js'

const MIN_PASSWORD_LENGTH = 8

export default function RegisterPage() {
  usePageTitle('Rejestracja')
  const { user, register } = useAuth()
  const navigate = useNavigate()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [passwordRepeat, setPasswordRepeat] = useState('')
  const [error, setError] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)

  // A logged-in user has nothing to do here.
  if (user) return <Navigate to="/" replace />

  async function handleSubmit(event) {
    event.preventDefault()
    setError('')

    // Quick checks in the browser; the server validates again.
    if (password.length < MIN_PASSWORD_LENGTH) {
      setError(`Hasło musi mieć co najmniej ${MIN_PASSWORD_LENGTH} znaków`)
      return
    }
    if (password !== passwordRepeat) {
      setError('Hasła nie są takie same')
      return
    }

    setIsSubmitting(true)
    try {
      await register(email, password)
      navigate('/', { replace: true })
    } catch (err) {
      setError(err.message)
      setIsSubmitting(false)
    }
  }

  return (
    <main className="auth">
      <header className="auth__header">
        <Logo size={64} />
        <h1 className="auth__title">Utwórz konto</h1>
        <p className="auth__subtitle">Zacznij budować dobre nawyki, krok po kroku.</p>
      </header>
      <form className="form" onSubmit={handleSubmit}>
        <label className="form__field">
          E-mail
          <input
            type="email"
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />
        </label>
        <label className="form__field">
          Hasło (min. {MIN_PASSWORD_LENGTH} znaków)
          <input
            type="password"
            autoComplete="new-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
          />
        </label>
        <label className="form__field">
          Powtórz hasło
          <input
            type="password"
            autoComplete="new-password"
            value={passwordRepeat}
            onChange={(e) => setPasswordRepeat(e.target.value)}
            required
          />
        </label>
        {error && <p className="form__error" role="alert">{error}</p>}
        <button type="submit" className="button button--block" disabled={isSubmitting}>
          {isSubmitting ? 'Tworzenie konta…' : 'Zarejestruj się'}
        </button>
      </form>
      <p className="auth__footer">
        Masz już konto? <Link to="/login">Zaloguj się</Link>
      </p>
    </main>
  )
}
