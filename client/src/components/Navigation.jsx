import { NavLink } from 'react-router-dom'
import Icon from './Icon.jsx'
import Logo from './Logo.jsx'

// Main sections of the app, shared by both navigation bars.
const NAV_ITEMS = [
  { to: '/', label: 'Dzisiaj', icon: 'today' },
  { to: '/history', label: 'Historia', icon: 'history' },
  { to: '/stats', label: 'Statystyki', icon: 'stats' },
  { to: '/profile', label: 'Profil', icon: 'profile' },
]

// One link. NavLink adds the "active" class when its address is the current page.
// `mockActive` is used only by the design preview: it renders a plain element
// with a fixed active item instead of a real link.
function NavItem({ item, className, mockActive }) {
  const isTabBar = className === 'tabbar__link'
  const content = (
    <>
      {/* on the tab bar the icon sits in a pill that is filled on the active tab */}
      {isTabBar ? (
        <span className="tabbar__icon"><Icon name={item.icon} size={22} /></span>
      ) : (
        <Icon name={item.icon} size={18} />
      )}
      {item.label}
    </>
  )

  if (mockActive !== undefined) {
    const isActive = item.to === mockActive
    return <span className={`${className}${isActive ? ' active' : ''}`}>{content}</span>
  }

  return (
    <NavLink to={item.to} end={item.to === '/'} className={className}>
      {content}
    </NavLink>
  )
}

// Phone: bar fixed at the bottom of the screen.
export function TabBar({ mockActive }) {
  return (
    <nav className="tabbar" aria-label="Nawigacja główna">
      {NAV_ITEMS.map((item) => (
        <NavItem key={item.to} item={item} className="tabbar__link" mockActive={mockActive} />
      ))}
    </nav>
  )
}

// Computer: bar at the top of the page. CSS shows only one of the two bars.
export function TopBar({ mockActive }) {
  return (
    <header className="topbar">
      <span className="topbar__brand">
        <Logo size={34} />
        Self by Step
      </span>
      <nav className="topbar__nav" aria-label="Nawigacja główna">
        {NAV_ITEMS.map((item) => (
          <NavItem key={item.to} item={item} className="topbar__link" mockActive={mockActive} />
        ))}
      </nav>
    </header>
  )
}
