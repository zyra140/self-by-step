import { Outlet } from 'react-router-dom'
import { TabBar, TopBar } from './Navigation.jsx'

// Common frame of every page after logging in.
// Both bars are rendered; CSS shows the top bar on computers and the tab bar on phones.
export default function Layout() {
  return (
    <div className="layout">
      <TopBar />
      <main className="layout__content">
        <Outlet />
      </main>
      <TabBar />
    </div>
  )
}
