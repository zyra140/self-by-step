import { Suspense, lazy } from 'react'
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

// Statistics page, loaded on demand: it uses the chart library (Recharts), which is large,
// so it is downloaded only when the user opens /stats, not on every start of the app.
const StatsPage = lazy(() => import('./pages/StatsPage.jsx'))
// Habit details page: also has a Recharts chart, so it is loaded on demand too.
const HabitDetailsPage = lazy(() => import('./pages/HabitDetailsPage.jsx'))

// Design preview page, loaded on demand and only in development mode.
// In the production build this import is removed, so its code and CSS are not shipped.
const DesignPreviewPage = import.meta.env.DEV ? lazy(() => import('./pages/DesignPreviewPage.jsx')) : null

export default function App() {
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
          <Route path="/jar" element={<JarPage />} />
          <Route path="/profile" element={<ProfilePage />} />
        </Route>
      </Route>

      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  )
}
