import { useState } from 'react'
import { Bar, BarChart, CartesianGrid, ReferenceArea, ResponsiveContainer, XAxis, YAxis } from 'recharts'
import { ChartTable } from './ChartParts.jsx'
import DayPreview from './DayPreview.jsx'
import { axisLabel, axisProps, axisWidth, cssVar, niceTicks, pointLabel } from './chartUtils.js'

// "Udane nawyki" chart (7 and 30 days; "Wszystko" shows TrendChart instead): one bar per day. The height of the bar is the number
// of habits that counted that day, the green part the successful ones and the light red part the rest,
// so it reads like "4/6" in the History calendar (a day with nothing successful is a red bar, not a gap).
// Skipped and rest days are left out (not in `active`), so a weekly habit does not look failed on them.
// The last point is today: the day is not over, so only its successful part is drawn (the rest is not failed yet).
// Pointing at a bar (mouse) or tapping it (phone) shows that day in the preview below the chart (DayPreview),
// which links to the day in History; the chosen bar has a light band behind it. At first the preview shows today.
//   points = [{ date, active, successful }] (chart.success), habits = chart.days, both from GET /api/habits/stats
// A label on the X axis; today's label is "dziś" in bold, so today stands out without an extra bar.
function DayTick({ x, y, payload, today, label }) {
  const isToday = payload.value === today
  return (
    <text
      x={x}
      y={y + 12}
      textAnchor="middle"
      fontSize={12}
      fontWeight={isToday ? 700 : 400}
      fill={cssVar(isToday ? '--color-text' : '--color-text-secondary')}
    >
      {label(payload.value)}
    </text>
  )
}

export default function SuccessChart({ points, habits }) {
  const axes = axisProps()
  // at least 0-4, so a count of 1 or 2 habits gets whole numbers on the axis, not 0.25, 0.5, ...
  const ticks = niceTicks(Math.max(4, ...points.map((point) => point.active)))
  const lastIndex = points.length - 1
  const [chosen, setChosen] = useState(lastIndex) // index of the day in the preview
  const index = Math.min(chosen, lastIndex) // the period may change to a shorter one

  // The bar under the pointer, from its position: the grid area is points.length equal columns.
  // (Recharts' own events know the bar only after a hover, so the first tap on a phone would do nothing.)
  function choose(event) {
    const grid = event.currentTarget.querySelector('.recharts-cartesian-grid')?.getBoundingClientRect()
    if (!grid || event.clientX < grid.left || event.clientX > grid.right) return
    setChosen(Math.min(lastIndex, Math.floor(((event.clientX - grid.left) / grid.width) * points.length)))
  }

  // The upper part of a bar: failed habits of a day that is over (none for today, still in progress)
  const data = points.map((point, i) => {
    const rest = point.active - point.successful
    return { ...point, failed: i === lastIndex ? 0 : rest }
  })

  // The text of an X axis label: "dziś" for today, else a weekday or a date
  const tickLabel = (date) => (date === points[lastIndex].date ? 'dziś' : axisLabel(date, 'day', points.length))

  // One line of text per point, used by the table for screen readers.
  const describe = (point, i) => `${point.successful} z ${point.active} nawyków${i === lastIndex ? ' (dzień trwa)' : ''}`

  return (
    <figure className="card chart">
      <figcaption className="chart__title">
        Udane nawyki{' '}
        <span className="chart__subtitle">
          <span className="chart__swatch chart__swatch--done" aria-hidden="true" /> udane{' '}
          <span className="chart__swatch chart__swatch--failed" aria-hidden="true" /> nieudane
        </span>
      </figcaption>
      <div className="success-chart" aria-hidden="true" onMouseMove={choose} onClick={choose}>
        <ResponsiveContainer width="100%" height={200}>
          <BarChart accessibilityLayer={false} data={data} barCategoryGap="20%" margin={{ top: 8, right: 12, bottom: 0, left: 0 }}>
            <CartesianGrid {...axes.grid} />
            <XAxis
              dataKey="date"
              {...axes.xAxis}
              // the formatter gives the text (Recharts also measures it to skip labels that do not fit), DayTick draws it
              tickFormatter={tickLabel}
              tick={(props) => <DayTick {...props} today={points[lastIndex].date} label={tickLabel} />}
            />
            <YAxis {...axes.yAxis} width={axisWidth(ticks)} ticks={ticks} domain={[0, ticks.at(-1)]} />
            {/* the chosen day: a light band behind its bar */}
            <ReferenceArea x1={points[index].date} x2={points[index].date} fill={cssVar('--color-primary-soft')} fillOpacity={1} />
            {/* stacked from the bottom: successful, then failed */}
            <Bar dataKey="successful" stackId="day" fill={cssVar('--color-success')} maxBarSize={24} isAnimationActive={false} />
            <Bar dataKey="failed" stackId="day" fill={cssVar('--color-danger-muted')} maxBarSize={24} isAnimationActive={false} />
          </BarChart>
        </ResponsiveContainer>
      </div>
      <DayPreview
        point={points[index]}
        habits={habits}
        onMove={(step) => setChosen(Math.max(0, Math.min(lastIndex, index + step)))}
      />
      <ChartTable
        caption="Udane nawyki"
        headers={['Dzień', 'Udane nawyki']}
        rows={points.map((point, i) => [pointLabel(point.date, 'day'), describe(point, i)])}
      />
    </figure>
  )
}
