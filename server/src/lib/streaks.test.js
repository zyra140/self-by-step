// Unit tests for habit success rules and streaks. Run: npm test (in server/).
// "Today" is always passed explicitly, so the results do not depend on when the tests run.
// Calendar used below: 2026-12-12 is a Saturday; Mondays: 11-23, 11-30, 12-07, 12-14, 12-21, 12-28.
import assert from 'node:assert/strict'
import { describe, test } from 'node:test'
import {
  addDays,
  currentStreak,
  dateInTimeZone,
  daySummary,
  isDaySuccess,
  isInEditWindow,
  weekProgress,
  weekStart,
} from './streaks.js'

const TODAY = '2026-12-12' // Saturday

// Yes/no logs for the given dates.
const done = (...dates) => dates.map((logDate) => ({ logDate, completed: true, value: null }))
// Numeric log for one date.
const valueLog = (logDate, value) => ({ logDate, completed: true, value })

const daily = (extra = {}) => ({ kind: 'do', targetValue: null, daysPerWeek: 7, createdDate: '2026-01-01', ...extra })
const weekly = (daysPerWeek, extra = {}) => daily({ daysPerWeek, ...extra })
const water = { kind: 'do', targetValue: 2000, daysPerWeek: 7, createdDate: '2026-01-01' }
const coffee = { kind: 'avoid', targetValue: 2, daysPerWeek: 7, createdDate: '2026-01-01' }

describe('date helpers', () => {
  test('weekStart returns the Monday of the week', () => {
    assert.equal(weekStart('2026-12-12'), '2026-12-07') // Saturday
    assert.equal(weekStart('2026-12-07'), '2026-12-07') // Monday itself
    assert.equal(weekStart('2026-12-13'), '2026-12-07') // Sunday belongs to the week before
    assert.equal(weekStart('2027-01-02'), '2026-12-28') // week across the new year
  })

  test('addDays handles month ends, leap years and DST changes', () => {
    assert.equal(addDays('2026-12-31', 1), '2027-01-01')
    assert.equal(addDays('2028-02-28', 1), '2028-02-29')
    assert.equal(addDays('2026-10-26', -1), '2026-10-25') // DST ends in Poland on 2026-10-25
    assert.equal(addDays('2026-03-30', -1), '2026-03-29') // DST starts on 2026-03-29
  })
})

describe('isDaySuccess', () => {
  test('yes/no habit: success only when marked', () => {
    assert.equal(isDaySuccess(daily(), { completed: true, value: null }), true)
    assert.equal(isDaySuccess(daily(), undefined), false)
  })

  test('yes/no avoid habit: no log is not a success', () => {
    assert.equal(isDaySuccess(daily({ kind: 'avoid' }), undefined), false)
  })

  test('numeric do habit: target is a minimum', () => {
    assert.equal(isDaySuccess(water, valueLog(TODAY, 2000)), true)
    assert.equal(isDaySuccess(water, valueLog(TODAY, 2500)), true)
    assert.equal(isDaySuccess(water, valueLog(TODAY, 1999)), false)
    assert.equal(isDaySuccess(water, valueLog(TODAY, null)), false)
  })

  test('numeric avoid habit: target is a limit', () => {
    assert.equal(isDaySuccess(coffee, valueLog(TODAY, 2)), true) // exactly the limit
    assert.equal(isDaySuccess(coffee, valueLog(TODAY, 0)), true)
    assert.equal(isDaySuccess(coffee, valueLog(TODAY, 3)), false)
    assert.equal(isDaySuccess(coffee, undefined), false)
  })
})

describe('currentStreak: daily habits', () => {
  test('no logs = no streak', () => {
    assert.deepEqual(currentStreak(daily(), [], TODAY), { count: 0, unit: 'day' })
  })

  test('today not done yet does not break the streak', () => {
    const logs = done('2026-12-09', '2026-12-10', '2026-12-11')
    assert.deepEqual(currentStreak(daily(), logs, TODAY), { count: 3, unit: 'day' })
  })

  test('today done is counted', () => {
    const logs = done('2026-12-09', '2026-12-10', '2026-12-11', TODAY)
    assert.deepEqual(currentStreak(daily(), logs, TODAY), { count: 4, unit: 'day' })
  })

  test('a missed day ends the streak', () => {
    const logs = done('2026-12-08', '2026-12-10', '2026-12-11')
    assert.deepEqual(currentStreak(daily(), logs, TODAY), { count: 2, unit: 'day' })
  })

  test('yesterday missed and today not done = 0', () => {
    const logs = done('2026-12-09', '2026-12-10')
    assert.deepEqual(currentStreak(daily(), logs, TODAY), { count: 0, unit: 'day' })
  })

  test('habit added today and done today = 1', () => {
    assert.deepEqual(currentStreak(daily({ createdDate: TODAY }), done(TODAY), TODAY), { count: 1, unit: 'day' })
  })

  test('streak continues across the new year', () => {
    const logs = done('2026-12-30', '2026-12-31', '2027-01-01', '2027-01-02')
    assert.deepEqual(currentStreak(daily(), logs, '2027-01-02'), { count: 4, unit: 'day' })
  })

  test('streak continues across the DST change', () => {
    const logs = done('2026-10-24', '2026-10-25', '2026-10-26')
    assert.deepEqual(currentStreak(daily(), logs, '2026-10-26'), { count: 3, unit: 'day' })
  })

  test('numeric avoid: a day over the limit ends the streak', () => {
    const logs = [valueLog('2026-12-09', 1), valueLog('2026-12-10', 3), valueLog('2026-12-11', 2)]
    assert.deepEqual(currentStreak(coffee, logs, TODAY), { count: 1, unit: 'day' })
  })

  test('numeric avoid: today over the limit is still "in progress"', () => {
    const logs = [valueLog('2026-12-10', 0), valueLog('2026-12-11', 2), valueLog(TODAY, 5)]
    assert.deepEqual(currentStreak(coffee, logs, TODAY), { count: 2, unit: 'day' })
  })

  test('numeric do: below target ends the streak', () => {
    const logs = [valueLog('2026-12-10', 2000), valueLog('2026-12-11', 1500)]
    assert.deepEqual(currentStreak(water, logs, TODAY), { count: 0, unit: 'day' })
  })
})

describe('currentStreak: weekly habits', () => {
  // Gym 4x a week: two full successful weeks before the current one.
  const twoGoodWeeks = done(
    '2026-11-23', '2026-11-24', '2026-11-26', '2026-11-28',
    '2026-11-30', '2026-12-01', '2026-12-03', '2026-12-05',
  )

  test('unfinished current week does not break the streak', () => {
    const logs = [...twoGoodWeeks, ...done('2026-12-09')]
    assert.deepEqual(currentStreak(weekly(4), logs, TODAY), { count: 2, unit: 'week' })
  })

  test('current week already reaching the goal is counted', () => {
    const logs = [...twoGoodWeeks, ...done('2026-12-07', '2026-12-08', '2026-12-09', '2026-12-10')]
    assert.deepEqual(currentStreak(weekly(4), logs, TODAY), { count: 3, unit: 'week' })
  })

  test('a failed week ends the streak', () => {
    const logs = [
      ...done('2026-11-23', '2026-11-24', '2026-11-26', '2026-11-28'), // success
      ...done('2026-11-30', '2026-12-01', '2026-12-03'), // only 3 of 4
    ]
    assert.deepEqual(currentStreak(weekly(4), logs, TODAY), { count: 0, unit: 'week' })
  })

  test('which days of the week does not matter', () => {
    const logs = done('2026-12-03', '2026-12-04', '2026-12-05', '2026-12-06') // Thu-Sun
    assert.deepEqual(currentStreak(weekly(4), logs, TODAY), { count: 1, unit: 'week' })
  })

  test('partial first week that failed is skipped, not a break', () => {
    // Added on Saturday 2026-11-28: only 2 days left in that week, 1 workout.
    const habit = weekly(4, { createdDate: '2026-11-28' })
    const logs = [...done('2026-11-29'), ...done('2026-11-30', '2026-12-01', '2026-12-03', '2026-12-05')]
    assert.deepEqual(currentStreak(habit, logs, TODAY), { count: 1, unit: 'week' })
  })

  test('partial first week that succeeded is counted', () => {
    // Added on Tuesday 2026-11-24 and still made 4 workouts that week.
    const habit = weekly(4, { createdDate: '2026-11-24' })
    const logs = [
      ...done('2026-11-24', '2026-11-25', '2026-11-27', '2026-11-29'),
      ...done('2026-11-30', '2026-12-01', '2026-12-03', '2026-12-05'),
    ]
    assert.deepEqual(currentStreak(habit, logs, TODAY), { count: 2, unit: 'week' })
  })

  test('habit added this week, nothing done yet = 0', () => {
    assert.deepEqual(currentStreak(weekly(4, { createdDate: '2026-12-10' }), [], TODAY), { count: 0, unit: 'week' })
  })

  test('week across the new year is one week', () => {
    // Week 2026-12-28 .. 2027-01-03: two workouts in each year.
    const logs = done('2026-12-29', '2026-12-31', '2027-01-01', '2027-01-03')
    assert.deepEqual(currentStreak(weekly(4), logs, '2027-01-05'), { count: 1, unit: 'week' })
  })

  test('the current frequency is used for the whole history', () => {
    const logs = done('2026-11-30', '2026-12-02', '2026-12-04') // 3 workouts last week
    assert.deepEqual(currentStreak(weekly(4), logs, TODAY), { count: 0, unit: 'week' })
    assert.deepEqual(currentStreak(weekly(3), logs, TODAY), { count: 1, unit: 'week' })
  })

  test('once a week', () => {
    const logs = done('2026-11-25', '2026-12-06') // Wed of week 11-23, Sun of week 11-30
    assert.deepEqual(currentStreak(weekly(1), logs, TODAY), { count: 2, unit: 'week' })
  })

  test('numeric weekly habit uses the daily target', () => {
    const habit = { kind: 'do', targetValue: 2000, daysPerWeek: 2, createdDate: '2026-01-01' }
    const logs = [valueLog('2026-12-01', 2000), valueLog('2026-12-02', 1000), valueLog('2026-12-03', 2500)]
    assert.deepEqual(currentStreak(habit, logs, TODAY), { count: 1, unit: 'week' })
  })

  test('logs from before the creation date are taken into account', () => {
    // Created on Saturday, but the user filled in earlier workouts of that week.
    const habit = weekly(4, { createdDate: '2026-12-05' })
    const logs = done('2026-11-30', '2026-12-01', '2026-12-03', '2026-12-05')
    assert.deepEqual(currentStreak(habit, logs, TODAY), { count: 1, unit: 'week' })
  })
})

describe('weekProgress', () => {
  test('daily habits have no weekly progress', () => {
    assert.equal(weekProgress(daily(), [], TODAY), null)
  })

  test('counts successful days of the current week up to today', () => {
    const logs = done('2026-12-06', '2026-12-07', '2026-12-09') // 12-06 is last week's Sunday
    assert.deepEqual(weekProgress(weekly(4), logs, TODAY), { done: 2, required: 4, isFirstWeek: false })
  })

  test('habit added mid-week: first week flag', () => {
    const habit = weekly(4, { createdDate: '2026-12-10' })
    assert.deepEqual(weekProgress(habit, [], TODAY), { done: 0, required: 4, isFirstWeek: true })
  })

  test('habit added on Monday: a full week, not a partial first week', () => {
    const habit = weekly(4, { createdDate: '2026-12-07' })
    assert.equal(weekProgress(habit, [], TODAY).isFirstWeek, false)
  })

  test('a log on Monday before the creation date makes the week full', () => {
    const habit = weekly(4, { createdDate: '2026-12-10' })
    assert.equal(weekProgress(habit, done('2026-12-07'), TODAY).isFirstWeek, false)
  })
})

describe('dateInTimeZone', () => {
  test('the same moment can be a different day in different time zones', () => {
    const moment = new Date('2026-12-12T23:30:00Z') // 00:30 on 13 December in Warsaw (UTC+1 in winter)
    assert.equal(dateInTimeZone('Europe/Warsaw', moment), '2026-12-13')
    assert.equal(dateInTimeZone('UTC', moment), '2026-12-12')
    assert.equal(dateInTimeZone('America/New_York', moment), '2026-12-12')
  })

  test('summer time in Warsaw is UTC+2', () => {
    assert.equal(dateInTimeZone('Europe/Warsaw', new Date('2026-07-01T22:30:00Z')), '2026-07-02')
  })

  test('unknown or missing time zone gives null', () => {
    const moment = new Date('2026-12-12T12:00:00Z')
    assert.equal(dateInTimeZone('Mars/Olympus', moment), null)
    assert.equal(dateInTimeZone('', moment), null)
    assert.equal(dateInTimeZone(undefined, moment), null)
  })
})

describe('isInEditWindow', () => {
  test('today and the 6 days before can be edited', () => {
    assert.equal(isInEditWindow(TODAY, TODAY), true)
    assert.equal(isInEditWindow('2026-12-06', TODAY), true) // 6 days ago
    assert.equal(isInEditWindow('2026-12-05', TODAY), false) // 7 days ago
    assert.equal(isInEditWindow('2026-12-13', TODAY), false) // tomorrow
  })
})

describe('daySummary', () => {
  const habits = [
    { ...daily(), logs: done('2026-12-10') },
    { ...water, logs: [valueLog('2026-12-10', 500), valueLog('2026-12-11', 2500)] },
    { ...daily({ createdDate: '2026-12-11' }), logs: [] },
  ]

  test('counts active, logged and successful habits of one day', () => {
    // 10 Dec: the third habit did not exist yet; water is logged, but below the target.
    assert.deepEqual(daySummary(habits, '2026-12-10'), { active: 2, logged: 2, successful: 1 })
    assert.deepEqual(daySummary(habits, '2026-12-11'), { active: 3, logged: 1, successful: 1 })
  })

  test('a day before all habits has nothing active', () => {
    assert.deepEqual(daySummary([{ ...daily({ createdDate: '2026-12-11' }), logs: [] }], '2026-12-01'), {
      active: 0,
      logged: 0,
      successful: 0,
    })
  })
})
