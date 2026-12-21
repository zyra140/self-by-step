import { createContext, useCallback, useContext, useEffect, useState } from 'react'
import { TOKEN_KEY, apiFetch } from '../api/client.js'

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  // True while we check a saved token, so protected pages do not redirect too early.
  const [isLoading, setIsLoading] = useState(() => Boolean(localStorage.getItem(TOKEN_KEY)))
  // The message when the session could not be checked because the server did not answer
  // (no internet, server off); ProtectedRoute then shows it with a retry button.
  const [sessionError, setSessionError] = useState('')

  // Restore the session after a page refresh: the token survives in localStorage,
  // so ask the server who it belongs to. Only a 4xx answer (e.g. 401 = expired or invalid token,
  // 404 = deleted account) logs the user out; without a connection the token is kept,
  // so a moment without internet does not log anyone out.
  // While a retry runs, the old message stays on screen (its button shows "Łączenie…").
  const restoreSession = useCallback(
    () =>
      apiFetch('/auth/me')
        .then((data) => {
          setUser(data.user)
          setSessionError('')
        })
        .catch((err) => {
          if (err.status >= 400 && err.status < 500) {
            localStorage.removeItem(TOKEN_KEY)
            setSessionError('')
          } else {
            setSessionError(err.message)
          }
        })
        .finally(() => setIsLoading(false)),
    [],
  )

  useEffect(() => {
    if (localStorage.getItem(TOKEN_KEY)) restoreSession()
  }, [restoreSession])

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

  // Hides the hint about the money jar on Today for good ("×"); an account setting, so it stays hidden everywhere.
  async function hideJarHint() {
    const data = await apiFetch('/auth/me', { method: 'PATCH', body: { jarHintHidden: true } })
    setUser(data.user)
  }

  // Deletes the account (the server checks the password) and logs out.
  async function deleteAccount(password) {
    await apiFetch('/auth/me', { method: 'DELETE', body: { password } })
    logout()
  }

  return (
    <AuthContext.Provider value={{ user, isLoading, sessionError, restoreSession, login, register, logout, updateName, updateJarHidden, hideJarHint, deleteAccount }}>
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
