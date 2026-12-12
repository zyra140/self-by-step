// Edge-case tests for lib/streaks.js, written by an independent tester from the rules in
// docs/jak_to_dziala.md, section 7 ("Kiedy dzień jest udany", "Serie (streaki)").
// Expected values come from the rules, not from running the code.
//
// Calendar used below: 2026-12-12 = Saturday, 2026-12-07 = Monday, 2026-11-30 = Monday,
// 2026-11-23 = Monday, 2026-11-16 = Monday, 2026-12-28 = Monday, 2027-01-04 = Monday.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { addDays, weekStart, isDaySuccess, currentStreak, weekProgress } from './streaks.js'

// ----- helpers -----

const yesNo = (overrides = {}) => ({ kind: 'do', targetValue: null, daysPerWeek: 7, createdDate: '2026-01-01', ...overrides })
const done = (logDate) => ({ logDate, completed: true, value: null })
const valued = (logDate, value) => ({ logDate, completed: true, value })
// All days from `from` to `to` (inclusive) as yes/no logs.
function range(from, to) {
  const logs = []
  for (let d = from; d <= to; d = addDays(d, 1)) logs.push(done(d))
  return logs
}

// ===== Date helpers =====

test('date: week runs Monday-Sunday - Sunday belongs to the week that started 6 days earlier', () => {
  assert.equal(weekStart('2026-12-13'), '2026-12-07')
  assert.equal(weekStart('2026-12-07'), '2026-12-07')
  assert.equal(weekStart('2026-12-14'), '2026-12-14')
})

test('date: a week spanning the new year starts in December', () => {
  assert.equal(weekStart('2027-01-03'), '2026-12-28')
  assert.equal(addDays('2026-12-31', 1), '2027-01-01')
  assert.equal(addDays('2027-01-01', -1), '2026-12-31')
})

test('date: leap day is a real day (2028) and does not exist in 2027', () => {
  assert.equal(addDays('2028-02-28', 1), '2028-02-29')
  assert.equal(addDays('2027-02-28', 1), '2027-03-01')
  assert.equal(weekStart('2028-03-01'), '2028-02-28')
})

test('date: DST changes (2026-03-29, 2026-10-25) do not shift days', () => {
  assert.equal(addDays('2026-03-28', 1), '2026-03-29')
  assert.equal(addDays('2026-03-29', 1), '2026-03-30')
  assert.equal(addDays('2026-10-25', 1), '2026-10-26')
  assert.equal(addDays('2026-10-26', -1), '2026-10-25')
  assert.equal(weekStart('2026-10-25'), '2026-10-19')
})

// ===== Kiedy dzień jest udany =====

test('day success: do yes/no - marked day is a success', () => {
  assert.equal(isDaySuccess(yesNo(), done('2026-12-12')), true)
})

test('day success: avoid yes/no - no log is a failure ("Brak wpisu oznacza dzień nieudany, także przy Unikaj")', () => {
  assert.equal(isDaySuccess(yesNo({ kind: 'avoid' }), undefined), false)
  assert.equal(isDaySuccess(yesNo({ kind: 'avoid' }), null), false)
})

test('day success: yes/no log with completed=false is not "odhaczony"', () => {
  assert.equal(isDaySuccess(yesNo(), { logDate: '2026-12-12', completed: false, value: null }), false)
  assert.equal(isDaySuccess(yesNo({ kind: 'avoid' }), { logDate: '2026-12-12', completed: false, value: null }), false)
})

test('day success: do numeric - value >= target (exactly the target counts, just below does not)', () => {
  const water = yesNo({ targetValue: 2000 })
  assert.equal(isDaySuccess(water, valued('2026-12-12', 2000)), true)
  assert.equal(isDaySuccess(water, valued('2026-12-12', 2500)), true)
  assert.equal(isDaySuccess(water, valued('2026-12-12', 1999.99)), false)
  assert.equal(isDaySuccess(water, valued('2026-12-12', 0)), false)
})

test('day success: avoid numeric - value <= limit (exactly the limit and 0 count, above does not)', () => {
  const coffee = yesNo({ kind: 'avoid', targetValue: 2 })
  assert.equal(isDaySuccess(coffee, valued('2026-12-12', 2)), true)
  assert.equal(isDaySuccess(coffee, valued('2026-12-12', 0)), true)
  assert.equal(isDaySuccess(coffee, valued('2026-12-12', 2.01)), false)
  assert.equal(isDaySuccess(coffee, valued('2026-12-12', 3)), false)
})

test('day success: numeric habit with a log but no value is not a success (no value to compare)', () => {
  assert.equal(isDaySuccess(yesNo({ targetValue: 2000 }), done('2026-12-12')), false)
  assert.equal(isDaySuccess(yesNo({ kind: 'avoid', targetValue: 2 }), done('2026-12-12')), false)
})

test('day success: numeric with fractional target (sleep 7.5 h)', () => {
  const sleep = yesNo({ targetValue: 7.5 })
  assert.equal(isDaySuccess(sleep, valued('2026-12-12', 7.5)), true)
  assert.equal(isDaySuccess(sleep, valued('2026-12-12', 7.4)), false)
})

// Rule (decided after this test was first marked as todo): for numeric habits only the value counts.
test('day success: numeric success depends only on the value, not on the completed flag', () => {
  assert.equal(isDaySuccess(yesNo({ targetValue: 2000 }), { logDate: '2026-12-12', completed: false, value: 2500 }), true)
})

// ===== Serie: daily habits =====

test('daily streak: no logs -> 0 days', () => {
  assert.deepEqual(currentStreak(yesNo(), [], '2026-12-12'), { count: 0, unit: 'day' })
})

test('daily streak: today not done yet does not break the streak ("Bieżący okres jest w toku")', () => {
  const logs = [done('2026-12-10'), done('2026-12-11')]
  assert.deepEqual(currentStreak(yesNo(), logs, '2026-12-12'), { count: 2, unit: 'day' })
})

test('daily streak: today done counts to the streak', () => {
  const logs = [done('2026-12-10'), done('2026-12-11'), done('2026-12-12')]
  assert.deepEqual(currentStreak(yesNo(), logs, '2026-12-12'), { count: 3, unit: 'day' })
})

test('daily streak: a missing yesterday breaks the streak even if today is done', () => {
  const logs = [done('2026-12-09'), done('2026-12-10'), done('2026-12-12')]
  assert.deepEqual(currentStreak(yesNo(), logs, '2026-12-12'), { count: 1, unit: 'day' })
})

test('daily streak: today and yesterday missing -> 0', () => {
  const logs = [done('2026-12-09'), done('2026-12-10')]
  assert.deepEqual(currentStreak(yesNo(), logs, '2026-12-12'), { count: 0, unit: 'day' })
})

test('daily streak: order of logs does not matter', () => {
  const logs = [done('2026-12-11'), done('2026-12-09'), done('2026-12-12'), done('2026-12-10')]
  assert.equal(currentStreak(yesNo(), logs, '2026-12-12').count, 4)
})

test('daily streak: a log with completed=false breaks the streak like a missing day', () => {
  const logs = [done('2026-12-09'), { logDate: '2026-12-10', completed: false, value: null }, done('2026-12-11')]
  assert.equal(currentStreak(yesNo(), logs, '2026-12-12').count, 1)
})

test('daily streak: logs after "today" are ignored (streak counted back from today)', () => {
  const logs = [done('2026-12-10'), done('2026-12-13'), done('2026-12-14')]
  assert.deepEqual(currentStreak(yesNo(), logs, '2026-12-11'), { count: 1, unit: 'day' })
})

test('daily streak: avoid numeric (coffee limit 2) - 0, exactly 2 and 1 count, 3 breaks', () => {
  const coffee = yesNo({ kind: 'avoid', targetValue: 2 })
  const logs = [valued('2026-12-07', 1), valued('2026-12-08', 3), valued('2026-12-09', 0), valued('2026-12-10', 2), valued('2026-12-11', 1)]
  assert.equal(currentStreak(coffee, logs, '2026-12-12').count, 3)
})

test('daily streak: avoid numeric - today over the limit, still counted from yesterday (today "in progress")', () => {
  const coffee = yesNo({ kind: 'avoid', targetValue: 2 })
  const logs = [valued('2026-12-10', 2), valued('2026-12-11', 0), valued('2026-12-12', 3)]
  assert.equal(currentStreak(coffee, logs, '2026-12-12').count, 2)
})

test('daily streak: do numeric (water 2000) - a day just below the target breaks', () => {
  const water = yesNo({ targetValue: 2000 })
  const logs = [valued('2026-12-09', 2000), valued('2026-12-10', 1999), valued('2026-12-11', 2100), valued('2026-12-12', 2000)]
  assert.equal(currentStreak(water, logs, '2026-12-12').count, 2)
})

test('daily streak: runs across the new year and a DST change', () => {
  assert.equal(currentStreak(yesNo(), range('2026-12-25', '2027-01-03'), '2027-01-03').count, 10)
  assert.equal(currentStreak(yesNo(), range('2026-03-25', '2026-04-02'), '2026-04-02').count, 9)
  assert.equal(currentStreak(yesNo(), range('2026-10-20', '2026-10-30'), '2026-10-30').count, 11)
})

test('daily streak: runs over the leap day', () => {
  assert.equal(currentStreak(yesNo(), range('2028-02-27', '2028-03-02'), '2028-03-02').count, 5)
})

test('daily streak: backfilled logs before the creation date are part of the history', () => {
  const habit = yesNo({ createdDate: '2026-12-11' })
  const logs = range('2026-12-05', '2026-12-12')
  assert.equal(currentStreak(habit, logs, '2026-12-12').count, 8)
})

test('daily streak: 3 years of daily logs -> 1096 days, computed fast', () => {
  const logs = range('2023-12-13', '2026-12-12').reverse()
  assert.equal(logs.length, 1096)
  const start = performance.now()
  for (let i = 0; i < 20; i++) assert.equal(currentStreak(yesNo({ createdDate: '2023-12-13' }), logs, '2026-12-12').count, 1096)
  assert.ok(performance.now() - start < 1000, 'should take well under 50 ms per call')
})

// ===== Serie: weekly habits =====

const gym = (overrides = {}) => yesNo({ daysPerWeek: 4, createdDate: '2026-11-16', ...overrides })

test('weekly streak: current week not yet successful does not break it, counted from the previous week', () => {
  const logs = [
    ...['2026-11-16', '2026-11-18', '2026-11-20', '2026-11-22'].map(done),
    ...['2026-11-23', '2026-11-24', '2026-11-25', '2026-11-26'].map(done),
    ...['2026-11-30', '2026-12-02', '2026-12-04', '2026-12-06'].map(done),
    ...['2026-12-07', '2026-12-08'].map(done),
  ]
  assert.deepEqual(currentStreak(gym(), logs, '2026-12-12'), { count: 3, unit: 'week' })
})

test('weekly streak: current week already successful counts', () => {
  const logs = [
    ...['2026-11-30', '2026-12-02', '2026-12-04', '2026-12-06'].map(done),
    ...['2026-12-07', '2026-12-08', '2026-12-10', '2026-12-12'].map(done),
  ]
  assert.deepEqual(currentStreak(gym(), logs, '2026-12-12'), { count: 2, unit: 'week' })
})

test('weekly streak: a week with fewer than daysPerWeek successes breaks the streak', () => {
  const logs = [
    ...['2026-11-16', '2026-11-18', '2026-11-20', '2026-11-22'].map(done),
    ...['2026-11-23', '2026-11-24', '2026-11-25'].map(done), // 3 of 4
    ...['2026-11-30', '2026-12-02', '2026-12-04', '2026-12-06'].map(done),
  ]
  assert.equal(currentStreak(gym(), logs, '2026-12-12').count, 1)
})

test('weekly streak: more than daysPerWeek in a week is still one successful week', () => {
  const logs = range('2026-11-30', '2026-12-06')
  assert.equal(currentStreak(gym(), logs, '2026-12-12').count, 1)
})

test('weekly streak: Thu-Sun of one week fill that week (Sunday is the last day of the week)', () => {
  const logs = ['2026-12-03', '2026-12-04', '2026-12-05', '2026-12-06'].map(done)
  assert.equal(currentStreak(gym(), logs, '2026-12-12').count, 1)
})

test('weekly streak: Fri-Mon is split between two weeks, so neither week is a success', () => {
  const logs = ['2026-12-04', '2026-12-05', '2026-12-06', '2026-12-07'].map(done)
  assert.equal(currentStreak(gym(), logs, '2026-12-12').count, 0)
})

test('weekly streak: on Monday the new week is in progress, last week counts', () => {
  const logs = ['2026-11-30', '2026-12-02', '2026-12-04', '2026-12-06'].map(done)
  assert.equal(currentStreak(gym(), logs, '2026-12-07').count, 1)
})

test('weekly streak: on Sunday a week that misses the target does not break the streak (still "in progress")', () => {
  const logs = [...['2026-11-30', '2026-12-02', '2026-12-04', '2026-12-06'].map(done), done('2026-12-07')]
  assert.equal(currentStreak(gym(), logs, '2026-12-13').count, 1)
})

test('weekly streak: logs after "today" in the current week are ignored', () => {
  const logs = ['2026-12-07', '2026-12-08', '2026-12-10', '2026-12-11'].map(done)
  // today = Wednesday 2026-12-09: only Mon and Tue happened so far.
  assert.equal(currentStreak(gym(), logs, '2026-12-09').count, 0)
  assert.deepEqual(weekProgress(gym(), logs, '2026-12-09'), { done: 2, required: 4, isFirstWeek: false })
})

test('weekly streak: completed=false logs are not successful days', () => {
  const logs = [...['2026-11-30', '2026-12-02', '2026-12-04'].map(done), { logDate: '2026-12-06', completed: false, value: null }]
  assert.equal(currentStreak(gym(), logs, '2026-12-12').count, 0)
})

test('weekly streak: daysPerWeek 1, across the new year', () => {
  const habit = yesNo({ daysPerWeek: 1, createdDate: '2026-12-14' })
  const logs = ['2026-12-16', '2026-12-27', '2027-01-03'].map(done) // weeks of 12-14, 12-21, 12-28
  assert.deepEqual(currentStreak(habit, logs, '2027-01-04'), { count: 3, unit: 'week' })
  assert.deepEqual(weekProgress(habit, logs, '2027-01-04'), { done: 0, required: 1, isFirstWeek: false })
})

test('weekly streak: daysPerWeek 6 - 6 days pass, 5 days fail', () => {
  const habit = yesNo({ daysPerWeek: 6, createdDate: '2026-11-23' })
  const logs = [...range('2026-11-23', '2026-11-28'), ...range('2026-11-30', '2026-12-04'), ...range('2026-12-07', '2026-12-12')]
  assert.equal(currentStreak(habit, logs, '2026-12-12').count, 1) // current week 6/6, previous 5/6
  assert.equal(currentStreak(habit, logs, '2026-12-05').count, 1) // week of 11-30 in progress (5/6), 11-23 week 6/6
})

test('weekly streak: avoid yes/no 5 days a week (2 cheat days)', () => {
  const sweets = yesNo({ kind: 'avoid', daysPerWeek: 5, createdDate: '2026-11-23' })
  const logs = [...range('2026-11-23', '2026-11-27'), ...range('2026-12-01', '2026-12-05')]
  assert.equal(currentStreak(sweets, logs, '2026-12-12').count, 2)
})

test('weekly streak: numeric weekly habit (water 2000, 4x/week) uses the value rule per day', () => {
  const water = yesNo({ targetValue: 2000, daysPerWeek: 4, createdDate: '2026-11-30' })
  const logs = [valued('2026-11-30', 2000), valued('2026-12-01', 1999), valued('2026-12-02', 2500), valued('2026-12-03', 3000), valued('2026-12-04', 2000)]
  assert.equal(currentStreak(water, logs, '2026-12-12').count, 1)
  const failed = logs.map((l) => (l.logDate === '2026-12-04' ? valued('2026-12-04', 1500) : l))
  assert.equal(currentStreak(water, failed, '2026-12-12').count, 0)
})

// ----- Niepełny pierwszy tydzień -----

test('first week: partial first week that failed is skipped and does not break the streak', () => {
  // Added on Saturday 2026-11-28: only Sat and Sun left in that week, 2 of 4.
  const habit = gym({ createdDate: '2026-11-28' })
  const logs = [
    ...['2026-11-28', '2026-11-29'].map(done),
    ...['2026-11-30', '2026-12-01', '2026-12-02', '2026-12-03'].map(done),
    ...['2026-12-07', '2026-12-08', '2026-12-09', '2026-12-10'].map(done),
  ]
  assert.equal(currentStreak(habit, logs, '2026-12-12').count, 2)
})

test('first week: partial first week that succeeded counts ("dodany we wtorek i 4 treningi do niedzieli")', () => {
  const habit = gym({ createdDate: '2026-11-24' })
  const logs = [...['2026-11-24', '2026-11-25', '2026-11-27', '2026-11-29'].map(done), ...['2026-11-30', '2026-12-01', '2026-12-02', '2026-12-03'].map(done)]
  assert.equal(currentStreak(habit, logs, '2026-12-12').count, 2)
})

test('first week: the partial first week is the current week -> nothing before it, streak 0 until it succeeds', () => {
  const habit = gym({ createdDate: '2026-12-10' })
  assert.equal(currentStreak(habit, [done('2026-12-10'), done('2026-12-11')], '2026-12-12').count, 0)
  assert.equal(currentStreak(habit, ['2026-12-10', '2026-12-11', '2026-12-12', '2026-12-13'].map(done), '2026-12-13').count, 1)
})

test('first week: a full first week (added on Monday) that failed does not add to the streak', () => {
  const habit = gym({ createdDate: '2026-11-23' })
  const logs = [...['2026-11-23', '2026-11-24', '2026-11-25'].map(done), ...['2026-11-30', '2026-12-01', '2026-12-02', '2026-12-03'].map(done)]
  assert.equal(currentStreak(habit, logs, '2026-12-12').count, 1)
})

test('first week: backfilled earlier logs move the first week back; then the creation week is a normal week', () => {
  // Created Wed 2026-12-02, but logs go back to Fri 2026-11-20 (first week = week of 11-16, partial, failed).
  const habit = gym({ createdDate: '2026-12-02' })
  const logs = [
    ...['2026-11-20', '2026-11-21', '2026-11-22'].map(done), // partial first week, 3 of 4 - skipped
    ...['2026-11-23', '2026-11-24', '2026-11-25', '2026-11-26'].map(done),
    ...['2026-11-30', '2026-12-01', '2026-12-02', '2026-12-03'].map(done),
    done('2026-12-07'),
  ]
  assert.equal(currentStreak(habit, logs, '2026-12-12').count, 2)
})

test('first week: backfilled logs - a failed creation week is no longer the first week, so it breaks the streak', () => {
  const habit = gym({ createdDate: '2026-12-02' })
  const logs = [
    ...['2026-11-23', '2026-11-24', '2026-11-25', '2026-11-26'].map(done),
    ...['2026-12-02', '2026-12-03'].map(done), // creation week, 2 of 4, but not the first week any more
  ]
  assert.equal(currentStreak(habit, logs, '2026-12-12').count, 0)
})

test('weekly streak: weeks before the first week do not exist (no logs, no creation) and are not counted', () => {
  const habit = gym({ createdDate: '2026-11-30' })
  const logs = ['2026-11-30', '2026-12-01', '2026-12-02', '2026-12-03'].map(done)
  assert.equal(currentStreak(habit, logs, '2026-12-12').count, 1)
})

test('weekly streak: 3 years of weekly logs, computed fast', () => {
  const habit = yesNo({ daysPerWeek: 3, createdDate: '2023-12-11' })
  const logs = []
  for (let monday = '2023-12-11'; monday <= '2026-12-07'; monday = addDays(monday, 7)) {
    logs.push(done(monday), done(addDays(monday, 2)), done(addDays(monday, 6)))
  }
  const weeks = logs.length / 3
  const start = performance.now()
  // today = Sunday 2026-12-13: the current week (Mon, Wed, Sun) is already a success.
  assert.equal(currentStreak(habit, logs, '2026-12-13').count, weeks)
  assert.ok(performance.now() - start < 500)
})

// ===== weekProgress =====

test('weekProgress: daily habits have no week progress', () => {
  assert.equal(weekProgress(yesNo(), [done('2026-12-12')], '2026-12-12'), null)
})

test('weekProgress: counts successful days of the current Monday-Sunday week up to today', () => {
  const logs = ['2026-12-06', '2026-12-07', '2026-12-09', '2026-12-12'].map(done)
  assert.deepEqual(weekProgress(gym(), logs, '2026-12-12'), { done: 3, required: 4, isFirstWeek: false })
  assert.deepEqual(weekProgress(gym(), logs, '2026-12-06'), { done: 1, required: 4, isFirstWeek: false })
})

test('weekProgress: numeric weekly - only days meeting the target are "done"', () => {
  const coffee = yesNo({ kind: 'avoid', targetValue: 2, daysPerWeek: 5, createdDate: '2026-11-30' })
  const logs = [valued('2026-12-07', 2), valued('2026-12-08', 3), valued('2026-12-09', 0)]
  assert.deepEqual(weekProgress(coffee, logs, '2026-12-12'), { done: 2, required: 5, isFirstWeek: false })
})

test('weekProgress: "pierwszy tydzień" label for a habit added mid-week, not in the following week', () => {
  const habit = gym({ createdDate: '2026-12-12' })
  assert.equal(weekProgress(habit, [], '2026-12-12').isFirstWeek, true)
  assert.equal(weekProgress(habit, [], '2026-12-13').isFirstWeek, true)
  assert.equal(weekProgress(habit, [], '2026-12-14').isFirstWeek, false)
})

test('weekProgress: a habit added on Monday has a full first week (no label)', () => {
  assert.equal(weekProgress(gym({ createdDate: '2026-12-07' }), [], '2026-12-12').isFirstWeek, false)
})

test('weekProgress: backfilled log in an earlier week -> the current (creation) week is not the first week', () => {
  const habit = gym({ createdDate: '2026-12-10' })
  assert.equal(weekProgress(habit, [done('2026-12-03')], '2026-12-12').isFirstWeek, false)
})
