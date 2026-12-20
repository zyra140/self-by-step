// Answers for requests that no route handled, always as JSON { error }.

export function notFound(req, res) {
  res.status(404).json({ error: 'Nie ma takiego adresu' })
}

// Handles errors thrown in the routes. Express recognizes it by its four parameters.
// eslint-disable-next-line no-unused-vars
export function errorHandler(err, req, res, next) {
  // The request could not be read (express.json()): broken JSON (400) or a body that is too large (413).
  if (err.status >= 400 && err.status < 500) {
    return res.status(err.status).json({ error: 'Nieprawidłowe dane' })
  }
  // PostgreSQL error codes starting with 22 = data it cannot store, e.g. a null character in a text.
  if (typeof err.code === 'string' && /^22...$/.test(err.code)) {
    return res.status(400).json({ error: 'Nieprawidłowe dane' })
  }
  console.error(err)
  res.status(500).json({ error: 'Błąd serwera' })
}
