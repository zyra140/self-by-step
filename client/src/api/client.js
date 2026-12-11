// Thin wrapper around fetch for talking to the Express API.
// The auth token is kept in localStorage (the key is exported for AuthContext).

export const TOKEN_KEY = 'sbs_token'

export async function apiFetch(path, { method = 'GET', body } = {}) {
  const token = localStorage.getItem(TOKEN_KEY)

  const response = await fetch(`/api${path}`, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  })

  const data = await response.json().catch(() => null)

  if (!response.ok) {
    throw new Error(data?.error ?? `Request failed (${response.status})`)
  }
  return data
}
