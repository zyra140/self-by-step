import { useState } from 'react'
import { Link } from 'react-router-dom'
import { apiFetch } from '../api/client.js'
import Avatar from '../components/Avatar.jsx'
import ConfirmSheet from '../components/ConfirmSheet.jsx'
import Icon from '../components/Icon.jsx'
import PageHeader from '../components/PageHeader.jsx'
import { useAuth } from '../context/AuthContext.jsx'
import { useBackHere } from '../hooks/useBackHere.js'

const MIN_PASSWORD_LENGTH = 8
const MAX_NAME_LENGTH = 50

// Display name. An empty field removes the name (the app then uses the e-mail).
function NameForm() {
  const { user, updateName } = useAuth()
  const [name, setName] = useState(user.name ?? '')
  const [message, setMessage] = useState(null) // { type: 'success' | 'error', text }
  const [isSubmitting, setIsSubmitting] = useState(false)

  const isUnchanged = name.trim() === (user.name ?? '')

  async function handleSubmit(event) {
    event.preventDefault()
    setIsSubmitting(true)
    setMessage(null)
    try {
      await updateName(name)
      setName(name.trim())
      setMessage({ type: 'success', text: 'Zapisano' })
    } catch (err) {
      setMessage({ type: 'error', text: err.message })
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <form className="form" onSubmit={handleSubmit}>
      <label className="form__field">
        Imię
        <input
          type="text"
          autoComplete="given-name"
          value={name}
          onChange={(e) => {
            setName(e.target.value)
            setMessage(null) // the old "Zapisano" no longer describes what is in the field
          }}
          maxLength={MAX_NAME_LENGTH}
          placeholder="np. Ania"
        />
      </label>
      <p className="form__hint">Pojawi się w powitaniu na ekranie „Dzisiaj”.</p>
      {message && <FormMessage message={message} />}
      <button type="submit" className="button button--secondary" disabled={isSubmitting || isUnchanged}>
        {isSubmitting ? 'Zapisywanie…' : 'Zapisz imię'}
      </button>
    </form>
  )
}

// Money jar visibility (step 10b). It is here, not on the jar card, so the balance cannot be revealed
// by an accidental tap: hiding works at once, showing asks for confirmation (it cannot be undone -
// once seen, the surprise is gone).
function JarVisibility() {
  const { user, updateJarHidden } = useAuth()
  const [error, setError] = useState('')
  const [isConfirming, setIsConfirming] = useState(false) // the question before showing
  const [isSubmitting, setIsSubmitting] = useState(false)

  function handleChange(event) {
    if (event.target.checked) setIsConfirming(true)
    else save(false)
  }

  async function save(show) {
    setIsConfirming(false)
    setError('')
    setIsSubmitting(true)
    try {
      await updateJarHidden(!show)
    } catch (err) {
      setError(err.message)
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <>
      <ul className="list">
        <li>
          <label className="list-row">
            <span className="list-row__label">Pokazuj zawartość skarbonki</span>
            <input
              type="checkbox"
              className="switch"
              checked={!user.jar_hidden}
              onChange={handleChange}
              disabled={isSubmitting}
            />
          </label>
        </li>
      </ul>
      <p className="form__hint profile-hint">
        Po wyłączeniu słoik na ekranie „Dzisiaj” będzie zamglony, a kwoty wpłat ukryte. Kwota do wrzucenia
        zostaje widoczna. Ustawienie działa na wszystkich Twoich urządzeniach.
      </p>
      {error && <p className="form__error" role="alert">{error}</p>}
      {isConfirming && (
        <ConfirmSheet
          title="Pokazać zawartość skarbonki?"
          text="Zobaczysz, ile pieniędzy jest w środku."
          confirmLabel="Pokaż"
          onConfirm={() => save(true)}
          onCancel={() => setIsConfirming(false)}
        />
      )}
    </>
  )
}

// Password change: the current password is required (checked by the server).
function PasswordForm() {
  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [newPasswordRepeat, setNewPasswordRepeat] = useState('')
  const [message, setMessage] = useState(null)
  const [isSubmitting, setIsSubmitting] = useState(false)

  async function handleSubmit(event) {
    event.preventDefault()
    setMessage(null)

    // Quick checks in the browser; the server validates again.
    if (newPassword.length < MIN_PASSWORD_LENGTH) {
      setMessage({ type: 'error', text: `Nowe hasło musi mieć co najmniej ${MIN_PASSWORD_LENGTH} znaków` })
      return
    }
    if (newPassword !== newPasswordRepeat) {
      setMessage({ type: 'error', text: 'Nowe hasła nie są takie same' })
      return
    }

    setIsSubmitting(true)
    try {
      await apiFetch('/auth/password', { method: 'PUT', body: { currentPassword, newPassword } })
      setCurrentPassword('')
      setNewPassword('')
      setNewPasswordRepeat('')
      setMessage({ type: 'success', text: 'Hasło zostało zmienione' })
    } catch (err) {
      setMessage({ type: 'error', text: err.message })
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <form className="form" onSubmit={handleSubmit}>
      <label className="form__field">
        Obecne hasło
        <input
          type="password"
          autoComplete="current-password"
          value={currentPassword}
          onChange={(e) => setCurrentPassword(e.target.value)}
          required
        />
      </label>
      <label className="form__field">
        Nowe hasło (min. {MIN_PASSWORD_LENGTH} znaków)
        <input
          type="password"
          autoComplete="new-password"
          value={newPassword}
          onChange={(e) => setNewPassword(e.target.value)}
          required
        />
      </label>
      <label className="form__field">
        Powtórz nowe hasło
        <input
          type="password"
          autoComplete="new-password"
          value={newPasswordRepeat}
          onChange={(e) => setNewPasswordRepeat(e.target.value)}
          required
        />
      </label>
      {message && <FormMessage message={message} />}
      <button type="submit" className="button button--secondary" disabled={isSubmitting}>
        {isSubmitting ? 'Zmienianie…' : 'Zmień hasło'}
      </button>
    </form>
  )
}

// Account deletion: first a button, then a confirmation with the password.
// After deleting, logout() clears the user and the app goes back to the login page.
function DeleteAccount() {
  const { deleteAccount } = useAuth()
  const [isConfirming, setIsConfirming] = useState(false)
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)

  function cancel() {
    setIsConfirming(false)
    setPassword('')
    setError('')
  }

  async function handleSubmit(event) {
    event.preventDefault()
    setError('')
    setIsSubmitting(true)
    try {
      await deleteAccount(password)
    } catch (err) {
      setError(err.message)
      setIsSubmitting(false)
    }
  }

  if (!isConfirming) {
    return (
      <button type="button" className="button button--danger button--block" onClick={() => setIsConfirming(true)}>
        Usuń konto
      </button>
    )
  }

  return (
    <form className="form card" onSubmit={handleSubmit}>
      <p>
        <strong>Usunięcie konta jest nieodwracalne.</strong> Znikną wszystkie Twoje nawyki i cała historia.
      </p>
      <label className="form__field">
        Wpisz hasło, aby potwierdzić
        <input
          type="password"
          autoComplete="current-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          required
          autoFocus
        />
      </label>
      {error && <p className="form__error" role="alert">{error}</p>}
      <div className="profile-actions">
        <button type="submit" className="button button--danger" disabled={isSubmitting}>
          {isSubmitting ? 'Usuwanie…' : 'Usuń konto na zawsze'}
        </button>
        <button type="button" className="button button--ghost" onClick={cancel} disabled={isSubmitting}>
          Anuluj
        </button>
      </div>
    </form>
  )
}

function FormMessage({ message }) {
  return message.type === 'error' ? (
    <p className="form__error" role="alert">{message.text}</p>
  ) : (
    <p className="form__success" role="status">{message.text}</p>
  )
}

export default function ProfilePage() {
  const { user, logout } = useAuth()
  const backHere = useBackHere('Profil')

  return (
    <section>
      <PageHeader title="Profil" />

      <div className="profile-summary">
        <Avatar name={user.name} email={user.email} />
        {/* without a name the e-mail is the main line (no "Bez imienia" placeholder) */}
        <div>
          <p className="profile-summary__name">{user.name || user.email}</p>
          {user.name && <p className="profile-summary__email">{user.email}</p>}
        </div>
      </div>

      <div className="section">
        <ul className="list">
          <li>
            <Link to="/habits" className="list-row list-row--link">
              <span className="list-row__label">Twoje nawyki</span>
              <Icon name="chevronRight" size={20} />
            </Link>
          </li>
          <li>
            <Link to="/jar" state={backHere} className="list-row list-row--link">
              <span className="list-row__label">Skarbonka</span>
              <Icon name="chevronRight" size={20} />
            </Link>
          </li>
        </ul>
        {/* a separate button, so it is easy to find; not red: logging out deletes nothing */}
        <button type="button" className="button button--outline button--block profile-logout" onClick={logout}>
          <Icon name="logout" size={20} />
          Wyloguj się
        </button>
      </div>

      <div className="section">
        <h2 className="section__title">Dane profilu</h2>
        <NameForm />
      </div>

      <div className="section">
        <h2 className="section__title">Skarbonka</h2>
        <JarVisibility />
      </div>

      <div className="section">
        <h2 className="section__title">Zmiana hasła</h2>
        <PasswordForm />
      </div>

      <div className="section profile-actions">
        <DeleteAccount />
      </div>
    </section>
  )
}
