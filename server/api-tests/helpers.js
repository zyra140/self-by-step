// Shared helpers of the API tests (step 11b). The tests start the real Express app on a free port, send real
// HTTP requests and use a separate PostgreSQL database, so the data of the normal app is never touched.

const databaseUrl =
  process.env.TEST_DATABASE_URL ?? 'postgres://selfbystep:selfbystep@localhost:5432/selfbystep_test'
// The setup deletes all users, so running it on a normal database by mistake must be impossible.
if (!new URL(databaseUrl).pathname.endsWith('_test')) throw new Error('The test database name must end with "_test"')
process.env.DATABASE_URL = databaseUrl
process.env.JWT_SECRET = 'api-tests-secret'
// The tests create many users from one address; limits.api.js sets its own low limits.
process.env.PASSWORD_LIMIT ??= '1000'
process.env.REGISTER_LIMIT ??= '1000'

// Loaded after the variables above are set, because pool.js reads DATABASE_URL when it is imported.
const { pool } = await import('../src/db/pool.js')
const { default: app } = await import('../src/app.js')
const { addDays, dateInTimeZone } = await import('../src/lib/streaks.js')
export { addDays, dateInTimeZone, pool }

export const TIME_ZONE = 'Europe/Warsaw'
export const PASSWORD = 'correct-password'
export const today = dateInTimeZone(TIME_ZONE, new Date())
export const daysAgo = (count) => addDays(today, -count)

let server
export async function startServer() {
  server = app.listen(0) // 0 = any free port
  await new Promise((resolve) => server.once('listening', resolve))
}
export async function stopServer() {
  server.closeAllConnections()
  await new Promise((resolve) => server.close(resolve))
  await pool.end()
}

// Sends a request and returns { status, body }. rawBody = text sent as it is (e.g. broken JSON).
export async function request(method, path, { token, body, rawBody, timeZone = TIME_ZONE, headers } = {}) {
  const response = await fetch(`http://localhost:${server.address().port}/api${path}`, {
    method,
    headers: {
      'Content-Type': 'application/json',
      'X-Time-Zone': timeZone,
      ...(token && { Authorization: `Bearer ${token}` }),
      ...headers,
    },
    body: rawBody ?? (body && JSON.stringify(body)),
  })
  const text = await response.text()
  const isJson = response.headers.get('content-type')?.includes('application/json')
  return { status: response.status, body: isJson ? JSON.parse(text) : text }
}

let userCount = 0
// Registers a new user with a unique e-mail; every test uses its own users.
export async function createUser() {
  const email = `user-${process.pid}-${++userCount}@example.com`
  const { body } = await request('POST', '/auth/register', { body: { email, password: PASSWORD } })
  return { email, token: body.token, id: body.user.id }
}

// Adds a habit. createdDaysAgo moves its creation date back (the API always uses the current day).
// Each habit gets its own name by default ("Nawyk 1", "Nawyk 2", ...): two active habits cannot share a name.
let habitCount = 0

export async function createHabit(token, { createdDaysAgo = 0, ...fields } = {}) {
  habitCount++
  const { body } = await request('POST', '/habits', { token, body: { name: `Nawyk ${habitCount}`, kind: 'do', ...fields } })
  if (createdDaysAgo > 0) {
    await pool.query('UPDATE habits SET created_at = created_at - make_interval(days => $1) WHERE id = $2', [
      createdDaysAgo,
      body.habit.id,
    ])
  }
  return body.habit
}

// Marks the whole week (Monday-Sunday, up to today) of `date` as not done, also the days outside the edit window.
export const markWeekMissed = (habitId, date) =>
  pool.query(
    `INSERT INTO habit_logs (habit_id, log_date, completed)
     SELECT $1, day::date, false
     FROM generate_series(date_trunc('week', $2::date), LEAST(date_trunc('week', $2::date) + interval '6 days', $3::date), interval '1 day') AS day`,
    [habitId, date, today],
  )

export const saveLog = (token, habitId, date, body) =>
  request('PUT', `/habits/${habitId}/logs/${date}`, { token, body })
