import { createContext, useContext, useState } from 'react'
import { TOKEN_KEY, apiFetch } from '../api/client.js'

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [isLoading] = useState(false) // TODO: set to true while restoring the session from the token

  // TODO: on mount, if a token exists, call GET /api/auth/me and set the user.

  async function login(email, password) {
    const data = await apiFetch('/auth/login', { method: 'POST', body: { email, password } })
    localStorage.setItem(TOKEN_KEY, data.token)
    setUser(data.user)
  }

  async function register(email, password) {
    const data = await apiFetch('/auth/register', { method: 'POST', body: { email, password } })
    localStorage.setItem(TOKEN_KEY, data.token)
    setUser(data.user)
  }

  function logout() {
    localStorage.removeItem(TOKEN_KEY)
    setUser(null)
  }

  return (
    <AuthContext.Provider value={{ user, isLoading, login, register, logout }}>
      {children}
    </AuthContext.Provider>
  )
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAuth() {
  const context = useContext(AuthContext)
  if (!context) throw new Error('useAuth must be used inside <AuthProvider>')
  return context
}
