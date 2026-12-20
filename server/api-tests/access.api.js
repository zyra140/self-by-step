// API tests: every address with private data needs a login, and a user never reaches the data of another user.
import assert from 'node:assert/strict'
import { after, before, describe, it } from 'node:test'
import { createHabit, createUser, daysAgo, request, saveLog, startServer, stopServer, today } from './helpers.js'

const BODY = { name: 'Przejęty', kind: 'do', penaltyAmount: 5 }
const habitRequests = (id) => [
  ['GET', `/habits/${id}`],
  ['GET', `/habits/${id}/details?date=${today}`],
  ['PUT', `/habits/${id}`, BODY],
  ['POST', `/habits/${id}/replace`, BODY],
  ['PUT', `/habits/${id}/logs/${today}`, { status: 'done' }],
  ['DELETE', `/habits/${id}/logs/${daysAgo(1)}`],
  ['DELETE', `/habits/${id}`],
]
const listPaths = [
  '/habits',
  `/habits/today?date=${today}`,
  `/habits/history?date=${today}`,
  `/habits/stats?date=${today}`,
  `/habits/stats/weekday/1?date=${today}`,
  `/habits/calendar?from=${today}&to=${today}`,
  `/jar?date=${today}`,
]

let owner
let stranger
let habit
let depositId
before(async () => {
  await startServer()
  owner = await createUser()
  stranger = await createUser()
  habit = await createHabit(owner.token, { name: 'Prywatny', penaltyAmount: 5, createdDaysAgo: 2 })
  await saveLog(owner.token, habit.id, daysAgo(1), { status: 'missed' })
  const { body } = await request('POST', '/jar/deposits', { token: owner.token, body: { amount: 5, date: today } })
  depositId = body.deposit.id
})
after(stopServer)

describe('without a login', () => {
  const requests = [
    ...listPaths.map((path) => ['GET', path]),
    ...habitRequests(1),
    ['POST', '/habits', BODY],
    ['POST', '/jar/deposits', { amount: 5, date: today }],
    ['DELETE', '/jar/deposits/1'],
    ['GET', '/auth/me'],
    ['PATCH', '/auth/me', { name: 'x' }],
    ['PUT', '/auth/password', {}],
    ['DELETE', '/auth/me', {}],
  ]
  for (const [method, path, body] of requests) {
    it(`401: ${method} ${path.split('?')[0]}`, async () => {
      assert.equal((await request(method, path, { body })).status, 401)
    })
  }
})

describe('data of another user', () => {
  it('cannot be read, changed or deleted: every request answers 404', async () => {
    for (const [method, path, body] of habitRequests(habit.id)) {
      assert.equal((await request(method, path, { token: stranger.token, body })).status, 404, `${method} ${path}`)
    }
    const removed = await request('DELETE', `/jar/deposits/${depositId}`, { token: stranger.token })
    assert.equal(removed.status, 404)
  })

  it('does not appear on any list', async () => {
    for (const path of listPaths) {
      const { status, body } = await request('GET', path, { token: stranger.token })
      assert.equal(status, 200, path)
      assert.equal(JSON.stringify(body).includes('Prywatny'), false, path)
    }
    assert.equal((await request('GET', `/jar?date=${today}`, { token: stranger.token })).body.deposited, 0)
  })

  it('stays unchanged after those attempts', async () => {
    const { token } = owner
    const saved = (await request('GET', `/habits/${habit.id}`, { token })).body.habit
    assert.deepEqual([saved.name, saved.archived, saved.hasLogs], ['Prywatny', false, true])
    assert.equal((await request('GET', `/jar?date=${today}`, { token })).body.deposited, 5)
  })
})
