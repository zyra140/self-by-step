// API tests: registration, login, session and profile (routes/auth.js, middleware/auth.js).
import assert from 'node:assert/strict'
import { after, before, describe, it } from 'node:test'
import jwt from 'jsonwebtoken'
import { PASSWORD, createHabit, createUser, pool, request, saveLog, startServer, stopServer, today } from './helpers.js'

before(startServer)
after(stopServer)

const register = (email, password = PASSWORD) => request('POST', '/auth/register', { body: { email, password } })
const login = (email, password = PASSWORD) => request('POST', '/auth/login', { body: { email, password } })

describe('registration', () => {
  it('creates an account and logs the user in, without sending the password hash', async () => {
    const { status, body } = await register('new@example.com')
    assert.equal(status, 201)
    assert.equal(body.user.email, 'new@example.com')
    assert.equal('password_hash' in body.user, false)
    assert.equal((await request('GET', '/auth/me', { token: body.token })).status, 200)
  })

  it('stores only a bcrypt hash of the password', async () => {
    const { id } = await createUser()
    const { rows } = await pool.query('SELECT password_hash FROM users WHERE id = $1', [id])
    assert.match(rows[0].password_hash, /^\$2[aby]\$10\$/)
  })

  it('rejects a wrong e-mail, a short password and an empty body', async () => {
    assert.equal((await register('not-an-email')).status, 400)
    assert.equal((await register('short@example.com', '1234567')).status, 400)
    assert.equal((await request('POST', '/auth/register')).status, 400)
  })

  it('rejects a taken e-mail, also with other letter case and spaces', async () => {
    const { email } = await createUser()
    assert.equal((await register(` ${email.toUpperCase()} `)).status, 409)
  })

  it('answers 409, not 500, when the same e-mail is registered twice at the same moment', async () => {
    const answers = await Promise.all([register('twice@example.com'), register('twice@example.com')])
    assert.deepEqual(answers.map((answer) => answer.status).sort(), [201, 409])
  })
})

describe('login and session', () => {
  it('logs in with the right password', async () => {
    const { email } = await createUser()
    const { status, body } = await login(email)
    assert.equal(status, 200)
    assert.ok(body.token)
  })

  it('gives the same answer for a wrong password and an unknown e-mail', async () => {
    const { email } = await createUser()
    const wrongPassword = await login(email, 'wrong-password')
    const unknownEmail = await login('nobody@example.com')
    assert.equal(wrongPassword.status, 401)
    assert.deepEqual(wrongPassword, unknownEmail)
  })

  it('is not open to SQL injection', async () => {
    assert.equal((await login("' OR 1=1 --", "' OR 1=1 --")).status, 401)
  })

  it('rejects a missing, forged and expired token', async () => {
    const { id } = await createUser()
    const forged = jwt.sign({ sub: id }, 'other-secret')
    const expired = jwt.sign({ sub: id }, process.env.JWT_SECRET, { expiresIn: -1 })
    for (const token of [undefined, 'abc', forged, expired]) {
      assert.equal((await request('GET', '/auth/me', { token })).status, 401)
    }
  })
})

describe('profile', () => {
  it('changes and removes the name, and keeps it when only the jar setting changes', async () => {
    const { token } = await createUser()
    const patch = async (body) => (await request('PATCH', '/auth/me', { token, body })).body.user
    assert.equal((await patch({ name: '  Ania ' })).name, 'Ania')
    const user = await patch({ jarHidden: true })
    assert.deepEqual([user.name, user.jar_hidden, user.jar_hint_hidden], ['Ania', true, false])
    // closing the jar hint on Today keeps the other settings
    const hinted = await patch({ jarHintHidden: true })
    assert.deepEqual([hinted.name, hinted.jar_hidden, hinted.jar_hint_hidden], ['Ania', true, true])
    assert.equal((await patch({ name: '' })).name, null)
  })

  it('rejects a name that is too long and wrong types', async () => {
    const { token } = await createUser()
    for (const body of [{ name: 'x'.repeat(51) }, { name: 5 }, { jarHidden: 'yes' }, { jarHintHidden: 1 }]) {
      assert.equal((await request('PATCH', '/auth/me', { token, body })).status, 400)
    }
  })

  it('changes the password only with the current one', async () => {
    const { token, email } = await createUser()
    const change = (currentPassword, newPassword) =>
      request('PUT', '/auth/password', { token, body: { currentPassword, newPassword } })
    assert.equal((await change('wrong-password', 'new-password')).status, 403)
    assert.equal((await change(PASSWORD, 'short')).status, 400)
    assert.equal((await change(PASSWORD, PASSWORD)).status, 400) // must be a different one
    assert.equal((await change(PASSWORD, 'new-password')).status, 204)
    assert.equal((await login(email)).status, 401)
    assert.equal((await login(email, 'new-password')).status, 200)
  })

  it('deletes the account with all its data, only with the password', async () => {
    const { token, id, email } = await createUser()
    const habit = await createHabit(token)
    await saveLog(token, habit.id, today, { status: 'done' })
    const remove = (password) => request('DELETE', '/auth/me', { token, body: { password } })
    assert.equal((await remove('wrong-password')).status, 403)
    assert.equal((await remove(PASSWORD)).status, 204)
    assert.equal((await login(email)).status, 401)
    const { rows } = await pool.query(
      `SELECT (SELECT count(*) FROM habits WHERE user_id = $1)::int AS habits,
              (SELECT count(*) FROM habit_logs WHERE habit_id = $2)::int AS logs`,
      [id, habit.id],
    )
    assert.deepEqual(rows[0], { habits: 0, logs: 0 })
  })

  it('answers 401, not 500, when a deleted account is still logged in on another device', async () => {
    const { token } = await createUser()
    await request('DELETE', '/auth/me', { token, body: { password: PASSWORD } })
    assert.equal((await request('POST', '/habits', { token, body: { name: 'Woda', kind: 'do' } })).status, 401)
  })
})

describe('errors', () => {
  it('answers 400 with a message for broken JSON', async () => {
    const { status, body } = await request('POST', '/auth/login', { rawBody: '{"email":' })
    assert.equal(status, 400)
    assert.equal(typeof body.error, 'string')
  })

  it('answers 404 in JSON for an unknown address', async () => {
    const { status, body } = await request('GET', '/no-such-address')
    assert.equal(status, 404)
    assert.equal(typeof body.error, 'string')
  })

  it('answers 400 for text that the database cannot store (a null character)', async () => {
    const { token } = await createUser()
    assert.equal((await request('PATCH', '/auth/me', { token, body: { name: 'a\u0000b' } })).status, 400)
  })
})
