import { useState } from 'react'
import { Bar, BarChart, CartesianGrid, ReferenceArea, ResponsiveContainer, XAxis, YAxis } from 'recharts'
import { ChartTable } from './ChartParts.jsx'
import DayPreview from './DayPreview.jsx'
import { axisLabel, axisProps, axisWidth, cssVar, niceTicks, pointLabel } from './chartUtils.js'

// "Udane nawyki" chart (7 and 30 days; "Wszystko" shows TrendChart instead): one bar per day. The height of the bar is the number
// of habits that day: successful (green), failed (light red), today still waiting for a mark (light navy:
// the day is not over, so they are not failed yet) and skipped or rest days (gray, on top). No outlines.
// The colored part reads like "4/6" in the History calendar (skipped habits are not in `active`).
// The key shows "pominięte" and "czekające" only when the chart has them.
// Pointing at a bar (mouse) or tapping it (phone) shows that day in the preview below the chart (DayPreview),
// which links to the day in History; the chosen bar has a light band behind it. At first the preview shows today.
//   points = [{ date, active, successful }] (chart.success), habits = chart.days, both from GET /api/habits/stats
export default function SuccessChart({ points, habits }) {
  const axes = axisProps()
  const ticks = niceTicks(Math.max(...points.map((point) => point.active)))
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

  // The parts of a bar above the successful ones: failed (a day that is over), waiting (today, not marked yet)
  // and skipped (counted from the habit statuses of the day preview)
  const data = points.map((point, i) => {
    const rest = point.active - point.successful
    const isToday = i === lastIndex
    const skipped = habits.filter((habit) => habit.statuses[point.date] === 'skipped').length
    return { ...point, failed: isToday ? 0 : rest, waiting: isToday ? rest : 0, skipped }
  })
  const hasSkipped = data.some((point) => point.skipped > 0)
  const hasWaiting = data[lastIndex].waiting > 0
  const legend = [
    ['done', 'udane'],
    ['failed', 'nieudane'],
    ...(hasWaiting ? [['waiting', 'czekające']] : []),
    ...(hasSkipped ? [['skipped', 'pominięte']] : []),
  ]

  // One line of text per point, used by the table for screen readers.
  const describe = (point, i) =>
    `${point.successful} z ${point.active} nawyków${point.skipped ? `, pominięte: ${point.skipped}` : ''}${i === lastIndex ? ' (dzień trwa)' : ''}`

  return (
    <figure className="card chart">
      <figcaption className="chart__title">
        Udane nawyki
        {/* the key: one item per kind of bar part, each kept whole when the line wraps */}
        <span className="chart__legend">
          {legend.map(([kind, label]) => (
            <span key={kind} className="chart__legend-item">
              <span className={`chart__swatch chart__swatch--${kind}`} aria-hidden="true" />
              {label}
            </span>
          ))}
        </span>
      </figcaption>
      <div className="success-chart" aria-hidden="true" onMouseMove={choose} onClick={choose}>
        <ResponsiveContainer width="100%" height={200}>
          <BarChart accessibilityLayer={false} data={data} barCategoryGap="20%" margin={{ top: 8, right: 4, bottom: 0, left: 0 }}>
            <CartesianGrid {...axes.grid} />
            <XAxis
              dataKey="date"
              {...axes.xAxis}
              tickFormatter={(date) => axisLabel(date, 'day', points.length)}
            />
            <YAxis {...axes.yAxis} width={axisWidth(ticks)} ticks={ticks} domain={[0, ticks.at(-1)]} />
            {/* the chosen day: a light band behind its bar */}
            <ReferenceArea x1={points[index].date} x2={points[index].date} fill={cssVar('--color-bg')} fillOpacity={1} />
            {/* stacked from the bottom: successful, failed or waiting, skipped */}
            <Bar dataKey="successful" stackId="day" fill={cssVar('--color-success')} maxBarSize={24} isAnimationActive={false} />
            <Bar dataKey="failed" stackId="day" fill={cssVar('--color-danger-muted')} maxBarSize={24} isAnimationActive={false} />
            <Bar
              dataKey="waiting"
              stackId="day"
              fill={cssVar('--color-chart-waiting')}
              maxBarSize={24}
              isAnimationActive={false}
            />
            <Bar
              dataKey="skipped"
              stackId="day"
              fill={cssVar('--color-rest')}
              maxBarSize={24}
              isAnimationActive={false}
            />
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
        rows={data.map((point, i) => [pointLabel(point.date, 'day'), describe(point, i)])}
      />
    </figure>
  )
}
