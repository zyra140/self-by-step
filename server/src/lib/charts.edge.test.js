// Edge-case tests for the chart data functions in lib/charts.js (successSeries, valueSeries,
// weeklyAverages), written by an independent tester from the written specification only.
// Expected values come from the rules, not from running the code.
//
// Calendar used below: 2026-12-12 = Saturday. Mondays: 2026-11-23, 11-30, 12-07.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { successSeries, valueSeries, weeklyAverages } from './charts.js'

// ----- helpers -----

const TODAY = '2026-12-12'
const yesNo = (overrides = {}) => ({
  kind: 'do', targetValue: null, daysPerWeek: 7, createdDate: '2026-01-01', logs: [], lastDate: TODAY, ...overrides,
})
const numeric = (kind, targetValue, overrides = {}) => yesNo({ kind, targetValue, unit: 'ml', ...overrides })
const done = (logDate) => ({ logDate, completed: true, value: null })
const notDone = (logDate) => ({ logDate, completed: false, value: null })
const valued = (logDate, value, completed = true) => ({ logDate, completed, value })
const pick = (points, key) => points.map((p) => p[key])

// ===== successSeries =====

test('successSeries: one point per day from `from` to today inclusive, in order', () => {
  const s = successSeries([yesNo()], '2026-12-06', TODAY)
  assert.deepEqual(pick(s, 'date'), [
    '2026-12-06', '2026-12-07', '2026-12-08', '2026-12-09', '2026-12-10', '2026-12-11', '2026-12-12',
  ])
})

test('successSeries: point shape is exactly { date, active, successful }', () => {
  const s = successSeries([yesNo({ logs: [done(TODAY)] })], TODAY, TODAY)
  assert.deepEqual(s, [{ date: TODAY, active: 1, successful: 1 }])
})

test('successSeries: from === today -> a single point', () => {
  assert.equal(successSeries([yesNo()], TODAY, TODAY).length, 1)
})

test('successSeries: no habits -> every day has active 0 and successful 0', () => {
  const s = successSeries([], '2026-12-10', TODAY)
  assert.deepEqual(s, [
    { date: '2026-12-10', active: 0, successful: 0 },
    { date: '2026-12-11', active: 0, successful: 0 },
    { date: '2026-12-12', active: 0, successful: 0 },
  ])
})

test('successSeries: series crosses a month boundary correctly', () => {
  const s = successSeries([yesNo()], '2026-11-29', '2026-12-02')
  assert.deepEqual(pick(s, 'date'), ['2026-11-29', '2026-11-30', '2026-12-01', '2026-12-02'])
})

test('successSeries: 30-day period -> 30 points', () => {
  const s = successSeries([yesNo()], '2026-11-13', TODAY)
  assert.equal(s.length, 30)
  assert.equal(s[0].date, '2026-11-13')
  assert.equal(s[29].date, TODAY)
})

test('successSeries: yes/no habit - completed=false and no log are both unsuccessful', () => {
  const h = yesNo({ logs: [done('2026-12-10'), notDone('2026-12-11')] })
  const s = successSeries([h], '2026-12-10', TODAY)
  assert.deepEqual(pick(s, 'successful'), [1, 0, 0])
  assert.deepEqual(pick(s, 'active'), [1, 1, 1])
})

test('successSeries: today is counted as it is (success today counts, no special rule)', () => {
  const s = successSeries([yesNo({ logs: [done(TODAY)] }), yesNo()], '2026-12-11', TODAY)
  assert.deepEqual(s, [
    { date: '2026-12-11', active: 2, successful: 0 },
    { date: TODAY, active: 2, successful: 1 },
  ])
})

test('successSeries: numeric do - value >= target succeeds, below fails, null value fails', () => {
  const h = numeric('do', 2000, {
    logs: [valued('2026-12-09', 2000), valued('2026-12-10', 1999), valued('2026-12-11', null), valued(TODAY, 5000)],
  })
  const s = successSeries([h], '2026-12-09', TODAY)
  assert.deepEqual(pick(s, 'successful'), [1, 0, 0, 1])
})

test('successSeries: numeric avoid - value <= target succeeds (incl. 0 and equal), above fails', () => {
  const h = numeric('avoid', 2, {
    logs: [valued('2026-12-09', 0), valued('2026-12-10', 2), valued('2026-12-11', 3)],
  })
  const s = successSeries([h], '2026-12-09', TODAY)
  assert.deepEqual(pick(s, 'successful'), [1, 1, 0, 0])
})

test('successSeries: numeric habit - completed flag is ignored', () => {
  const h = numeric('do', 10, { logs: [valued('2026-12-11', 20, false), valued(TODAY, 5, true)] })
  const s = successSeries([h], '2026-12-11', TODAY)
  assert.deepEqual(pick(s, 'successful'), [1, 0])
})

test('successSeries: numeric avoid with target 0 - value 0 succeeds, no log fails', () => {
  const h = numeric('avoid', 0, { logs: [valued('2026-12-11', 0)] })
  const s = successSeries([h], '2026-12-10', TODAY)
  assert.deepEqual(pick(s, 'successful'), [0, 1, 0])
})

test('successSeries: habit created inside the period is active only from its createdDate', () => {
  const old = yesNo({ logs: [done('2026-12-08'), done('2026-12-10')] })
  const fresh = yesNo({ createdDate: '2026-12-10', logs: [done('2026-12-10'), done('2026-12-11')] })
  const s = successSeries([old, fresh], '2026-12-08', TODAY)
  assert.deepEqual(pick(s, 'active'), [1, 1, 2, 2, 2])
  assert.deepEqual(pick(s, 'successful'), [1, 0, 2, 1, 0])
})

test('successSeries: habit created today -> active only on today', () => {
  const s = successSeries([yesNo({ createdDate: TODAY })], '2026-12-10', TODAY)
  assert.deepEqual(pick(s, 'active'), [0, 0, 1])
})

test('successSeries: a log before createdDate is not counted (habit not active yet)', () => {
  const h = yesNo({ createdDate: '2026-12-11', logs: [done('2026-12-10'), done('2026-12-11')] })
  const s = successSeries([h], '2026-12-10', TODAY)
  assert.deepEqual(s, [
    { date: '2026-12-10', active: 0, successful: 0 },
    { date: '2026-12-11', active: 1, successful: 1 },
    { date: TODAY, active: 1, successful: 0 },
  ])
})

test('successSeries: archived habit counts up to and including lastDate, not after', () => {
  const archived = yesNo({ lastDate: '2026-12-10', logs: [done('2026-12-10'), done('2026-12-11')] })
  const s = successSeries([archived], '2026-12-09', TODAY)
  assert.deepEqual(pick(s, 'active'), [1, 1, 0, 0])
  assert.deepEqual(pick(s, 'successful'), [0, 1, 0, 0])
})

test('successSeries: habit with lastDate before `from` contributes nothing', () => {
  const s = successSeries([yesNo({ lastDate: '2026-12-01', logs: [done('2026-12-11')] })], '2026-12-10', TODAY)
  assert.deepEqual(pick(s, 'active'), [0, 0, 0])
  assert.deepEqual(pick(s, 'successful'), [0, 0, 0])
})

test('successSeries: createdDate === lastDate -> active on exactly one day', () => {
  const h = yesNo({ createdDate: '2026-12-11', lastDate: '2026-12-11', logs: [done('2026-12-11')] })
  const s = successSeries([h], '2026-12-10', TODAY)
  assert.deepEqual(pick(s, 'active'), [0, 1, 0])
  assert.deepEqual(pick(s, 'successful'), [0, 1, 0])
})

test('successSeries: successful never exceeds active (mixed habits)', () => {
  const habits = [
    yesNo({ logs: [done('2026-12-10'), done('2026-12-11'), done(TODAY)] }),
    numeric('do', 8, { createdDate: '2026-12-11', logs: [valued('2026-12-11', 8)] }),
    numeric('avoid', 1, { lastDate: '2026-12-10', logs: [valued('2026-12-10', 0), valued('2026-12-11', 0)] }),
  ]
  const s = successSeries(habits, '2026-12-10', TODAY)
  assert.deepEqual(s, [
    { date: '2026-12-10', active: 2, successful: 2 },
    { date: '2026-12-11', active: 2, successful: 2 },
    { date: TODAY, active: 2, successful: 1 },
  ])
})

test('successSeries: weekly habit (daysPerWeek < 7) is still judged per day', () => {
  const h = yesNo({ daysPerWeek: 3, logs: [done('2026-12-11')] })
  const s = successSeries([h], '2026-12-10', TODAY)
  assert.deepEqual(pick(s, 'successful'), [0, 1, 0])
  assert.deepEqual(pick(s, 'active'), [1, 1, 1])
})

// ===== valueSeries =====

test('valueSeries: starts at `from` when habit was created earlier', () => {
  const h = numeric('do', 2000, { logs: [valued('2026-12-10', 2500)] })
  const s = valueSeries(h, '2026-12-10', TODAY)
  assert.deepEqual(s, [
    { date: '2026-12-10', value: 2500, success: true },
    { date: '2026-12-11', value: null, success: null },
    { date: TODAY, value: null, success: null },
  ])
})

test('valueSeries: starts at createdDate when habit was created after `from`', () => {
  const h = numeric('do', 2000, { createdDate: '2026-12-11', logs: [valued('2026-12-11', 100)] })
  const s = valueSeries(h, '2026-12-06', TODAY)
  assert.deepEqual(s, [
    { date: '2026-12-11', value: 100, success: false },
    { date: TODAY, value: null, success: null },
  ])
})

test('valueSeries: from === createdDate -> starts at that day', () => {
  const h = numeric('do', 1, { createdDate: '2026-12-11' })
  assert.deepEqual(pick(valueSeries(h, '2026-12-11', TODAY), 'date'), ['2026-12-11', TODAY])
})

test('valueSeries: habit created today -> exactly one point', () => {
  const h = numeric('do', 1, { createdDate: TODAY, logs: [valued(TODAY, 1)] })
  assert.deepEqual(valueSeries(h, '2026-12-06', TODAY), [{ date: TODAY, value: 1, success: true }])
})

test('valueSeries: a log before the start is not included', () => {
  const h = numeric('do', 1, { createdDate: '2026-12-11', logs: [valued('2026-12-10', 5), valued(TODAY, 0)] })
  const s = valueSeries(h, '2026-12-06', TODAY)
  assert.deepEqual(s, [
    { date: '2026-12-11', value: null, success: null },
    { date: TODAY, value: 0, success: false },
  ])
})

test('valueSeries: log with null value -> value null and success null (not false)', () => {
  const h = numeric('do', 10, { logs: [valued(TODAY, null, true)] })
  assert.deepEqual(valueSeries(h, TODAY, TODAY), [{ date: TODAY, value: null, success: null }])
})

test('valueSeries: avoid habit - value 0 is a real value (success true), above limit false', () => {
  const h = numeric('avoid', 3, { logs: [valued('2026-12-11', 0), valued(TODAY, 4)] })
  assert.deepEqual(valueSeries(h, '2026-12-11', TODAY), [
    { date: '2026-12-11', value: 0, success: true },
    { date: TODAY, value: 4, success: false },
  ])
})

test('valueSeries: boundary values equal to the target succeed for both kinds', () => {
  const doH = numeric('do', 7.5, { logs: [valued(TODAY, 7.5)] })
  const avoidH = numeric('avoid', 7.5, { logs: [valued(TODAY, 7.5)] })
  assert.equal(valueSeries(doH, TODAY, TODAY)[0].success, true)
  assert.equal(valueSeries(avoidH, TODAY, TODAY)[0].success, true)
})

test('valueSeries: success ignores the completed flag', () => {
  const h = numeric('do', 5, { logs: [valued(TODAY, 6, false)] })
  assert.deepEqual(valueSeries(h, TODAY, TODAY), [{ date: TODAY, value: 6, success: true }])
})

test('valueSeries: 7-day series has 7 points, unlogged days have null value', () => {
  const h = numeric('do', 8, { logs: [valued('2026-12-07', 7), valued('2026-12-09', 9)] })
  const s = valueSeries(h, '2026-12-06', TODAY)
  assert.equal(s.length, 7)
  assert.deepEqual(pick(s, 'value'), [null, 7, null, 9, null, null, null])
  assert.deepEqual(pick(s, 'success'), [null, false, null, true, null, null, null])
})

// ===== weeklyAverages =====

test('weeklyAverages: empty points -> empty array', () => {
  assert.deepEqual(weeklyAverages([], ['value']), [])
})

test('weeklyAverages: groups by Monday; partial first week labeled with its Monday', () => {
  const points = [
    { date: '2026-12-05', value: 1 }, // Sat, week of 11-30
    { date: '2026-12-06', value: 2 }, // Sun, week of 11-30
    { date: '2026-12-07', value: 4 }, // Mon, week of 12-07
  ]
  assert.deepEqual(weeklyAverages(points, ['value']), [
    { date: '2026-11-30', days: 2, value: 1.5 },
    { date: '2026-12-07', days: 1, value: 4 },
  ])
})

test('weeklyAverages: Sunday belongs to the week that started the previous Monday', () => {
  const r = weeklyAverages([{ date: '2026-12-13', value: 3 }], ['value'])
  assert.deepEqual(r, [{ date: '2026-12-07', days: 1, value: 3 }])
})

test('weeklyAverages: null values are skipped in the average and in days', () => {
  const points = [
    { date: '2026-12-07', value: 10 },
    { date: '2026-12-08', value: null },
    { date: '2026-12-09', value: 20 },
  ]
  assert.deepEqual(weeklyAverages(points, ['value']), [{ date: '2026-12-07', days: 2, value: 15 }])
})

test('weeklyAverages: week with only null values -> value null and days 0 (week kept)', () => {
  const points = [
    { date: '2026-11-30', value: 5 },
    { date: '2026-12-07', value: null },
    { date: '2026-12-08', value: null },
  ]
  assert.deepEqual(weeklyAverages(points, ['value']), [
    { date: '2026-11-30', days: 1, value: 5 },
    { date: '2026-12-07', days: 0, value: null },
  ])
})

test('weeklyAverages: zero is a value (not treated as null)', () => {
  const points = [{ date: '2026-12-07', value: 0 }, { date: '2026-12-08', value: 0 }]
  assert.deepEqual(weeklyAverages(points, ['value']), [{ date: '2026-12-07', days: 2, value: 0 }])
})

test('weeklyAverages: average rounded to 1 decimal (1/3 -> 0.3, 2/3 -> 0.7)', () => {
  const a = weeklyAverages([
    { date: '2026-12-07', v: 1 }, { date: '2026-12-08', v: 0 }, { date: '2026-12-09', v: 0 },
  ], ['v'])
  assert.equal(a[0].v, 0.3)
  const b = weeklyAverages([
    { date: '2026-12-07', v: 1 }, { date: '2026-12-08', v: 1 }, { date: '2026-12-09', v: 0 },
  ], ['v'])
  assert.equal(b[0].v, 0.7)
})

test('weeklyAverages: x.x5 rounds via Math.round(x*10)/10 (2.25 -> 2.3, half up)', () => {
  const r = weeklyAverages([{ date: '2026-12-07', v: 2 }, { date: '2026-12-08', v: 2.5 }], ['v'])
  assert.equal(r[0].v, Math.round(2.25 * 10) / 10)
  assert.equal(r[0].v, 2.3)
})

test('weeklyAverages: multiple keys; days counts non-null keys[0] only; other fields dropped', () => {
  const points = [
    { date: '2026-12-07', active: 2, successful: 1, extra: 'x' },
    { date: '2026-12-08', active: 3, successful: 3, extra: 'y' },
    { date: '2026-12-09', active: 3, successful: 2, extra: 'z' },
  ]
  assert.deepEqual(weeklyAverages(points, ['successful', 'active']), [
    { date: '2026-12-07', days: 3, successful: 2, active: 2.7 },
  ])
})

test('weeklyAverages: days uses keys[0] even when the second key is null', () => {
  const points = [
    { date: '2026-12-07', a: 1, b: null },
    { date: '2026-12-08', a: null, b: 4 },
    { date: '2026-12-09', a: 3, b: null },
  ]
  assert.deepEqual(weeklyAverages(points, ['a', 'b']), [{ date: '2026-12-07', days: 2, a: 2, b: 4 }])
})

test('weeklyAverages: output keeps the order of first appearance of weeks', () => {
  const points = [
    { date: '2026-11-23', value: 1 },
    { date: '2026-11-30', value: 2 },
    { date: '2026-12-07', value: 3 },
    { date: '2026-12-12', value: 5 },
  ]
  const r = weeklyAverages(points, ['value'])
  assert.deepEqual(pick(r, 'date'), ['2026-11-23', '2026-11-30', '2026-12-07'])
  assert.equal(r[2].value, 4)
})

test('weeklyAverages: week spanning a month/year boundary uses the right Monday', () => {
  // 2027-01-01 is a Friday; its Monday is 2026-12-28.
  const r = weeklyAverages([{ date: '2026-12-31', v: 1 }, { date: '2027-01-03', v: 3 }], ['v'])
  assert.deepEqual(r, [{ date: '2026-12-28', days: 2, v: 2 }])
})

test('weeklyAverages: composes with successSeries (whole series -> weekly)', () => {
  const h = yesNo({ logs: [done('2026-12-05'), done('2026-12-07'), done('2026-12-08')] })
  const s = successSeries([h], '2026-12-05', TODAY)
  assert.deepEqual(weeklyAverages(s, ['successful', 'active']), [
    { date: '2026-11-30', days: 2, successful: 0.5, active: 1 },
    { date: '2026-12-07', days: 6, successful: 0.3, active: 1 },
  ])
})

test('weeklyAverages: composes with valueSeries (no-value week -> null, days 0)', () => {
  const h = numeric('do', 2000, { createdDate: '2026-11-28', logs: [valued('2026-11-28', 1000), valued('2026-11-29', 2001)] })
  const s = valueSeries(h, '2026-11-01', TODAY)
  assert.deepEqual(weeklyAverages(s, ['value']), [
    { date: '2026-11-23', days: 2, value: 1500.5 },
    { date: '2026-11-30', days: 0, value: null },
    { date: '2026-12-07', days: 0, value: null },
  ])
})
