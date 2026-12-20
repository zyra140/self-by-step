// Data for the charts on the Statistics screen (step 8).
// Pure functions, like streaks.js: everything comes in parameters, so they are easy to test.
//
// Data shapes: habit and log as in streaks.js; each habit here also has `logs`
// and `lastDate` (today, or the archive day for an archived habit).
import { addDays, isDaySuccess, weekStart } from './streaks.js'

// All dates from `from` to `to`, inclusive.
function dateRange(from, to) {
  const dates = []
  for (let date = from; date <= to; date = addDays(date, 1)) dates.push(date)
  return dates
}

// The log of one date, or undefined.
function logOn(habit, date) {
  return habit.logs.find((log) => log.logDate === date)
}

// "Udane nawyki" chart: for every day from `from` to `today`, how many habits existed that day
// (created on or before it, not archived yet and not skipped) and how many of them were a success.
// e.g. [{ date: '2026-12-10', active: 6, successful: 4 }, ...]
// Today is included as it is now (the day is still in progress).
export function successSeries(habits, from, today) {
  return dateRange(from, today).map((date) => {
    let active = 0
    let successful = 0
    for (const habit of habits) {
      if (habit.createdDate > date || habit.lastDate < date) continue
      const log = logOn(habit, date)
      if (log?.skipped) continue // a planned rest day (step 10a): left out, like in daySummary()
      active++
      if (isDaySuccess(habit, log)) successful++
    }
    return { date, active, successful }
  })
}

// Chart of one numeric habit: its value on every day from `from` (or its creation day, if later)
// to `today`. A day without a value has value null (a gap in the chart).
// e.g. [{ date: '2026-12-10', value: 1750, success: false }, ...]
export function valueSeries(habit, from, today) {
  const start = from > habit.createdDate ? from : habit.createdDate
  return dateRange(start, today).map((date) => {
    const log = logOn(habit, date)
    const value = log?.value ?? null
    return { date, value, success: value === null ? null : isDaySuccess(habit, log) }
  })
}

// Groups daily points into weeks (Monday-Sunday) for the "Wszystko" period, where daily points
// would be too many. Each listed key becomes the average per day in the week, over the days
// where it is not null (rounded to 1 decimal place). `date` becomes the Monday of the week,
// `days` = how many days had a value of the first key. Weeks without any value keep null (a gap).
// e.g. weeklyAverages(points, ['value']) -> [{ date: '2026-12-07', value: 1820.5, days: 5 }, ...]
export function weeklyAverages(points, keys) {
  const weeks = new Map() // Monday -> the points of that week
  for (const point of points) {
    const monday = weekStart(point.date)
    if (!weeks.has(monday)) weeks.set(monday, [])
    weeks.get(monday).push(point)
  }

  return [...weeks].map(([monday, days]) => {
    const week = { date: monday, days: days.filter((day) => day[keys[0]] !== null).length }
    for (const key of keys) {
      const values = days.map((day) => day[key]).filter((value) => value !== null)
      const sum = values.reduce((total, value) => total + value, 0)
      week[key] = values.length > 0 ? Math.round((sum / values.length) * 10) / 10 : null
    }
    return week
  })
}

// For the "Dni tygodnia" chart: a copy of a weekly habit where days without a log become planned rest days
// (skipped), so e.g. a gym habit done Monday-Thursday does not lower the weekend bars.
// The empty days of a week are rest only when they fit in what the goal leaves free: empty + skipped days
// <= 7 - daysPerWeek (4x a week -> at most 3). With more empty days they all stay unsuccessful, so not
// logging anything never improves the chart. Days marked as "not done" always count. Daily habits have no
// rest days. Only for this chart: streaks, completion rate and penalties do not use it.
export function withRestDays(habit) {
  if (habit.daysPerWeek === 7) return habit
  const restLogs = []
  for (let monday = weekStart(habit.createdDate); monday <= habit.lastDate; monday = addDays(monday, 7)) {
    const days = dateRange(monday, addDays(monday, 6)).filter(
      (date) => date >= habit.createdDate && date <= habit.lastDate,
    )
    const empty = days.filter((date) => !logOn(habit, date))
    const skipped = days.filter((date) => logOn(habit, date)?.skipped)
    if (empty.length + skipped.length <= 7 - habit.daysPerWeek) {
      restLogs.push(...empty.map((logDate) => ({ logDate, completed: false, value: null, skipped: true })))
    }
  }
  return { ...habit, logs: [...habit.logs, ...restLogs] }
}

// One weekday in detail (a click on a bar of the "Dni tygodnia" chart): which habits were done on which
// dates, e.g. all Wednesdays of the period. The same rules as the chart (withRestDays(), without today),
// so `rate` is always the same as the height of the bar.
// Returns { dates, habits: [{ id, ..., statuses }], active, successful, rate }; `statuses` has one item per date:
//   'done', 'failed' (a log, but no success), 'empty' (no log), 'skipped' (skipped or a rest day),
//   null (the habit did not exist yet or was already archived).
// Habits without any day in the period are left out.
export function weekdayDetails(habits, weekday, from, today) {
  const dates = dateRange(from, addDays(today, -1)).filter(
    (date) => (new Date(`${date}T00:00:00Z`).getUTCDay() || 7) === weekday, // getUTCDay: 0 = Sunday -> 7
  )
  const rows = habits.map((habit) => {
    const withRest = withRestDays(habit)
    const statuses = dates.map((date) => {
      if (habit.createdDate > date || habit.lastDate < date) return null
      const log = logOn(withRest, date)
      if (!log) return 'empty'
      if (log.skipped) return 'skipped'
      return isDaySuccess(habit, log) ? 'done' : 'failed'
    })
    const { id, name, icon, color, archived } = habit
    return { id, name, icon, color, archived, statuses }
  })
  const all = rows.flatMap((row) => row.statuses)
  const successful = all.filter((status) => status === 'done').length
  const active = all.filter((status) => status !== null && status !== 'skipped').length
  return {
    dates,
    habits: rows.filter((row) => row.statuses.some((status) => status !== null)),
    active,
    successful,
    rate: active > 0 ? Math.round((successful / active) * 100) : null,
  }
}

// "Dni tygodnia" chart: the daily points of successSeries() summed per weekday, Monday first.
// rate = successful / active in percent (null when the weekday had no active habits).
// The points come from habits after withRestDays(). Today is left out, because the day is still in progress and would lower its weekday.
// e.g. [{ weekday: 1, active: 24, successful: 18, rate: 75 }, ...] (1 = Monday ... 7 = Sunday)
export function weekdaySeries(successPoints, today) {
  const weekdays = [1, 2, 3, 4, 5, 6, 7].map((weekday) => ({ weekday, active: 0, successful: 0 }))
  for (const point of successPoints) {
    if (point.date >= today) continue
    const dayOfWeek = new Date(`${point.date}T00:00:00Z`).getUTCDay() // 0 = Sunday
    const entry = weekdays[(dayOfWeek + 6) % 7] // Monday -> 0 ... Sunday -> 6
    entry.active += point.active
    entry.successful += point.successful
  }
  return weekdays.map((entry) => ({
    ...entry,
    rate: entry.active > 0 ? Math.round((entry.successful / entry.active) * 100) : null,
  }))
}
