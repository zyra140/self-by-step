import { Suspense, lazy, useEffect } from 'react'
import { Route, Routes } from 'react-router-dom'
import Layout from './components/Layout.jsx'
import ProtectedRoute from './components/ProtectedRoute.jsx'
import DashboardPage from './pages/DashboardPage.jsx'
import HabitFormPage from './pages/HabitFormPage.jsx'
import HabitsPage from './pages/HabitsPage.jsx'
import HistoryPage from './pages/HistoryPage.jsx'
import JarPage from './pages/JarPage.jsx'
import LoginPage from './pages/LoginPage.jsx'
import NotFoundPage from './pages/NotFoundPage.jsx'
import ProfilePage from './pages/ProfilePage.jsx'
import RegisterPage from './pages/RegisterPage.jsx'
import WeekdayPage from './pages/WeekdayPage.jsx'

// A page loaded on demand (React.lazy) that can also be downloaded in advance with .preload().
// After the preload the page is rendered directly. React.lazy alone would still "suspend" on the
// first render even with the code already downloaded, and React shows a suspended page only after
// at least 300 ms (to avoid flicker), so "Statystyki" opened noticeably slower than other tabs.
function lazyWithPreload(load) {
  let Loaded = null // the page component, once downloaded
  const LazyPage = lazy(load)
  function Page(props) {
    return Loaded ? <Loaded {...props} /> : <LazyPage {...props} />
  }
  Page.preload = () =>
    load().then((module) => {
      Loaded = module.default
    })
  return Page
}

// Statistics page: it uses the chart library (Recharts), which is large, so it is not part of the
// first download of the app.
const StatsPage = lazyWithPreload(() => import('./pages/StatsPage.jsx'))
// Habit details page: also has a Recharts chart.
const HabitDetailsPage = lazyWithPreload(() => import('./pages/HabitDetailsPage.jsx'))

// Downloads both chart pages in the background once the app has started and the browser is idle,
// so opening "Statystyki" does not wait for the chart code. The first screen still loads without it.
function usePreloadChartPages() {
  useEffect(() => {
    const preload = () => {
      StatsPage.preload()
      HabitDetailsPage.preload()
    }
    // requestIdleCallback is missing in some browsers (Safari), then a short timeout is used
    if ('requestIdleCallback' in window) {
      const id = window.requestIdleCallback(preload, { timeout: 3000 })
      return () => window.cancelIdleCallback(id)
    }
    const timer = setTimeout(preload, 1500)
    return () => clearTimeout(timer)
  }, [])
}

// Design preview page, loaded on demand and only in development mode.
// In the production build this import is removed, so its code and CSS are not shipped.
const DesignPreviewPage = import.meta.env.DEV ? lazy(() => import('./pages/DesignPreviewPage.jsx')) : null

export default function App() {
  usePreloadChartPages()

  return (
    <Routes>
      {/* Public routes */}
      <Route path="/login" element={<LoginPage />} />
      <Route path="/register" element={<RegisterPage />} />

      {/* Design preview: only in development mode (npm run dev), never in the production build */}
      {DesignPreviewPage && (
        <Route
          path="/design"
          element={
            <Suspense fallback={null}>
              <DesignPreviewPage />
            </Suspense>
          }
        />
      )}

      {/* Routes available only for logged-in users */}
      <Route element={<ProtectedRoute />}>
        <Route element={<Layout />}>
          <Route path="/" element={<DashboardPage />} />
          <Route path="/habits" element={<HabitsPage />} />
          <Route path="/habits/new" element={<HabitFormPage />} />
          <Route
            path="/habits/:id"
            element={
              <Suspense fallback={null}>
                <HabitDetailsPage />
              </Suspense>
            }
          />
          <Route path="/habits/:id/edit" element={<HabitFormPage />} />
          <Route path="/history" element={<HistoryPage />} />
          <Route
            path="/stats"
            element={
              <Suspense fallback={null}>
                <StatsPage />
              </Suspense>
            }
          />
          <Route path="/stats/weekday/:weekday" element={<WeekdayPage />} />
          <Route path="/jar" element={<JarPage />} />
          <Route path="/profile" element={<ProfilePage />} />
        </Route>
      </Route>

      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  )
}
