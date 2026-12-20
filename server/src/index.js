import app from './app.js'

const MIN_SECRET_LENGTH = 32

// Whoever knows JWT_SECRET can log in as any user, so the published app must not start with a weak one.
if (process.env.NODE_ENV === 'production' && (process.env.JWT_SECRET ?? '').length < MIN_SECRET_LENGTH) {
  console.error(`JWT_SECRET must have at least ${MIN_SECRET_LENGTH} characters`)
  process.exit(1)
}

const port = process.env.PORT ?? 3001
app.listen(port, () => console.log(`Server listening on port ${port}`))
