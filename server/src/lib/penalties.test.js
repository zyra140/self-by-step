// Unit tests for the money jar penalties (step 10b). Run: npm test (in server/).
import assert from 'node:assert/strict'
import { describe, test } from 'node:test'
import { jarBalance, penalties, penaltyDays, withAutoMarks } from './streaks.js'

const TODAY = '2026-12-12' // Saturday

const done = (...dates) => dates.map((logDate) => ({ logDate, completed: true, value: null }))
const failed = (...dates) => dates.map((logDate) => ({ logDate, completed: false, value: null }))
const skipped = (...dates) => dates.map((logDate) => ({ logDate, completed: false, value: null, skipped: true }))

const daily = (extra = {}) => ({
  kind: 'do', targetValue: null, daysPerWeek: 7, createdDate: '2026-12-01', penaltyAmount: 10, ...extra,
})

describe('penalties', () => {
  const gym = daily({ daysPerWeek: 4 })

  test('no penalty amount = null', () => {
    assert.equal(penalties(daily({ penaltyAmount: null }), failed('2026-12-02'), TODAY), null)
  })

  test('every day marked as not done costs the penalty, also today', () => {
    const logs = [...done('2026-12-09'), ...failed(TODAY, '2026-12-10')]
    assert.deepEqual(penalties(daily(), logs, TODAY), { total: 20, days: ['2026-12-10', TODAY] })
  })

  test('unmarked days: a failed one costs the penalty, a rest day does not', () => {
    const habit = daily({ createdDate: '2026-12-09' }) // 12-09 = the day it was added, 12-10 and 12-11 failed
    assert.deepEqual(penalties(habit, withAutoMarks(habit, [], TODAY), TODAY).days, ['2026-12-10', '2026-12-11'])
    // 4x a week, week 11-30..12-06 with 3 workouts and 4 unmarked days: 3 rest days, 1 penalty
    const weekly = { ...gym, createdDate: '2026-11-23' } // the first week never fails by itself
    const marks = withAutoMarks(weekly, done('2026-11-30', '2026-12-02', '2026-12-04'), '2026-12-07')
    assert.deepEqual(penalties(weekly, marks, '2026-12-07').days, ['2026-12-06'])
  })

  test('skipped days cost nothing', () => {
    const logs = [...skipped('2026-12-08', '2026-12-09'), ...failed('2026-12-10')]
    assert.deepEqual(penalties(gym, logs, TODAY).days, ['2026-12-10'])
  })

  test('weekly habit: a failed day costs the penalty even when the weekly goal is reached', () => {
    const logs = [...done('2026-11-30', '2026-12-01', '2026-12-02', '2026-12-03'), ...failed('2026-12-04')]
    assert.equal(penalties(gym, logs, TODAY).total, 10)
  })

  test('a failed day in a partial first week counts too', () => {
    assert.equal(penalties(daily({ daysPerWeek: 4, createdDate: '2026-12-10' }), failed('2026-12-10'), TODAY).total, 10)
  })

  test('numeric limit: a day over the limit costs the penalty, also today', () => {
    const coffee = daily({ kind: 'avoid', targetValue: 2 })
    const log = (logDate, value) => ({ logDate, completed: true, value })
    const logs = [log('2026-12-10', 3), log('2026-12-11', 2), log(TODAY, 4)]
    assert.deepEqual(penalties(coffee, logs, TODAY).days, ['2026-12-10', TODAY])
  })

  test('numeric target: a value below it counts from the next day, because today it may still grow', () => {
    const water = daily({ targetValue: 2000 })
    const logs = [{ logDate: '2026-12-11', completed: true, value: 500 }, { logDate: TODAY, completed: true, value: 500 }]
    assert.deepEqual(penalties(water, logs, TODAY).days, ['2026-12-11'])
  })

  test('archived habit: days from the archive day on are not charged', () => {
    const habit = daily({ archived: true })
    assert.deepEqual(penalties(habit, failed('2026-12-09', '2026-12-10'), TODAY, '2026-12-10').days, ['2026-12-09'])
  })

  test('logs after "today" are ignored', () => {
    assert.equal(penalties(daily(), failed('2026-12-13'), TODAY).total, 0)
  })
})

describe('jarBalance', () => {
  test('to deposit = penalties minus deposits', () => {
    assert.deepEqual(jarBalance(50, 30), { toDeposit: 20, deposited: 30 })
  })

  test('never negative', () => {
    assert.deepEqual(jarBalance(0, 100), { toDeposit: 0, deposited: 100 })
  })
})

describe('penaltyDays', () => {
  const habits = [
    { id: 1, name: 'Siłownia', penaltyAmount: 10, days: ['2026-12-08', '2026-12-10'] },
    { id: 2, name: 'Bez słodyczy', penaltyAmount: 5, days: ['2026-12-10', '2026-12-09'] },
  ]
  const left = (deposited) => penaltyDays(habits, deposited).map((day) => day.left)

  test('adds up the habits of each day, oldest first', () => {
    assert.deepEqual(penaltyDays(habits, 0).map(({ date, total }) => [date, total]), [
      ['2026-12-08', 10], ['2026-12-09', 5], ['2026-12-10', 15],
    ])
    assert.deepEqual(penaltyDays(habits, 0)[2].habits.map((habit) => habit.name), ['Siłownia', 'Bez słodyczy'])
  })

  test('deposits pay for the oldest days first, also a part of a day', () => {
    assert.deepEqual(left(0), [10, 5, 15])
    assert.deepEqual(left(12), [0, 3, 15])
    assert.deepEqual(left(30), [0, 0, 0])
    assert.deepEqual(left(100), [0, 0, 0]) // more than the penalties (a failure corrected after paying)
  })

  test('what is left on the days is equal to the amount to deposit', () => {
    for (const deposited of [0, 7, 12, 30, 100]) {
      assert.equal(left(deposited).reduce((sum, value) => sum + value, 0), jarBalance(30, deposited).toDeposit)
    }
  })
})
