// Unit tests for habit success rules and streaks. Run: npm test (in server/).
// "Today" is always passed explicitly, so the results do not depend on when the tests run.
// Calendar used below: 2026-12-12 is a Saturday; Mondays: 11-23, 11-30, 12-07, 12-14, 12-21, 12-28.
import assert from 'node:assert/strict'
import { describe, test } from 'node:test'
import {
  addDays,
  averageValue,
  calendarDays,
  canSkip,
  completionRate,
  currentStreak,
  dateInTimeZone,
  daySummary,
  isDaySuccess,
  isInEditWindow,
  longestStreak,
  skipsInWeek,
  weekProgress,
  weekStart,
  dayStatuses,
  weekStatuses,
  withAutoMarks,
} from './streaks.js'

const TODAY = '2026-12-12' // Saturday

// Yes/no logs for the given dates.
const done = (...dates) => dates.map((logDate) => ({ logDate, completed: true, value: null }))
// Numeric log for one date.
const valueLog = (logDate, value) => ({ logDate, completed: true, value })
// "Not done" and "skipped" logs (step 10a).
const missed = (...dates) => dates.map((logDate) => ({ logDate, completed: false, value: null, skipped: false }))
const skipped = (...dates) => dates.map((logDate) => ({ logDate, completed: false, value: null, skipped: true }))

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

describe('withAutoMarks (days left unmarked)', () => {
  // Only the added marks, as 'MM-DD' -> 'rest' | 'failed'.
  const marks = (habit, logs, end = TODAY) =>
    Object.fromEntries(
      withAutoMarks(habit, logs, end)
        .filter((log) => log.auto)
        .map((log) => [log.logDate.slice(5), log.skipped ? 'rest' : 'failed']),
    )

  // the marks from 2026-11-30 on, for a habit added a week earlier (the first week has its own rule)
  const secondWeek = (habit, logs) =>
    Object.fromEntries(Object.entries(marks(habit, logs, '2026-12-07')).filter(([day]) => day >= '11-30'))

  test('daily habit: an unmarked past day has failed, today is still open', () => {
    const habit = daily({ createdDate: '2026-12-08' })
    assert.deepEqual(marks(habit, done('2026-12-08', '2026-12-10')), { '12-09': 'failed', '12-11': 'failed' })
  })

  test('the day the habit was added is never failed', () => {
    assert.deepEqual(marks(daily({ createdDate: '2026-12-10' }), []), { '12-10': 'rest', '12-11': 'failed' })
    assert.deepEqual(marks(daily({ createdDate: TODAY }), []), {})
  })

  test('weekly habit: rest days first, failed when the free days run out', () => {
    // 4x a week, done on Mon, Wed, Fri: Tue, Thu, Sat are rest days, Sunday has failed
    const logs = done('2026-11-30', '2026-12-02', '2026-12-04')
    assert.deepEqual(secondWeek(weekly(4, { createdDate: '2026-11-23' }), logs), {
      '12-01': 'rest', '12-03': 'rest', '12-05': 'rest', '12-06': 'failed',
    })
  })

  test('weekly habit: days skipped by the user use up the free days, also later in the week', () => {
    const logs = [...done('2026-11-30', '2026-12-01', '2026-12-02'), ...skipped('2026-12-05', '2026-12-06')]
    assert.deepEqual(secondWeek(weekly(4, { createdDate: '2026-11-23' }), logs), {
      '12-03': 'rest', '12-04': 'failed',
    })
  })

  test('weekly habit: the goal was reached, so every unmarked day is rest', () => {
    const logs = done('2026-11-30', '2026-12-01', '2026-12-02', '2026-12-03')
    const result = secondWeek(weekly(4, { createdDate: '2026-11-23' }), logs)
    assert.deepEqual(Object.values(result), ['rest', 'rest', 'rest'])
  })

  test('weekly habit: nothing fails by itself in the first week, partial or full', () => {
    const addedThursday = weekly(6, { createdDate: '2026-12-03' })
    assert.deepEqual(Object.values(marks(addedThursday, [], '2026-12-07')), ['rest', 'rest', 'rest', 'rest'])
    const addedMonday = weekly(6, { createdDate: '2026-11-30' })
    assert.deepEqual([...new Set(Object.values(marks(addedMonday, [], '2026-12-07')))], ['rest'])
    assert.equal(marks(addedMonday, [], '2026-12-10')['12-08'], 'failed') // one rest day a week from the second week
  })

  test('archived habit: no marks from the archive day on', () => {
    assert.deepEqual(marks(daily({ createdDate: '2026-12-08' }), [], '2026-12-10'), { '12-08': 'rest', '12-09': 'failed' })
  })

  test('streaks stay the same, because an unmarked day was never a success', () => {
    const logs = done('2026-12-08', '2026-12-10', '2026-12-11')
    assert.deepEqual(currentStreak(daily(), withAutoMarks(daily(), logs, TODAY), TODAY), currentStreak(daily(), logs, TODAY))
  })

  test('the number of skips used never exceeds the limit', () => {
    const habit = weekly(6, { createdDate: '2026-12-10' }) // Thursday of the current week
    assert.deepEqual(skipsInWeek(habit, withAutoMarks(habit, [], TODAY), TODAY), { used: 1, allowed: 1 })
  })
})

describe('weekStatuses and dayStatuses', () => {
  const statusList = (...args) => Object.values(weekStatuses(...args))

  // TODAY is a Saturday: the week is 12-07 (Monday) .. 12-13 (Sunday).
  const gym = { kind: 'do', targetValue: null, daysPerWeek: 4, createdDate: '2026-12-01' }
  const water = { kind: 'do', targetValue: 2000, daysPerWeek: 7, createdDate: '2026-12-11' }

  test('every kind of day, Monday first (unmarked past days come from withAutoMarks)', () => {
    const skipped = { logDate: '2026-12-09', completed: false, value: null, skipped: true }
    const logs = [...done('2026-12-07'), ...missed('2026-12-08'), skipped]
    assert.deepEqual(statusList(gym, withAutoMarks(gym, logs, TODAY), TODAY), [
      'done', 'failed', 'skipped', 'skipped', 'skipped', 'open', 'future',
    ])
  })

  test('today: done or marked as not done is no longer open', () => {
    assert.equal(statusList(gym, done(TODAY), TODAY)[5], 'done')
    assert.equal(statusList(gym, missed(TODAY), TODAY)[5], 'failed')
  })

  test('numeric habit: a low value fails a past day, but today is still open; null before creation', () => {
    const logs = [valueLog('2026-12-11', 500), valueLog(TODAY, 500)]
    assert.deepEqual(statusList(water, logs, TODAY), [null, null, null, null, 'failed', 'open', 'future'])
  })

  test('a daily limit already exceeded today has failed', () => {
    const coffee = { ...water, kind: 'avoid', targetValue: 2 }
    assert.equal(statusList(coffee, [valueLog(TODAY, 3)], TODAY)[5], 'failed')
  })

  test('any range, with dates as keys', () => {
    const habit = { ...gym, createdDate: '2026-12-09' }
    assert.deepEqual(dayStatuses(habit, done('2026-12-09'), '2026-12-08', '2026-12-09', TODAY), {
      '2026-12-08': null, '2026-12-09': 'done',
    })
  })

  test('archived habit: the archive day has no status when nothing was marked', () => {
    const habit = { ...water, createdDate: '2026-12-08', archived: true }
    const logs = withAutoMarks(habit, [], '2026-12-10')
    assert.deepEqual(Object.values(dayStatuses(habit, logs, '2026-12-08', '2026-12-10', TODAY)), ['skipped', 'failed', null])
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
    assert.deepEqual(daySummary(habits, '2026-12-10'), { active: 2, logged: 2, successful: 1, skipped: 0 })
    assert.deepEqual(daySummary(habits, '2026-12-11'), { active: 3, logged: 1, successful: 1, skipped: 0 })
  })

  test('a day before all habits has nothing active', () => {
    assert.deepEqual(daySummary([{ ...daily({ createdDate: '2026-12-11' }), logs: [] }], '2026-12-01'), {
      active: 0,
      logged: 0,
      successful: 0,
      skipped: 0,
    })
  })

  test('a skipped habit is left out, a "not done" log counts as logged', () => {
    const dayHabits = [
      { ...daily(), logs: done('2026-12-10') },
      { ...weekly(3), logs: skipped('2026-12-10') },
      { ...daily(), logs: missed('2026-12-10') },
    ]
    assert.deepEqual(daySummary(dayHabits, '2026-12-10'), { active: 2, logged: 2, successful: 1, skipped: 1 })
  })

  test('everything done except a skipped habit = a full day', () => {
    const dayHabits = [
      { ...daily(), logs: done('2026-12-10') },
      { ...weekly(3), logs: skipped('2026-12-10') },
    ]
    const summary = daySummary(dayHabits, '2026-12-10')
    assert.equal(summary.successful, summary.active)
  })
})

describe('calendarDays (History calendar)', () => {
  const habits = [{ ...daily(), logs: done('2026-12-04', '2026-12-10') }]

  test('returns one summary per day with the edit window flag', () => {
    const days = calendarDays(habits, '2026-12-04', '2026-12-07', TODAY)
    assert.deepEqual(
      days.map((day) => day.date),
      ['2026-12-04', '2026-12-05', '2026-12-06', '2026-12-07'],
    )
    assert.deepEqual(days[0], {
      date: '2026-12-04', active: 1, logged: 1, successful: 1, skipped: 0, editable: false, isPast: true,
    })
    // The window is today and the 6 days before: 5 Dec is the last day outside it, 6 Dec the first inside.
    assert.equal(days[1].editable, false)
    assert.equal(days[2].editable, true)
  })

  test('stops at today, even when the range goes further', () => {
    const days = calendarDays(habits, '2026-12-10', '2026-12-31', TODAY)
    assert.equal(days.length, 3)
    assert.equal(days.at(-1).date, TODAY)
  })

  test('a range that starts after today is empty', () => {
    assert.deepEqual(calendarDays(habits, '2026-12-14', '2026-12-20', TODAY), [])
  })
})

describe('skipped and "not done" days (step 10a)', () => {
  test('neither a skipped nor a "not done" day is a success', () => {
    assert.equal(isDaySuccess(daily(), missed(TODAY)[0]), false)
    assert.equal(isDaySuccess(weekly(3), skipped(TODAY)[0]), false)
    const skippedValue = { logDate: TODAY, completed: false, value: null, skipped: true }
    assert.equal(isDaySuccess({ ...water, daysPerWeek: 3 }, skippedValue), false)
  })

  test('daily habits cannot skip', () => {
    assert.equal(skipsInWeek(daily(), [], TODAY), null)
    assert.equal(canSkip(daily(), [], TODAY), false)
  })

  test('allowed skips = 7 - days per week, counted in the week of the date (Mon-Sun)', () => {
    // week of 7-13 Dec; 6 Dec (Sunday) belongs to the week before
    const logs = [...skipped('2026-12-06', '2026-12-07', '2026-12-09'), ...done('2026-12-08')]
    assert.deepEqual(skipsInWeek(weekly(3), logs, TODAY), { used: 2, allowed: 4 })
    assert.deepEqual(skipsInWeek(weekly(6), [], TODAY), { used: 0, allowed: 1 })
  })

  test('canSkip stops at the limit', () => {
    const habit = weekly(5) // 2 skips a week
    assert.equal(canSkip(habit, skipped('2026-12-07'), TODAY), true)
    assert.equal(canSkip(habit, skipped('2026-12-07', '2026-12-08'), TODAY), false)
    // a new week starts a new limit
    assert.equal(canSkip(habit, skipped('2026-12-07', '2026-12-08'), '2026-12-14'), true)
  })

  test('skips do not change the weekly streak: the week still needs its successful days', () => {
    // 3x a week; week of 30 Nov: 3 done + 4 skipped = success; week of 7 Dec: 2 done + 4 skipped = not yet
    const logs = [
      ...done('2026-11-30', '2026-12-02', '2026-12-04'),
      ...skipped('2026-12-01', '2026-12-03', '2026-12-05', '2026-12-06'),
      ...done('2026-12-07', '2026-12-09'),
      ...skipped('2026-12-08', '2026-12-10', '2026-12-11', '2026-12-12'),
    ]
    const habit = weekly(3, { createdDate: '2026-11-30' })
    assert.deepEqual(currentStreak(habit, logs, TODAY), { count: 1, unit: 'week' })
    assert.deepEqual(weekProgress(habit, logs, TODAY), { done: 2, required: 3, isFirstWeek: false })
  })
})

describe('completionRate', () => {
  const LAST_7 = addDays(TODAY, -6) // 2026-12-06

  test('daily habit: successful days / counted days', () => {
    // 6-11 Dec counted (today not done yet), 3 successful -> 3/6
    const result = completionRate(daily(), done('2026-12-06', '2026-12-08', '2026-12-11'), LAST_7, TODAY)
    assert.deepEqual(result, { successfulDays: 3, countedDays: 6, expectedDays: 6, percent: 50 })
  })

  test('today counts only when it is already a success', () => {
    const result = completionRate(daily(), done('2026-12-06', TODAY), LAST_7, TODAY)
    assert.equal(result.countedDays, 7)
    assert.equal(result.successfulDays, 2)
    assert.equal(result.percent, 29) // 2/7
  })

  test('weekly habit: expected days are proportional to days per week', () => {
    // 4x a week over 28 counted days (14 Nov - 11 Dec): expected 16; 12 successful -> 75%
    const dates = ['2026-11-14', '2026-11-16', '2026-11-18', '2026-11-20', '2026-11-23', '2026-11-25',
      '2026-11-27', '2026-11-30', '2026-12-02', '2026-12-04', '2026-12-07', '2026-12-09']
    const result = completionRate(weekly(4), done(...dates), '2026-11-14', TODAY)
    assert.deepEqual(result, { successfulDays: 12, countedDays: 28, expectedDays: 16, percent: 75 })
  })

  test('the rate is capped at 100%', () => {
    // 3x a week, 7 counted days with a success every day: 7 / 3 -> capped at 100
    const dates = ['2026-12-06', '2026-12-07', '2026-12-08', '2026-12-09', '2026-12-10', '2026-12-11', TODAY]
    assert.equal(completionRate(weekly(3), done(...dates), LAST_7, TODAY).percent, 100)
  })

  test('counts only the days since the habit was added', () => {
    const habit = daily({ createdDate: '2026-12-10' })
    const result = completionRate(habit, done('2026-12-10', '2026-12-11'), LAST_7, TODAY)
    assert.deepEqual(result, { successfulDays: 2, countedDays: 2, expectedDays: 2, percent: 100 })
  })

  test('from = null means the whole history', () => {
    const habit = daily({ createdDate: '2026-12-01' })
    assert.equal(completionRate(habit, done('2026-12-01'), null, TODAY).countedDays, 11) // 1-11 Dec
  })

  test('a habit added today and not done yet has no rate', () => {
    const result = completionRate(daily({ createdDate: TODAY }), [], LAST_7, TODAY)
    assert.deepEqual(result, { successfulDays: 0, countedDays: 0, expectedDays: 0, percent: null })
  })

  test('numeric habits use the target, missing logs count as failures', () => {
    const logs = [valueLog('2026-12-10', 2500), valueLog('2026-12-11', 1500)]
    const habit = { ...water, createdDate: '2026-12-09' }
    assert.equal(completionRate(habit, logs, LAST_7, TODAY).percent, 33) // 1 of 3 days (9-11 Dec)
  })
})

describe('averageValue', () => {
  test('yes/no habits have no average', () => {
    assert.equal(averageValue(daily(), done('2026-12-10'), null, TODAY), null)
  })

  test('averages only the days with a value, inside the period', () => {
    const logs = [valueLog('2026-11-01', 9000), valueLog('2026-12-10', 1500), valueLog('2026-12-11', 2000)]
    assert.deepEqual(averageValue(water, logs, addDays(TODAY, -6), TODAY), { value: 1750, loggedDays: 2 })
  })

  test("today's value counts only when today is already a success", () => {
    const logs = [valueLog('2026-12-11', 2000), valueLog(TODAY, 500)] // today below the target
    assert.deepEqual(averageValue(water, logs, null, TODAY), { value: 2000, loggedDays: 1 })
    const avoidLogs = [valueLog('2026-12-11', 4), valueLog(TODAY, 1)] // 1 coffee is within the limit
    assert.deepEqual(averageValue(coffee, avoidLogs, null, TODAY), { value: 2.5, loggedDays: 2 })
  })

  test('no values in the period gives value null', () => {
    assert.deepEqual(averageValue(water, [], null, TODAY), { value: null, loggedDays: 0 })
  })

  test('rounds to one decimal place', () => {
    const logs = [valueLog('2026-12-09', 1), valueLog('2026-12-10', 1), valueLog('2026-12-11', 2)]
    assert.deepEqual(averageValue(coffee, logs, null, TODAY), { value: 1.3, loggedDays: 3 })
  })
})

describe('longestStreak', () => {
  test('daily habit: the longest run of successful days', () => {
    const logs = done('2026-12-01', '2026-12-02', '2026-12-03', '2026-12-05', '2026-12-06')
    assert.deepEqual(longestStreak(daily(), logs, TODAY), { count: 3, unit: 'day' })
  })

  test('the record can be the current streak, including today', () => {
    const logs = done('2026-12-01', '2026-12-10', '2026-12-11', TODAY)
    assert.deepEqual(longestStreak(daily(), logs, TODAY), { count: 3, unit: 'day' })
  })

  test('no successful days gives 0', () => {
    assert.deepEqual(longestStreak(daily({ createdDate: '2026-12-01' }), [], TODAY), { count: 0, unit: 'day' })
  })

  test('weekly habit: the longest run of successful weeks', () => {
    // 2x a week: weeks of 16 Nov and 23 Nov successful, 30 Nov failed, 7 Dec successful
    const logs = done('2026-11-16', '2026-11-17', '2026-11-23', '2026-11-24', '2026-11-30', '2026-12-07', '2026-12-08')
    const habit = weekly(2, { createdDate: '2026-11-16' })
    assert.deepEqual(longestStreak(habit, logs, TODAY), { count: 2, unit: 'week' })
  })

  test('the current week counts when it is already a success', () => {
    const logs = done('2026-11-30', '2026-12-01', '2026-12-07', '2026-12-08')
    const habit = weekly(2, { createdDate: '2026-11-30' })
    assert.deepEqual(longestStreak(habit, logs, TODAY), { count: 2, unit: 'week' })
  })

  test('the record is never shorter than the current streak', () => {
    const logs = done('2026-12-08', '2026-12-09', '2026-12-10', '2026-12-11')
    const habit = daily({ createdDate: '2026-12-01' })
    assert.equal(longestStreak(habit, logs, TODAY).count, currentStreak(habit, logs, TODAY).count)
  })
})
