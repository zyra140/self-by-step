// API tests: money jar (routes/jar.js).
import assert from 'node:assert/strict'
import { after, before, describe, it } from 'node:test'
import { createHabit, createUser, daysAgo, request, saveLog, startServer, stopServer, today } from './helpers.js'

before(startServer)
after(stopServer)

const jar = async (token) => (await request('GET', `/jar?date=${today}`, { token })).body
const deposit = (token, amount, date = today) => request('POST', '/jar/deposits', { token, body: { amount, date } })

// A daily habit with a 5 zł penalty added 3 days ago: no log, not done, not done, and no log today.
async function userWithPenalties() {
  const { token } = await createUser()
  const habit = await createHabit(token, { penaltyAmount: 5, createdDaysAgo: 3 })
  await saveLog(token, habit.id, daysAgo(2), { status: 'missed' })
  await saveLog(token, habit.id, daysAgo(1), { status: 'missed' })
  return { token, habit }
}

describe('money jar', () => {
  it('is off when no habit has a penalty', async () => {
    const { token } = await createUser()
    await createHabit(token)
    assert.equal((await jar(token)).enabled, false)
  })

  it('charges failed days, also corrected ones disappear', async () => {
    const { token, habit } = await userWithPenalties()
    let state = await jar(token)
    assert.deepEqual([state.toDeposit, state.deposited], [10, 0])
    await saveLog(token, habit.id, daysAgo(1), { status: 'done' }) // corrected: no penalty
    state = await jar(token)
    assert.deepEqual([state.toDeposit, state.habits[0].missed], [5, 1])
  })

  it('charges unmarked days as failed, except the day the habit was added', async () => {
    const { token } = await createUser()
    await createHabit(token, { penaltyAmount: 5, createdDaysAgo: 8 })
    const state = await jar(token)
    assert.equal(state.toDeposit, 35) // 8 past days without the first one = 7 x 5 zł
    assert.equal(state.days.at(-1).date, daysAgo(1))
  })

  it('takes at most the amount that is due and lets a deposit be removed', async () => {
    const { token } = await userWithPenalties()
    assert.equal((await deposit(token, 11)).status, 409)
    const paid = await deposit(token, 10)
    assert.equal(paid.status, 201)
    assert.equal((await deposit(token, 1)).status, 409)
    const state = await jar(token)
    assert.deepEqual([state.toDeposit, state.deposited], [0, 10])
    assert.deepEqual(state.days.map((day) => [day.date, day.total, day.left]), [[daysAgo(2), 5, 0], [daysAgo(1), 5, 0]])
    assert.equal((await request('DELETE', `/jar/deposits/${paid.body.deposit.id}`, { token })).status, 204)
    assert.equal((await jar(token)).toDeposit, 10)
  })

  it('does not take the same penalty twice when two devices pay at the same moment', async () => {
    // Repeated, because a single pair of requests could be handled one after the other by chance.
    for (let round = 0; round < 10; round++) {
      const { token } = await userWithPenalties()
      const answers = await Promise.all([deposit(token, 10), deposit(token, 10), deposit(token, 10)])
      assert.deepEqual(answers.map((answer) => answer.status).sort(), [201, 409, 409])
    }
  })

  it('rejects wrong amounts, dates and ids', async () => {
    const { token } = await userWithPenalties()
    for (const amount of [0, -5, 1.5, '5', null, 100_001]) {
      assert.equal((await deposit(token, amount)).status, 400, String(amount))
    }
    assert.equal((await deposit(token, 5, 'today')).status, 400)
    for (const id of ['abc', '0', '99999999999']) {
      assert.equal((await request('DELETE', `/jar/deposits/${id}`, { token })).status, 404, id)
    }
  })
})
