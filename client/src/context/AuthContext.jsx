import { createContext, useContext, useEffect, useState } from 'react'
import { TOKEN_KEY, apiFetch } from '../api/client.js'

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  // True while we check a saved token, so protected pages do not redirect too early.
  const [isLoading, setIsLoading] = useState(() => Boolean(localStorage.getItem(TOKEN_KEY)))

  // Restore the session after a page refresh: the token survives in localStorage,
  // so ask the server who it belongs to.
  useEffect(() => {
    if (!localStorage.getItem(TOKEN_KEY)) return

    apiFetch('/auth/me')
      .then((data) => setUser(data.user))
      .catch(() => localStorage.removeItem(TOKEN_KEY)) // expired or invalid token
      .finally(() => setIsLoading(false))
  }, [])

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

  // Saves the display name; the server returns the updated user, so every page shows the new name.
  async function updateName(name) {
    const data = await apiFetch('/auth/me', { method: 'PATCH', body: { name } })
    setUser(data.user)
  }

  // Hides or shows the money jar balance (step 10b); an account setting, so it is the same on every device.
  async function updateJarHidden(jarHidden) {
    const data = await apiFetch('/auth/me', { method: 'PATCH', body: { jarHidden } })
    setUser(data.user)
  }

  // Deletes the account (the server checks the password) and logs out.
  async function deleteAccount(password) {
    await apiFetch('/auth/me', { method: 'DELETE', body: { password } })
    logout()
  }

  return (
    <AuthContext.Provider value={{ user, isLoading, login, register, logout, updateName, updateJarHidden, deleteAccount }}>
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
