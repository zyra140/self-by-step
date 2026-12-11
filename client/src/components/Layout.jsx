import { NavLink, Outlet } from 'react-router-dom'
import { useAuth } from '../context/AuthContext.jsx'

export default function Layout() {
  const { logout } = useAuth()

  return (
    <div className="layout">
      <header className="layout__header">
        <span className="layout__brand">Self by Step</span>
        <nav className="layout__nav">
          <NavLink to="/" end>Dzisiaj</NavLink>
          <NavLink to="/stats">Statystyki</NavLink>
          <button type="button" onClick={logout}>Wyloguj</button>
        </nav>
      </header>
      <main className="layout__content">
        <Outlet />
      </main>
    </div>
  )
}
