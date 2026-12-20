// API tests: request limits (middleware/rateLimit.js) and the shared demo account.
import assert from 'node:assert/strict'
import { after, before, describe, it } from 'node:test'

process.env.PASSWORD_LIMIT = '3'
process.env.REGISTER_LIMIT = '4'
process.env.CLIENT_IP_HEADER = 'CF-Connecting-IP'
// Loaded after the limits are set.
const { PASSWORD, request, startServer, stopServer } = await import('./helpers.js')
const { DEMO_EMAIL, DEMO_PASSWORD } = await import('../src/lib/demo.js')

before(startServer)
after(stopServer)

const register = (email, password = PASSWORD) => request('POST', '/auth/register', { body: { email, password } })
const login = (email, password) => request('POST', '/auth/login', { body: { email, password } })

describe('demo account', () => {
  it('cannot change its password or be deleted, even with the right password', async () => {
    const { token } = (await register(DEMO_EMAIL, DEMO_PASSWORD)).body
    const change = { currentPassword: DEMO_PASSWORD, newPassword: 'new-password' }
    assert.equal((await request('PUT', '/auth/password', { token, body: change })).status, 403)
    assert.equal((await request('DELETE', '/auth/me', { token, body: { password: DEMO_PASSWORD } })).status, 403)
    assert.equal((await login(DEMO_EMAIL, DEMO_PASSWORD)).status, 200)
  })
})

describe('request limits', () => {
  it('blocks guessing a password after too many failed attempts; successful logins do not count', async () => {
    for (let i = 0; i < 5; i++) assert.equal((await login(DEMO_EMAIL, DEMO_PASSWORD)).status, 200)
    for (let i = 0; i < 3; i++) assert.equal((await login(DEMO_EMAIL, 'wrong-password')).status, 401)
    const { status, body } = await login(DEMO_EMAIL, DEMO_PASSWORD)
    assert.equal(status, 429)
    assert.equal(typeof body.error, 'string')
  })

  it('counts every user separately, also behind a proxy', async () => {
    const loginFrom = async (ip) => {
      const body = { email: DEMO_EMAIL, password: 'wrong-password' }
      return (await request('POST', '/auth/login', { body, headers: { 'CF-Connecting-IP': ip } })).status
    }
    for (let i = 0; i < 3; i++) assert.equal(await loginFrom('203.0.113.1'), 401)
    assert.equal(await loginFrom('203.0.113.1'), 429)
    assert.equal(await loginFrom('203.0.113.2'), 401)
  })

  it('blocks creating many accounts', async () => {
    const statuses = []
    for (let i = 0; i < 4; i++) statuses.push((await register(`limit-${i}@example.com`)).status)
    assert.deepEqual(statuses, [201, 201, 201, 429]) // the demo account above was the first one
  })
})
