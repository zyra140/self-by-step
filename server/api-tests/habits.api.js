// API tests: habits, logs and the screens calculated from them (routes/habits.js).
import assert from 'node:assert/strict'
import { after, before, describe, it } from 'node:test'
import {
  addDays, createHabit, createUser, dateInTimeZone, daysAgo, markWeekMissed, request, saveLog, startServer, stopServer,
  today,
} from './helpers.js'
import { pool } from '../src/db/pool.js'

before(startServer)
after(stopServer)

const NUMERIC = { name: 'Woda', kind: 'do', unit: 'ml', targetValue: 2000 }

describe('habits', () => {
  it('creates, reads, changes and deletes a habit', async () => {
    const { token } = await createUser()
    const habit = await createHabit(token, { ...NUMERIC, name: '  Woda ', icon: '💧', color: 'blue' })
    assert.deepEqual([habit.name, habit.targetValue, habit.daysPerWeek, habit.createdDate], ['Woda', 2000, 7, today])

    const changed = await request('PUT', `/habits/${habit.id}`, { token, body: { ...NUMERIC, targetValue: 1500 } })
    assert.equal(changed.body.habit.targetValue, 1500)
    assert.equal((await request('DELETE', `/habits/${habit.id}`, { token })).status, 204)
    assert.equal((await request('GET', `/habits/${habit.id}`, { token })).status, 404)
  })

  it('two active habits cannot have the same name, an archived one does not count', async () => {
    const { token } = await createUser()
    const water = await createHabit(token, { name: 'Woda' })
    const add = (name) => request('POST', '/habits', { token, body: { name, kind: 'do' } })
    assert.equal((await add(' woda ')).status, 409) // letter case and spaces do not matter
    const tea = await createHabit(token, { name: 'Herbata' })
    const rename = await request('PUT', `/habits/${tea.id}`, { token, body: { name: 'WODA', kind: 'do' } })
    assert.equal(rename.status, 409)
    // the habit may keep its own name, e.g. when only its icon changes
    const same = await request('PUT', `/habits/${water.id}`, { token, body: { name: 'Woda', kind: 'do', icon: '💧' } })
    assert.equal(same.status, 200)
    // archived: the name is free again; restoring the old habit is then blocked
    await request('PUT', `/habits/${water.id}`, { token, body: { name: 'Woda', kind: 'do', archived: true } })
    assert.equal((await add('Woda')).status, 201)
    const restore = await request('PUT', `/habits/${water.id}`, { token, body: { name: 'Woda', kind: 'do', archived: false } })
    assert.equal(restore.status, 409)
  })

  it('"replace" keeps the name of the habit it replaces', async () => {
    const { token } = await createUser()
    const habit = await createHabit(token, { name: 'Woda', createdDaysAgo: 2 })
    await saveLog(token, habit.id, daysAgo(1))
    const replaced = await request('POST', `/habits/${habit.id}/replace`, { token, body: { name: 'Woda', kind: 'avoid' } })
    assert.equal(replaced.status, 201)
  })

  const invalid = {
    'no name': { name: ' ' },
    'name too long': { name: 'x'.repeat(41) },
    'unknown kind': { kind: 'other' },
    '0 days a week': { daysPerWeek: 0 },
    '8 days a week': { daysPerWeek: 8 },
    'part of a day': { daysPerWeek: 2.5 },
    'target without a unit': { targetValue: 5 },
    'target 0': { targetValue: 0, unit: 'ml' },
    'target too big': { targetValue: 1_000_001, unit: 'ml' },
    'target as text': { targetValue: '5', unit: 'ml' },
    'unit without a letter': { targetValue: 5, unit: '1212' },
    'penalty with grosze': { penaltyAmount: 1.5 },
    'icon not on the list': { icon: 'x' },
    'color not on the list': { color: 'black' },
  }
  for (const [name, fields] of Object.entries(invalid)) {
    it(`rejects: ${name}`, async () => {
      const { token } = await createUser()
      const { status, body } = await request('POST', '/habits', { token, body: { name: 'Nawyk', kind: 'do', ...fields } })
      assert.equal(status, 400)
      assert.equal(typeof body.error, 'string')
    })
  }

  it('locks the rules after the first log, but not the name and the unit', async () => {
    const { token } = await createUser()
    const habit = await createHabit(token, NUMERIC)
    await saveLog(token, habit.id, today, { value: 500 })
    const put = (fields) => request('PUT', `/habits/${habit.id}`, { token, body: { ...NUMERIC, ...fields } })
    for (const rule of [{ kind: 'avoid' }, { daysPerWeek: 5 }, { targetValue: 100 }, { penaltyAmount: 5 }]) {
      assert.equal((await put(rule)).status, 409)
    }
    assert.equal((await put({ name: 'Picie wody', unit: 'mililitry' })).status, 200)
  })

  it('"replace" archives the old habit with its history and adds a new one', async () => {
    const { token } = await createUser()
    const old = await createHabit(token, NUMERIC)
    await saveLog(token, old.id, today, { value: 500 })
    const body = { ...NUMERIC, targetValue: 2500 }
    assert.equal((await request('POST', `/habits/${old.id}/replace`, { token, body })).status, 201)

    const { habits } = (await request('GET', '/habits', { token })).body
    assert.deepEqual(habits.map((habit) => [habit.targetValue, habit.archived]), [[2000, true], [2500, false]])
    assert.equal((await request('GET', `/habits/${old.id}`, { token })).body.habit.hasLogs, true)
  })

  it('an archived habit disappears from Today and comes back when restored', async () => {
    const { token } = await createUser()
    const habit = await createHabit(token)
    const setArchived = (archived) =>
      request('PUT', `/habits/${habit.id}`, { token, body: { name: 'Nawyk', kind: 'do', archived } })
    const countToday = async () => (await request('GET', `/habits/today?date=${today}`, { token })).body.habits.length
    assert.equal((await setArchived(true)).body.habit.archivedDate, today)
    assert.equal(await countToday(), 0)
    assert.equal((await setArchived(false)).body.habit.archivedDate, null)
    assert.equal(await countToday(), 1)
  })

  it('the days spent in the archive are not failures', async () => {
    const { token } = await createUser()
    const fields = { name: 'Nawyk', kind: 'do', penaltyAmount: 5 }
    const habit = await createHabit(token, { ...fields, createdDaysAgo: 5 })
    for (const day of [5, 4]) await saveLog(token, habit.id, daysAgo(day), { status: 'done' })
    await request('PUT', `/habits/${habit.id}`, { token, body: { ...fields, archived: true } })
    await pool.query('UPDATE habits SET archived_at = archived_at - make_interval(days => 3) WHERE id = $1', [habit.id])
    await request('PUT', `/habits/${habit.id}`, { token, body: { ...fields, archived: false } })
    const { habits } = (await request('GET', `/jar?date=${today}`, { token })).body
    assert.equal(habits[0].missed, 0)
    assert.equal((await request('GET', `/habits/history?date=${daysAgo(2)}`, { token })).body.habits[0].log.skipped, true)
  })

  it('answers 404 for an id that cannot exist', async () => {
    const { token } = await createUser()
    for (const id of ['abc', '0', '-1', '1.5', '99999999999']) {
      assert.equal((await request('GET', `/habits/${id}`, { token })).status, 404, id)
    }
  })
})

describe('logs', () => {
  it('saves one log per day: the next one replaces it', async () => {
    const { token } = await createUser()
    const habit = await createHabit(token)
    const states = { done: [true, false], missed: [false, false] }
    for (const [status, [completed, skipped]] of Object.entries(states)) {
      const { log } = (await saveLog(token, habit.id, today, { status })).body
      assert.deepEqual(log, { logDate: today, completed, value: null, skipped })
    }
    assert.equal((await request('DELETE', `/habits/${habit.id}/logs/${today}`, { token })).status, 204)
    assert.equal((await request('GET', `/habits/${habit.id}`, { token })).body.habit.hasLogs, false)
  })

  it('accepts only today and the 6 days before', async () => {
    const { token } = await createUser()
    const habit = await createHabit(token, { createdDaysAgo: 30 })
    const expected = [[daysAgo(-1), 400], [today, 200], [daysAgo(6), 200], [daysAgo(7), 400]]
    for (const [date, status] of expected) {
      assert.equal((await saveLog(token, habit.id, date)).status, status, `save ${date}`)
      const removed = await request('DELETE', `/habits/${habit.id}/logs/${date}`, { token })
      assert.equal(removed.status, status === 200 ? 204 : 400, `delete ${date}`)
    }
  })

  it('rejects dates that do not exist and days before the habit was added', async () => {
    const { token } = await createUser()
    const habit = await createHabit(token, { createdDaysAgo: 2 })
    assert.equal((await saveLog(token, habit.id, '2026-02-30')).status, 400)
    assert.equal((await saveLog(token, habit.id, 'yesterday')).status, 400)
    assert.equal((await saveLog(token, habit.id, daysAgo(2))).status, 200)
    assert.equal((await saveLog(token, habit.id, daysAgo(3))).status, 400)
  })

  it('takes "today" from the time zone of the user', async () => {
    // The clocks of these two zones are 25 hours apart, so the calendar day is always different.
    const { token } = await createUser()
    const habit = await createHabit(token, { createdDaysAgo: 5 })
    const date = dateInTimeZone('Pacific/Kiritimati', new Date())
    const save = (timeZone) => request('PUT', `/habits/${habit.id}/logs/${date}`, { token, timeZone })
    assert.equal((await save('Pacific/Kiritimati')).status, 200)
    assert.equal((await save('Pacific/Pago_Pago')).status, 400)
  })

  it('checks the value of a numeric habit', async () => {
    const { token } = await createUser()
    const habit = await createHabit(token, NUMERIC)
    for (const value of [-1, 1_000_001, '5', null, undefined]) {
      assert.equal((await saveLog(token, habit.id, today, { value })).status, 400, String(value))
    }
    assert.equal((await saveLog(token, habit.id, today, { value: 0.5 })).body.log.value, 0.5)
  })

  it('does not let a daily habit be skipped', async () => {
    const { token } = await createUser()
    const habit = await createHabit(token)
    assert.equal((await saveLog(token, habit.id, today, { status: 'skipped' })).status, 400)
  })

  // Four days of one week that can be changed. The 7-day window covers parts of two weeks;
  // one of them always has at least 4 days in the window.
  const weekday = (new Date(`${today}T00:00:00Z`).getUTCDay() + 6) % 7 // 0 = Monday
  const newest = weekday >= 3 ? today : daysAgo(weekday + 1) // today or the last Sunday
  const days = [0, 1, 2, 3].map((index) => addDays(newest, -index))

  it('allows at most 7 - days_per_week skips in a week', async () => {
    const { token } = await createUser()
    const habit = await createHabit(token, { daysPerWeek: 4, createdDaysAgo: 30 })
    await markWeekMissed(habit.id, newest) // otherwise unmarked days would use the free days
    const statuses = []
    for (const day of days) statuses.push((await saveLog(token, habit.id, day, { status: 'skipped' })).status)
    assert.deepEqual(statuses, [200, 200, 200, 409])
    // a day already skipped can be saved again
    assert.equal((await saveLog(token, habit.id, days[0], { status: 'skipped' })).status, 200)
  })

  it('overview: the status of each day, only for the habits of the logged-in user', async () => {
    const { token } = await createUser()
    const habit = await createHabit(token, { createdDaysAgo: 30 })
    await saveLog(token, habit.id, daysAgo(2), { status: 'done' })
    const path = `/habits/overview?from=${daysAgo(2)}&to=${today}`
    const { habits } = (await request('GET', path, { token })).body
    assert.deepEqual(habits.map((item) => item.statuses), [
      { [daysAgo(2)]: 'done', [daysAgo(1)]: 'failed', [today]: 'open' },
    ])
    const other = await createUser()
    assert.deepEqual((await request('GET', path, { token: other.token })).body.habits, [])
  })

  it('days left unmarked use the free days of the week', async () => {
    const { token } = await createUser()
    const habit = await createHabit(token, { daysPerWeek: 6, createdDaysAgo: 30 }) // 1 free day a week
    await markWeekMissed(habit.id, newest)
    const [third, second, first] = days
    for (const day of [first, second]) await request('DELETE', `/habits/${habit.id}/logs/${day}`, { token })
    const load = async (date) => (await request('GET', `/habits/history?date=${date}`, { token })).body.habits[0].log
    assert.deepEqual([(await load(first)).skipped, (await load(first)).auto], [true, true]) // a rest day
    assert.deepEqual([(await load(second)).skipped, (await load(second)).auto], [false, true]) // failed
    assert.equal((await saveLog(token, habit.id, third, { status: 'skipped' })).status, 409)
    await saveLog(token, habit.id, first, { status: 'done' }) // now the second day takes the free day
    assert.equal((await load(second)).skipped, true)
  })

  it('keeps the skip limit when two days are skipped at the same moment', async () => {
    const { token } = await createUser()
    for (let round = 0; round < 10; round++) {
      const habit = await createHabit(token, { daysPerWeek: 6, createdDaysAgo: 30 })
      await markWeekMissed(habit.id, newest)
      const answers = await Promise.all(days.map((day) => saveLog(token, habit.id, day, { status: 'skipped' })))
      assert.deepEqual(answers.map((answer) => answer.status).sort(), [200, 409, 409, 409])
    }
  })
})

describe('screens', () => {
  // A daily habit added 3 days ago: done, done, not done, and no log today.
  async function userWithHistory() {
    const { token } = await createUser()
    const habit = await createHabit(token, { createdDaysAgo: 3 })
    await saveLog(token, habit.id, daysAgo(3), { status: 'done' })
    await saveLog(token, habit.id, daysAgo(2), { status: 'done' })
    await saveLog(token, habit.id, daysAgo(1), { status: 'missed' })
    return { token, habit }
  }

  it('Today: log, success and streak', async () => {
    const { token, habit } = await userWithHistory()
    const load = async () => (await request('GET', `/habits/today?date=${today}`, { token })).body
    let body = await load()
    assert.deepEqual([body.habits[0].log, body.habits[0].success, body.habits[0].streak.count], [null, false, 0])
    assert.deepEqual(body.missingDays, [])
    await saveLog(token, habit.id, today, { status: 'done' })
    body = await load()
    assert.deepEqual([body.habits[0].success, body.habits[0].streak.count], [true, 1])
  })

  it('Today: lists earlier days without any marks', async () => {
    const { token } = await createUser()
    const habit = await createHabit(token, { createdDaysAgo: 3 })
    await saveLog(token, habit.id, daysAgo(2))
    // 3 days ago = the day the habit was added: a rest day, so nothing to fill in
    const { missingDays } = (await request('GET', `/habits/today?date=${today}`, { token })).body
    assert.deepEqual(missingDays, [{ date: daysAgo(1), count: 1 }])
  })

  it('Statistics: completion rate and record', async () => {
    const { token } = await userWithHistory()
    const { body } = await request('GET', `/habits/stats?date=${today}&days=7`, { token })
    assert.equal(body.summary.rate, 67) // 2 of 3 days; today does not count yet
    assert.equal(body.habits[0].longestStreak.count, 2)
    assert.equal(body.penalties, null)
  })

  it('Statistics: the status of every habit on every day for the day preview', async () => {
    const { token, habit } = await userWithHistory()
    const { body } = await request('GET', `/habits/stats?date=${today}&days=7`, { token })
    const [preview] = body.chart.days
    assert.equal(preview.id, habit.id)
    assert.deepEqual(
      [preview.statuses[daysAgo(2)], preview.statuses[daysAgo(1)], preview.statuses[today]],
      ['done', 'failed', 'open'],
    )
    const all = await request('GET', `/habits/stats?date=${today}&days=all`, { token })
    assert.equal(all.body.chart.days, null) // weeks: no day preview
  })

  it('habit details: the same numbers as in Statistics', async () => {
    const { token, habit } = await userWithHistory()
    const { body } = await request('GET', `/habits/${habit.id}/details?date=${today}`, { token })
    assert.deepEqual([body.rate.all.percent, body.longestStreak.count, body.average], [67, 2, null])
  })

  it('History: one day and whether it can be changed', async () => {
    const { token } = await userWithHistory()
    const load = async (date) => (await request('GET', `/habits/history?date=${date}`, { token })).body
    const day = await load(daysAgo(2))
    assert.deepEqual([day.editable, day.habits.length, day.habits[0].success], [true, 1, true])
    const oldDay = await load(daysAgo(10)) // before the habit was added
    assert.deepEqual([oldDay.editable, oldDay.habits.length], [false, 0])
  })

  it('a new user without habits gets empty screens, not errors', async () => {
    const { token } = await createUser()
    const paths = [`/habits/today?date=${today}`, `/habits/stats?date=${today}&days=all`, `/habits/history?date=${today}`]
    for (const path of paths) {
      const { status, body } = await request('GET', path, { token })
      assert.equal(status, 200, path)
      assert.deepEqual(body.habits, [], path)
    }
  })

  it('rejects wrong query parameters', async () => {
    const { token } = await createUser()
    const paths = [
      '/habits/today',
      '/habits/today?date=2026-13-01',
      '/habits/today?date=0000-01-01', // there is no year 0 in the database
      `/habits/stats?date=${today}&days=8`,
      `/habits/stats/weekday/8?date=${today}`,
      `/habits/history?date=${daysAgo(-1)}`,
      '/habits/calendar?from=x&to=y',
      '/habits/overview?from=x&to=y',
      `/habits/calendar?from=${today}&to=${daysAgo(1)}`,
      `/habits/calendar?from=${daysAgo(371)}&to=${today}`,
    ]
    for (const path of paths) assert.equal((await request('GET', path, { token })).status, 400, path)
  })
})
