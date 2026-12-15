import { Navigate, Outlet } from 'react-router-dom'
import { useAuth } from '../context/AuthContext.jsx'
import LoadError from './LoadError.jsx'

export default function ProtectedRoute() {
  const { user, isLoading, sessionError, restoreSession } = useAuth()

  if (isLoading) return <p className="auth auth__subtitle">Ładowanie…</p>
  // The saved session could not be checked (no connection): keep it and let the user try again.
  if (sessionError) {
    return (
      <div className="auth">
        <LoadError message={sessionError} onRetry={restoreSession} />
      </div>
    )
  }
  if (!user) return <Navigate to="/login" replace />

  return <Outlet />
}
