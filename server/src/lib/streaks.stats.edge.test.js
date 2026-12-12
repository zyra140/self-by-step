// Edge-case tests for the statistics functions in lib/streaks.js (completionRate, averageValue,
// longestStreak), written by an independent tester from the written specification only.
// Expected values come from the rules, not from running the code.
//
// Calendar used below: 2026-12-12 = Saturday. Mondays: 2026-11-16, 11-23, 11-30, 12-07, 12-14.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { addDays, completionRate, averageValue, longestStreak, currentStreak } from './streaks.js'

// ----- helpers -----

const TODAY = '2026-12-12'
const yesNo = (overrides = {}) => ({ kind: 'do', targetValue: null, daysPerWeek: 7, createdDate: '2026-01-01', ...overrides })
const numeric = (kind, targetValue, overrides = {}) => ({ kind, targetValue, daysPerWeek: 7, createdDate: '2026-01-01', unit: 'ml', ...overrides })
const done = (logDate) => ({ logDate, completed: true, value: null })
const notDone = (logDate) => ({ logDate, completed: false, value: null })
const valued = (logDate, value, completed = true) => ({ logDate, completed, value })
// All days from `from` to `to` (inclusive) as successful yes/no logs.
function range(from, to) {
  const logs = []
  for (let d = from; d <= to; d = addDays(d, 1)) logs.push(done(d))
  return logs
}

// ===== completionRate: counted days =====

test('rate: daily habit, all days done incl. today -> 7/7, 100%', () => {
  const r = completionRate(yesNo({ createdDate: '2026-12-06' }), range('2026-12-06', TODAY), null, TODAY)
  assert.deepEqual(r, { successfulDays: 7, countedDays: 7, expectedDays: 7, percent: 100 })
})

test('rate: today without a log is excluded from counted days (does not lower the rate)', () => {
  const r = completionRate(yesNo({ createdDate: '2026-12-06' }), range('2026-12-06', '2026-12-11'), null, TODAY)
  assert.deepEqual(r, { successfulDays: 6, countedDays: 6, expectedDays: 6, percent: 100 })
})

test('rate: today logged as not completed is still excluded', () => {
  const logs = [...range('2026-12-06', '2026-12-11'), notDone(TODAY)]
  const r = completionRate(yesNo({ createdDate: '2026-12-06' }), logs, null, TODAY)
  assert.equal(r.countedDays, 6)
  assert.equal(r.percent, 100)
})

test('rate: no logs at all -> past days count as failures, 0%', () => {
  const r = completionRate(yesNo({ createdDate: '2026-12-10' }), [], null, TODAY)
  assert.deepEqual(r, { successfulDays: 0, countedDays: 2, expectedDays: 2, percent: 0 })
})

test('rate: habit created today without a log -> no counted days, percent null', () => {
  const r = completionRate(yesNo({ createdDate: TODAY }), [], null, TODAY)
  assert.deepEqual(r, { successfulDays: 0, countedDays: 0, expectedDays: 0, percent: null })
})

test('rate: habit created today and done today -> 1/1, 100%', () => {
  const r = completionRate(yesNo({ createdDate: TODAY }), [done(TODAY)], null, TODAY)
  assert.deepEqual(r, { successfulDays: 1, countedDays: 1, expectedDays: 1, percent: 100 })
})

test('rate: from later than creation -> counting starts at from', () => {
  const logs = [done('2026-12-01'), done('2026-12-06'), done('2026-12-08')]
  const r = completionRate(yesNo(), logs, '2026-12-06', TODAY)
  assert.deepEqual(r, { successfulDays: 2, countedDays: 6, expectedDays: 6, percent: 33 })
})

test('rate: from earlier than creation -> counting starts at creation date', () => {
  const r = completionRate(yesNo({ createdDate: '2026-12-10' }), [done('2026-12-10')], '2026-12-06', TODAY)
  assert.deepEqual(r, { successfulDays: 1, countedDays: 2, expectedDays: 2, percent: 50 })
})

test('rate: from equal to creation date -> the creation day is counted', () => {
  const r = completionRate(yesNo({ createdDate: '2026-12-06' }), [done('2026-12-06')], '2026-12-06', TODAY)
  assert.equal(r.countedDays, 6)
  assert.equal(r.successfulDays, 1)
})

test('rate: a log before createdDate moves the first day back (whole history)', () => {
  const r = completionRate(yesNo({ createdDate: '2026-12-10' }), [done('2026-12-08')], null, TODAY)
  assert.deepEqual(r, { successfulDays: 1, countedDays: 4, expectedDays: 4, percent: 25 })
})

test('rate: early log before from -> from still wins, early log not counted', () => {
  const r = completionRate(yesNo({ createdDate: '2026-12-10' }), [done('2026-12-01')], '2026-12-06', TODAY)
  assert.deepEqual(r, { successfulDays: 0, countedDays: 6, expectedDays: 6, percent: 0 })
})

test('rate: logs after today are ignored', () => {
  const logs = [done('2026-12-10'), done('2026-12-13'), done('2026-12-14')]
  const r = completionRate(yesNo({ createdDate: '2026-12-10' }), logs, null, TODAY)
  assert.deepEqual(r, { successfulDays: 1, countedDays: 2, expectedDays: 2, percent: 50 })
})

test('rate: today earlier than the first day -> nothing counted, percent null', () => {
  const r = completionRate(yesNo({ createdDate: '2026-12-15' }), [], null, TODAY)
  assert.equal(r.countedDays, 0)
  assert.equal(r.percent, null)
})

// ===== completionRate: weekly habits and rounding =====

test('rate: weekly 4x - expectedDays = counted * 4 / 7, rounded to 2 decimals', () => {
  // counted 12-01..12-11 = 11 days, expected 44/7 = 6.2857..., 5 successes.
  // Unrounded: 5 / 6.2857 = 79.55% -> 80. With the rounded 6.29 it would be 79.49% -> 79.
  const r = completionRate(yesNo({ daysPerWeek: 4 }), range('2026-12-01', '2026-12-05'), '2026-12-01', TODAY)
  assert.deepEqual(r, { successfulDays: 5, countedDays: 11, expectedDays: 6.29, percent: 80 })
})

test('rate: weekly 3x over 27 days - percent uses unrounded expectedDays (60, not 61)', () => {
  // counted 11-15..12-11 = 27 days, expected 81/7 = 11.5714..., 7 successes -> 60.49% -> 60.
  const r = completionRate(yesNo({ daysPerWeek: 3, createdDate: '2026-11-15' }), range('2026-11-15', '2026-11-21'), null, TODAY)
  assert.deepEqual(r, { successfulDays: 7, countedDays: 27, expectedDays: 11.57, percent: 60 })
})

test('rate: weekly 1x done every day -> percent capped at 100', () => {
  const r = completionRate(yesNo({ daysPerWeek: 1, createdDate: '2026-12-06' }), range('2026-12-06', TODAY), null, TODAY)
  assert.deepEqual(r, { successfulDays: 7, countedDays: 7, expectedDays: 1, percent: 100 })
})

test('rate: weekly 5x, created today and done -> expectedDays 0.71, percent capped at 100', () => {
  const r = completionRate(yesNo({ daysPerWeek: 5, createdDate: TODAY }), [done(TODAY)], null, TODAY)
  assert.deepEqual(r, { successfulDays: 1, countedDays: 1, expectedDays: 0.71, percent: 100 })
})

test('rate: weekly 2x, 3 failed days -> expectedDays 0.86, 0%', () => {
  const r = completionRate(yesNo({ daysPerWeek: 2, createdDate: '2026-12-09' }), [], null, TODAY)
  assert.deepEqual(r, { successfulDays: 0, countedDays: 3, expectedDays: 0.86, percent: 0 })
})

test('rate: 30-day window with today done counts exactly 30 days', () => {
  const r = completionRate(yesNo({ daysPerWeek: 3 }), [done(TODAY)], '2026-11-13', TODAY)
  assert.deepEqual(r, { successfulDays: 1, countedDays: 30, expectedDays: 12.86, percent: 8 })
})

// ===== completionRate: day success rules =====

test('rate: numeric do - value >= target succeeds, below / null fails, completed ignored', () => {
  const logs = [
    valued('2026-12-08', 2000), // success (equal)
    valued('2026-12-09', 1999), // fail
    valued('2026-12-10', null), // fail (null value, completed true)
    valued('2026-12-11', 2500, false), // success (completed ignored)
  ]
  const r = completionRate(numeric('do', 2000, { createdDate: '2026-12-08' }), logs, null, TODAY)
  assert.deepEqual(r, { successfulDays: 2, countedDays: 4, expectedDays: 4, percent: 50 })
})

test('rate: numeric avoid - value <= target succeeds, missing log fails', () => {
  const logs = [valued('2026-12-08', 0), valued('2026-12-09', 1), valued('2026-12-11', 3)]
  const r = completionRate(numeric('avoid', 3, { createdDate: '2026-12-08' }), logs, null, TODAY)
  // 08 ok, 09 ok, 10 no log -> fail, 11 ok (equal)
  assert.deepEqual(r, { successfulDays: 3, countedDays: 4, expectedDays: 4, percent: 75 })
})

test('rate: numeric avoid with target 0 - only 0 succeeds', () => {
  const logs = [valued('2026-12-10', 0), valued('2026-12-11', 0.5)]
  const r = completionRate(numeric('avoid', 0, { createdDate: '2026-12-10' }), logs, null, TODAY)
  assert.equal(r.successfulDays, 1)
  assert.equal(r.percent, 50)
})

test('rate: numeric avoid - today over the limit is excluded, today within the limit is counted', () => {
  const habit = numeric('avoid', 3, { createdDate: '2026-12-11' })
  const over = completionRate(habit, [valued('2026-12-11', 1), valued(TODAY, 5)], null, TODAY)
  assert.deepEqual(over, { successfulDays: 1, countedDays: 1, expectedDays: 1, percent: 100 })
  const within = completionRate(habit, [valued('2026-12-11', 9), valued(TODAY, 2)], null, TODAY)
  assert.deepEqual(within, { successfulDays: 1, countedDays: 2, expectedDays: 2, percent: 50 })
})

test('rate: yes/no avoid habit - no log is a failure', () => {
  const r = completionRate(yesNo({ kind: 'avoid', createdDate: '2026-12-09' }), [done('2026-12-10')], null, TODAY)
  assert.deepEqual(r, { successfulDays: 1, countedDays: 3, expectedDays: 3, percent: 33 })
})

test('rate: yes/no habit - value on a log is ignored, only completed counts', () => {
  const logs = [valued('2026-12-10', 999, false), valued('2026-12-11', 0, true)]
  const r = completionRate(yesNo({ createdDate: '2026-12-10' }), logs, null, TODAY)
  assert.equal(r.successfulDays, 1)
})

// ===== averageValue =====

test('average: yes/no habit -> null', () => {
  assert.equal(averageValue(yesNo(), range('2026-12-01', TODAY), null, TODAY), null)
})

test('average: no logs -> { value: null, loggedDays: 0 }', () => {
  assert.deepEqual(averageValue(numeric('do', 1000), [], null, TODAY), { value: null, loggedDays: 0 })
})

test('average: logs with null value are skipped', () => {
  const logs = [valued('2026-12-09', 100), valued('2026-12-10', 200), valued('2026-12-11', null)]
  assert.deepEqual(averageValue(numeric('do', 1000), logs, null, TODAY), { value: 150, loggedDays: 2 })
})

test('average: rounded to one decimal place', () => {
  const logs = [valued('2026-12-09', 1), valued('2026-12-10', 2), valued('2026-12-11', 2)]
  assert.deepEqual(averageValue(numeric('do', 1), logs, null, TODAY), { value: 1.7, loggedDays: 3 })
})

test('average: today included when today is a success', () => {
  const logs = [valued('2026-12-11', 500), valued(TODAY, 1500)]
  assert.deepEqual(averageValue(numeric('do', 1000), logs, null, TODAY), { value: 1000, loggedDays: 2 })
})

test('average: today excluded when today is not (yet) a success', () => {
  const logs = [valued('2026-12-11', 500), valued(TODAY, 100)]
  assert.deepEqual(averageValue(numeric('do', 1000), logs, null, TODAY), { value: 500, loggedDays: 1 })
})

test('average: avoid habit - today within the limit is included', () => {
  const logs = [valued('2026-12-11', 4), valued(TODAY, 0)]
  assert.deepEqual(averageValue(numeric('avoid', 2), logs, null, TODAY), { value: 2, loggedDays: 2 })
})

test('average: value 0 counts as a logged value', () => {
  const logs = [valued('2026-12-11', 0)]
  assert.deepEqual(averageValue(numeric('avoid', 5), logs, null, TODAY), { value: 0, loggedDays: 1 })
})

test('average: only logs inside the period (from..today) are averaged', () => {
  const logs = [valued('2026-12-01', 1000), valued('2026-12-07', 10), valued('2026-12-08', 20)]
  assert.deepEqual(averageValue(numeric('do', 5), logs, '2026-12-06', TODAY), { value: 15, loggedDays: 2 })
})

test('average: a log before createdDate is included in whole history', () => {
  const logs = [valued('2026-12-08', 10), valued('2026-12-11', 20)]
  assert.deepEqual(averageValue(numeric('do', 5, { createdDate: '2026-12-10' }), logs, null, TODAY), { value: 15, loggedDays: 2 })
})

test('average: logs after today are ignored', () => {
  const logs = [valued('2026-12-11', 10), valued('2026-12-13', 90)]
  assert.deepEqual(averageValue(numeric('do', 5), logs, null, TODAY), { value: 10, loggedDays: 1 })
})

// ===== longestStreak =====

test('longest: no logs -> 0 days', () => {
  assert.deepEqual(longestStreak(yesNo({ createdDate: '2026-12-01' }), [], TODAY), { count: 0, unit: 'day' })
})

test('longest: weekly habit with no logs -> 0 weeks', () => {
  assert.deepEqual(longestStreak(yesNo({ daysPerWeek: 3, createdDate: '2026-11-23' }), [], TODAY), { count: 0, unit: 'week' })
})

test('longest: daily - earlier run is the record even when the current streak is 0', () => {
  const habit = yesNo({ createdDate: '2026-12-01' })
  const logs = [...range('2026-12-01', '2026-12-03'), ...range('2026-12-05', '2026-12-10')]
  assert.deepEqual(longestStreak(habit, logs, TODAY), { count: 6, unit: 'day' })
  assert.equal(currentStreak(habit, logs, TODAY).count, 0)
})

test('longest: daily - run ending today counts today', () => {
  const logs = [...range('2026-12-01', '2026-12-03'), ...range('2026-12-08', TODAY)]
  assert.deepEqual(longestStreak(yesNo({ createdDate: '2026-12-01' }), logs, TODAY), { count: 5, unit: 'day' })
})

test('longest: unfinished today without a log does not shorten the running streak', () => {
  const logs = range('2026-12-05', '2026-12-11')
  assert.deepEqual(longestStreak(yesNo({ createdDate: '2026-12-01' }), logs, TODAY), { count: 7, unit: 'day' })
})

test('longest: daily - logs after today are ignored', () => {
  const logs = range('2026-12-08', '2026-12-14')
  assert.deepEqual(longestStreak(yesNo({ createdDate: '2026-12-01' }), logs, '2026-12-10'), { count: 3, unit: 'day' })
})

test('longest: daily numeric do - a value below target breaks the run', () => {
  const logs = [valued('2026-12-08', 10), valued('2026-12-09', 9), valued('2026-12-10', 11), valued('2026-12-11', 12), valued(TODAY, 10)]
  assert.deepEqual(longestStreak(numeric('do', 10, { createdDate: '2026-12-08' }), logs, TODAY), { count: 3, unit: 'day' })
})

test('longest: a log before createdDate extends the history', () => {
  const logs = range('2026-12-07', TODAY)
  assert.deepEqual(longestStreak(yesNo({ createdDate: '2026-12-10' }), logs, TODAY), { count: 6, unit: 'day' })
})

test('longest: weekly - unfinished current week does not shorten the record', () => {
  const logs = [...range('2026-11-23', '2026-11-25'), ...range('2026-11-30', '2026-12-02'), done('2026-12-07')]
  assert.deepEqual(longestStreak(yesNo({ daysPerWeek: 3, createdDate: '2026-11-23' }), logs, TODAY), { count: 2, unit: 'week' })
})

test('longest: weekly - a failed week in the middle, earlier run of 2 is the record', () => {
  const habit = yesNo({ daysPerWeek: 3, createdDate: '2026-11-16' })
  const logs = [
    ...range('2026-11-16', '2026-11-18'),
    ...range('2026-11-23', '2026-11-25'),
    done('2026-11-30'),
    ...range('2026-12-07', '2026-12-09'),
  ]
  assert.deepEqual(longestStreak(habit, logs, TODAY), { count: 2, unit: 'week' })
  assert.deepEqual(currentStreak(habit, logs, TODAY), { count: 1, unit: 'week' })
})

test('longest: weekly - successful current week extends the run', () => {
  const logs = [...range('2026-11-30', '2026-12-01'), ...range('2026-12-07', '2026-12-08')]
  assert.deepEqual(longestStreak(yesNo({ daysPerWeek: 2, createdDate: '2026-11-30' }), logs, TODAY), { count: 2, unit: 'week' })
})

test('longest: weekly - failed partial first week is not part of the run', () => {
  // Created Thursday 11-26; first week has only 1 success (needs 3).
  const logs = [done('2026-11-26'), ...range('2026-11-30', '2026-12-02'), ...range('2026-12-07', '2026-12-09')]
  assert.deepEqual(longestStreak(yesNo({ daysPerWeek: 3, createdDate: '2026-11-26' }), logs, TODAY), { count: 2, unit: 'week' })
})

test('longest: weekly - successful partial first week counts', () => {
  const logs = [...range('2026-11-26', '2026-11-28'), ...range('2026-11-30', '2026-12-02')]
  assert.deepEqual(longestStreak(yesNo({ daysPerWeek: 3, createdDate: '2026-11-26' }), logs, TODAY), { count: 2, unit: 'week' })
})

test('longest: weekly - only days up to today count toward the current week', () => {
  // today = Tuesday 12-08; future logs on 12-09 and 12-10 must not make the week successful.
  const logs = [...range('2026-11-30', '2026-12-02'), ...range('2026-12-07', '2026-12-10')]
  assert.deepEqual(longestStreak(yesNo({ daysPerWeek: 3, createdDate: '2026-11-30' }), logs, '2026-12-08'), { count: 1, unit: 'week' })
})

test('longest: invariant longest >= current over several scenarios', () => {
  const scenarios = [
    [yesNo({ createdDate: '2026-12-01' }), range('2026-12-01', TODAY)],
    [yesNo({ createdDate: '2026-12-01' }), range('2026-12-05', '2026-12-11')],
    [yesNo({ daysPerWeek: 4, createdDate: '2026-11-19' }), [...range('2026-11-19', '2026-11-22'), ...range('2026-12-07', '2026-12-10')]],
    [yesNo({ daysPerWeek: 1, createdDate: '2026-11-01' }), [done('2026-11-30'), done('2026-12-07'), done(TODAY)]],
    [numeric('avoid', 2, { createdDate: '2026-12-01' }), [valued('2026-12-10', 1), valued('2026-12-11', 2), valued(TODAY, 3)]],
  ]
  for (const [habit, logs] of scenarios) {
    const cur = currentStreak(habit, logs, TODAY)
    const best = longestStreak(habit, logs, TODAY)
    assert.equal(best.unit, cur.unit)
    assert.ok(best.count >= cur.count, `longest ${best.count} < current ${cur.count}`)
  }
})
