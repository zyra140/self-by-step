import { Link } from 'react-router-dom'
import Icon from '../components/Icon.jsx'
import PageHeader from '../components/PageHeader.jsx'
import { useAuth } from '../context/AuthContext.jsx'

// Placeholder: name, password change and account deletion come in step 9.
export default function ProfilePage() {
  const { user, logout } = useAuth()

  return (
    <section>
      <PageHeader title="Profil" />
      <div className="section">
        <ul className="list">
          <li className="list-row">
            <span className="list-row__label">E-mail</span>
            <span className="list-row__value">{user.email}</span>
          </li>
        </ul>
      </div>
      <div className="section">
        <ul className="list">
          <li>
            <Link to="/habits" className="list-row list-row--link">
              <span className="list-row__label">Twoje nawyki</span>
              <Icon name="chevronRight" size={20} />
            </Link>
          </li>
        </ul>
      </div>
      <button type="button" className="button button--danger button--block" onClick={logout}>
        Wyloguj się
      </button>
    </section>
  )
}
