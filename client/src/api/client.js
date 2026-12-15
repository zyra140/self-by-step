// Thin wrapper around fetch for talking to the Express API.
// The auth token is kept in localStorage (the key is exported for AuthContext).

export const TOKEN_KEY = 'sbs_token'

// Polish messages for problems that are not the user's fault (step 10, "Brak połączenia z serwerem").
export const CONNECTION_ERROR = 'Brak połączenia z serwerem. Sprawdź internet i spróbuj ponownie.'
const SERVER_ERROR = 'Coś poszło nie tak po stronie serwera. Spróbuj ponownie za chwilę.'

// An error with the HTTP status (0 = no answer from the server), so callers can tell
// "no connection" from e.g. "invalid token" (401).
function apiError(message, status) {
  const error = new Error(message)
  error.status = status
  return error
}

export async function apiFetch(path, { method = 'GET', body } = {}) {
  const token = localStorage.getItem(TOKEN_KEY)

  // fetch() throws only when there is no answer at all: no internet, or the server is off.
  let response
  try {
    response = await fetch(`/api${path}`, {
      method,
      headers: {
        'Content-Type': 'application/json',
        // The device's time zone (e.g. 'Europe/Warsaw'). The server uses it to know the user's "today"
        // when it checks which days can be changed (no future days, 7-day edit window).
        'X-Time-Zone': Intl.DateTimeFormat().resolvedOptions().timeZone,
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
    })
  } catch {
    throw apiError(CONNECTION_ERROR, 0)
  }

  // 204 No Content (e.g. after deleting): a success without a body.
  if (response.status === 204) return null

  // Our API always answers with JSON. No JSON means the answer came from something in between,
  // e.g. the Vite dev proxy or the hosting, when the API server is not running.
  const data = await response.json().catch(() => null)
  if (data === null) throw apiError(CONNECTION_ERROR, 0)

  if (!response.ok) {
    // 5xx = a server bug or e.g. the database is down: the user can only try again later.
    const message = response.status >= 500 ? SERVER_ERROR : data.error
    throw apiError(message ?? SERVER_ERROR, response.status)
  }
  return data
}
