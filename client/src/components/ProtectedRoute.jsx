import { Navigate, Outlet } from 'react-router-dom'
import { useAuth } from '../context/AuthContext.jsx'

export default function ProtectedRoute() {
  const { user, isLoading } = useAuth()

  if (isLoading) return <p>Ładowanie…</p>
  if (!user) return <Navigate to="/login" replace />

  return <Outlet />
}
