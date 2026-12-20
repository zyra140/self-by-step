// Unit tests for the chart data. Run: npm test (in server/).
// Calendar: 2026-12-12 is a Saturday; 2026-12-07 and 2026-11-30 are Mondays.
import assert from 'node:assert/strict'
import { describe, test } from 'node:test'
import { successSeries, valueSeries, weekdayDetails, weekdaySeries, weeklyAverages, withRestDays } from './charts.js'

const TODAY = '2026-12-12'
const done = (...dates) => dates.map((logDate) => ({ logDate, completed: true, value: null }))
const valueLog = (logDate, value) => ({ logDate, completed: true, value })
const habit = (extra) => ({
  kind: 'do',
  targetValue: null,
  daysPerWeek: 7,
  createdDate: '2026-12-01',
  lastDate: TODAY,
  logs: [],
  ...extra,
})

describe('successSeries', () => {
  test('counts existing and successful habits for every day', () => {
    const habits = [
      habit({ logs: done('2026-12-10', '2026-12-11') }),
      habit({ createdDate: '2026-12-11', logs: done('2026-12-11') }),
    ]
    assert.deepEqual(successSeries(habits, '2026-12-10', TODAY), [
      { date: '2026-12-10', active: 1, successful: 1 }, // the second habit did not exist yet
      { date: '2026-12-11', active: 2, successful: 2 },
      { date: '2026-12-12', active: 2, successful: 0 }, // today, nothing done yet
    ])
  })

  test('a skipped day (step 10a) is left out of the active habits', () => {
    const habits = [
      habit({ logs: done('2026-12-11') }),
      habit({ daysPerWeek: 3, logs: [{ logDate: '2026-12-11', completed: false, value: null, skipped: true }] }),
    ]
    assert.deepEqual(successSeries(habits, '2026-12-11', '2026-12-11'), [
      { date: '2026-12-11', active: 1, successful: 1 },
    ])
  })

  test('an archived habit counts only until its last day', () => {
    const habits = [habit({ lastDate: '2026-12-10', logs: done('2026-12-10') })]
    assert.deepEqual(
      successSeries(habits, '2026-12-10', '2026-12-11').map((day) => day.active),
      [1, 0],
    )
  })

  test('uses the day success rules (numeric target, avoid limit)', () => {
    const habits = [
      habit({ targetValue: 2000, logs: [valueLog('2026-12-11', 1500)] }),
      habit({ kind: 'avoid', targetValue: 2, logs: [valueLog('2026-12-11', 2)] }),
    ]
    assert.deepEqual(successSeries(habits, '2026-12-11', '2026-12-11'), [
      { date: '2026-12-11', active: 2, successful: 1 },
    ])
  })
})

describe('valueSeries', () => {
  const water = habit({ targetValue: 2000, logs: [valueLog('2026-12-10', 2500), valueLog('2026-12-12', 500)] })

  test('one point per day, null for days without a value', () => {
    assert.deepEqual(valueSeries(water, '2026-12-10', TODAY), [
      { date: '2026-12-10', value: 2500, success: true },
      { date: '2026-12-11', value: null, success: null },
      { date: '2026-12-12', value: 500, success: false },
    ])
  })

  test('starts on the creation day when it is later than `from`', () => {
    const points = valueSeries({ ...water, createdDate: '2026-12-11' }, '2026-12-01', TODAY)
    assert.equal(points[0].date, '2026-12-11')
    assert.equal(points.length, 2)
  })
})

describe('weeklyAverages', () => {
  test('averages each key per week, skipping null values', () => {
    const points = [
      { date: '2026-12-05', value: 1000 }, // Saturday of the week of 30 Nov
      { date: '2026-12-06', value: null },
      { date: '2026-12-07', value: 2000 }, // Monday
      { date: '2026-12-08', value: 2500 },
      { date: '2026-12-09', value: 1500 },
    ]
    assert.deepEqual(weeklyAverages(points, ['value']), [
      { date: '2026-11-30', days: 1, value: 1000 },
      { date: '2026-12-07', days: 3, value: 2000 },
    ])
  })

  test('a week without values keeps null', () => {
    assert.deepEqual(weeklyAverages([{ date: '2026-12-07', value: null }], ['value']), [
      { date: '2026-12-07', days: 0, value: null },
    ])
  })

  test('several keys and rounding to 1 decimal place', () => {
    const points = [
      { date: '2026-12-07', active: 3, successful: 1 },
      { date: '2026-12-08', active: 3, successful: 2 },
      { date: '2026-12-09', active: 3, successful: 2 },
    ]
    assert.deepEqual(weeklyAverages(points, ['successful', 'active']), [
      { date: '2026-12-07', days: 3, successful: 1.7, active: 3 },
    ])
  })
})

describe('withRestDays', () => {
  // The full week Monday 2026-11-30 - Sunday 2026-12-06, a habit 4 times a week (3 free days).
  const weekly = (logs) => habit({ daysPerWeek: 4, createdDate: '2026-11-30', lastDate: '2026-12-06', logs })
  const restDates = (item) => withRestDays(item).logs.filter((log) => log.skipped).map((log) => log.logDate)

  test('empty days are rest days when the weekly goal is met', () => {
    const logs = done('2026-11-30', '2026-12-01', '2026-12-02', '2026-12-03')
    assert.deepEqual(restDates(weekly(logs)), ['2026-12-04', '2026-12-05', '2026-12-06'])
  })

  test('days marked as not done still count, the empty ones are rest days', () => {
    const logs = [
      ...done('2026-11-30', '2026-12-01', '2026-12-02'),
      { logDate: '2026-12-03', completed: false, value: null },
    ]
    assert.deepEqual(restDates(weekly(logs)), ['2026-12-04', '2026-12-05', '2026-12-06'])
  })

  test('too many empty days: none of them is a rest day', () => {
    assert.deepEqual(restDates(weekly(done('2026-11-30', '2026-12-01', '2026-12-02'))), [])
  })

  test('skipped days use up the free days', () => {
    const skip = { logDate: '2026-12-04', completed: false, value: null, skipped: true }
    const logs = [...done('2026-11-30', '2026-12-01', '2026-12-02'), skip]
    assert.deepEqual(restDates(weekly(logs)), ['2026-12-04']) // 3 empty + 1 skipped > 3
  })

  test('a daily habit has no rest days', () => {
    const daily = habit({ logs: done('2026-12-01') })
    assert.equal(withRestDays(daily), daily)
  })
})

describe('weekdayDetails', () => {
  // Wednesdays: 2026-12-02 and 2026-12-09; TODAY (2026-12-12) is a Saturday.
  const daily = habit({
    id: 1,
    logs: [...done('2026-12-02'), { logDate: '2026-12-09', completed: false, value: null }],
  })

  test('gives the status of every habit on every date of the weekday', () => {
    const later = habit({ id: 2, createdDate: '2026-12-03' })
    const result = weekdayDetails([daily, later], 3, '2026-12-01', TODAY)
    assert.deepEqual(result.dates, ['2026-12-02', '2026-12-09'])
    assert.deepEqual(result.habits.map((row) => row.statuses), [['done', 'failed'], [null, 'empty']])
    assert.deepEqual([result.successful, result.active, result.rate], [1, 3, 33])
  })

  test('a rest day of a weekly habit is skipped and does not count', () => {
    // week 11-30..12-06: 4 of 4 done, so Sunday 12-06 is a rest day
    const gym = habit({
      daysPerWeek: 4,
      createdDate: '2026-11-30',
      logs: done('2026-11-30', '2026-12-01', '2026-12-02', '2026-12-03'),
    })
    const result = weekdayDetails([gym], 7, '2026-11-30', TODAY)
    assert.deepEqual(result.habits[0].statuses, ['skipped'])
    assert.equal(result.rate, null)
  })

  test('leaves out today and habits without any day', () => {
    const result = weekdayDetails([daily, habit({ createdDate: TODAY })], 6, '2026-12-01', TODAY)
    assert.deepEqual(result.dates, ['2026-12-05'])
    assert.equal(result.habits.length, 1)
  })

  test('the rate is the same as on the chart', () => {
    const habits = [daily, habit({ daysPerWeek: 3, logs: done('2026-12-01', '2026-12-04', '2026-12-09') })]
    const chart = weekdaySeries(successSeries(habits.map(withRestDays), '2026-12-01', TODAY), TODAY)
    for (const bar of chart) {
      const { active, successful, rate } = weekdayDetails(habits, bar.weekday, '2026-12-01', TODAY)
      assert.deepEqual({ weekday: bar.weekday, active, successful, rate }, bar)
    }
  })
})

describe('weekdaySeries', () => {
  // 2026-11-30 and 2026-12-07 are Mondays, 2026-12-12 (TODAY) is a Saturday.
  const point = (date, active, successful) => ({ date, active, successful })

  test('sums the days per weekday, Monday first', () => {
    const result = weekdaySeries(
      [point('2026-11-30', 2, 2), point('2026-12-07', 2, 1), point('2026-12-06', 4, 1)],
      TODAY,
    )
    assert.equal(result.length, 7)
    assert.deepEqual(result[0], { weekday: 1, active: 4, successful: 3, rate: 75 }) // two Mondays
    assert.deepEqual(result[6], { weekday: 7, active: 4, successful: 1, rate: 25 }) // Sunday
    assert.deepEqual(result[1], { weekday: 2, active: 0, successful: 0, rate: null }) // no data
  })

  test('leaves out today, which is still in progress', () => {
    const result = weekdaySeries([point('2026-12-05', 2, 2), point(TODAY, 2, 0)], TODAY)
    assert.deepEqual(result[5], { weekday: 6, active: 2, successful: 2, rate: 100 })
  })
})
