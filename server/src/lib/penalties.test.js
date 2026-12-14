// Unit tests for the money jar penalties (step 10b). Run: npm test (in server/).
// Calendar: 2026-12-12 is a Saturday; Mondays: 11-23, 11-30, 12-07, 12-14.
import assert from 'node:assert/strict'
import { describe, test } from 'node:test'
import { jarBalance, penalties } from './streaks.js'

const TODAY = '2026-12-12' // Saturday, edit window: 12-06 .. 12-12

const done = (...dates) => dates.map((logDate) => ({ logDate, completed: true, value: null }))
const skipped = (...dates) => dates.map((logDate) => ({ logDate, completed: false, value: null, skipped: true }))

const daily = (extra = {}) => ({
  kind: 'do', targetValue: null, daysPerWeek: 7, createdDate: '2026-12-01', penaltyAmount: 10, ...extra,
})

describe('penalties: daily habits', () => {
  test('no penalty amount = null', () => {
    assert.equal(penalties(daily({ penaltyAmount: null }), [], TODAY), null)
  })

  test('every unsuccessful day before today costs the penalty; today is not settled', () => {
    // created 12-08, today 12-12: days 08, 09, 10, 11 are settled; 09 and 11 were done
    const result = penalties(daily({ createdDate: '2026-12-08' }), done('2026-12-09', '2026-12-11'), TODAY)
    assert.deepEqual(result.periods.map((p) => p.start), ['2026-12-08', '2026-12-10'])
    assert.equal(result.due + result.pending, 20)
  })

  test('days outside the 7-day edit window are final, the others pending', () => {
    // created 12-01, nothing done: 12-01..12-05 final (5 days), 12-06..12-11 pending (6 days)
    const result = penalties(daily(), [], TODAY)
    assert.equal(result.due, 50)
    assert.equal(result.pending, 60)
  })

  test('numeric habit: a day over the limit costs the penalty', () => {
    const coffee = daily({ kind: 'avoid', targetValue: 2, createdDate: '2026-12-10' })
    const logs = [
      { logDate: '2026-12-10', completed: true, value: 3 },
      { logDate: '2026-12-11', completed: true, value: 1 },
    ]
    assert.equal(penalties(coffee, logs, TODAY).pending, 10)
  })

  test('archived habit: days from the archive day on are not settled', () => {
    const result = penalties(daily({ createdDate: '2026-12-08' }), [], TODAY, '2026-12-10')
    assert.equal(result.periods.length, 2) // 12-08 and 12-09
  })
})

describe('penalties: weekly habits', () => {
  const gym = (extra = {}) => daily({ daysPerWeek: 4, createdDate: '2026-11-23', ...extra })

  test('missed days of a finished week cost the penalty each', () => {
    // week 11-23: 3 of 4 done -> 1 missed; week 11-30: 4 of 4 -> nothing; current week not settled
    const logs = done('2026-11-23', '2026-11-24', '2026-11-25', '2026-11-30', '2026-12-01', '2026-12-02', '2026-12-03')
    const result = penalties(gym(), logs, TODAY)
    assert.deepEqual(result.periods, [{ start: '2026-11-23', end: '2026-11-29', missed: 1, amount: 10, final: true }])
    assert.equal(result.due, 10)
  })

  test('the current week is not settled even if it surely failed', () => {
    assert.equal(penalties(gym({ createdDate: '2026-12-07' }), [], TODAY).periods.length, 0)
  })

  test('skips cost nothing but do not count as success', () => {
    // week 11-30: 2 done, 3 skipped -> 2 missed (Sunday 12-06 is still editable, so pending)
    const logs = [...done('2026-11-30', '2026-12-01'), ...skipped('2026-12-02', '2026-12-03', '2026-12-04')]
    const result = penalties(gym({ createdDate: '2026-11-30' }), logs, TODAY)
    assert.equal(result.pending, 20)
  })

  test('a partial first week is not settled', () => {
    // created on Wednesday 11-25: week 11-23 skipped; week 11-30 (nothing done) -> 4 missed, pending
    const result = penalties(gym({ createdDate: '2026-11-25' }), [], TODAY)
    assert.deepEqual(result.periods.map((p) => p.start), ['2026-11-30'])
    assert.equal(result.pending, 40)
  })

  test('a week ending inside the edit window is pending', () => {
    // today Tuesday 12-15: week 12-07..12-13 ended, but 12-13 is still editable
    const result = penalties(gym({ createdDate: '2026-12-07' }), done('2026-12-08'), '2026-12-15')
    assert.equal(result.due, 0)
    assert.equal(result.pending, 30)
  })
})

describe('jarBalance', () => {
  test('to deposit = final penalties minus deposits', () => {
    assert.deepEqual(jarBalance(50, 20, 30), { toDeposit: 20, mayCost: 20, deposited: 30 })
  })

  test('deposits above the final penalties cover pending ones first', () => {
    assert.deepEqual(jarBalance(50, 20, 60), { toDeposit: 0, mayCost: 10, deposited: 60 })
  })

  test('never negative', () => {
    assert.deepEqual(jarBalance(0, 0, 100), { toDeposit: 0, mayCost: 0, deposited: 100 })
  })
})
