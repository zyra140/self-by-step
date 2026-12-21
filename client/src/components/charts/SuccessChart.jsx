import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { ChartTable, TooltipBox } from './ChartParts.jsx'
import { axisLabel, axisProps, axisWidth, cssVar, formatNumber, niceTicks, pointLabel } from './chartUtils.js'

// "Udane nawyki" chart: one bar per day (or per week for "Wszystko"). The height of the bar is the number
// of habits that counted that day, the green part the successful ones and the light red part the rest,
// so it reads like "4/6" in the History calendar (a day with nothing successful is a red bar, not a gap).
// Skipped and rest days are left out (not in `active`), so a weekly habit does not look failed on them.
// The last point is today (or this week in "Wszystko"): it is not over, so its rest is gray, not red.
// points = [{ date, active, successful }] from GET /api/habits/stats (chart.success).
export default function SuccessChart({ points, unit }) {
  const axes = axisProps()
  const ticks = niceTicks(Math.max(...points.map((point) => point.active)))
  const lastIndex = points.length - 1

  // The two upper parts of a bar: failed (a day that is over) or open (today, still in progress)
  const data = points.map((point, index) => {
    const rest = Math.round((point.active - point.successful) * 10) / 10
    const isOpen = index === lastIndex
    return { ...point, failed: isOpen ? 0 : rest, open: isOpen ? rest : 0 }
  })

  // One line of text per point, used by the tooltip and the table.
  const describe = (point, index) => {
    const text =
      unit === 'week'
        ? `średnio ${formatNumber(point.successful)} z ${formatNumber(point.active)} dziennie`
        : `${point.successful} z ${point.active} nawyków`
    if (index !== lastIndex) return text
    return `${text} (${unit === 'week' ? 'tydzień' : 'dzień'} trwa)`
  }

  return (
    <figure className="card chart">
      <figcaption className="chart__title">
        Udane nawyki{' '}
        <span className="chart__subtitle">
          <span className="chart__swatch chart__swatch--done" aria-hidden="true" /> udane{' '}
          <span className="chart__swatch chart__swatch--failed" aria-hidden="true" /> nieudane
        </span>
      </figcaption>
      <div aria-hidden="true">
        <ResponsiveContainer width="100%" height={200}>
          <BarChart accessibilityLayer={false} data={data} barCategoryGap="20%" margin={{ top: 8, right: 4, bottom: 0, left: 0 }}>
            <CartesianGrid {...axes.grid} />
            <XAxis
              dataKey="date"
              {...axes.xAxis}
              tickFormatter={(date) => axisLabel(date, unit, points.length)}
            />
            <YAxis {...axes.yAxis} width={axisWidth(ticks)} ticks={ticks} domain={[0, ticks.at(-1)]} />
            <Tooltip
              cursor={{ fill: cssVar('--color-fill'), opacity: 0.6 }}
              content={({ active, payload }) =>
                active && payload?.length ? (
                  <TooltipBox
                    title={pointLabel(payload[0].payload.date, unit)}
                    lines={[describe(payload[0].payload, data.indexOf(payload[0].payload))]}
                  />
                ) : null
              }
            />
            {/* stacked from the bottom: successful, then failed or open */}
            <Bar dataKey="successful" stackId="day" fill={cssVar('--color-success')} maxBarSize={24} />
            <Bar dataKey="failed" stackId="day" fill={cssVar('--color-danger-muted')} maxBarSize={24} />
            <Bar dataKey="open" stackId="day" fill={cssVar('--color-fill')} maxBarSize={24} />
          </BarChart>
        </ResponsiveContainer>
      </div>
      <ChartTable
        caption="Udane nawyki"
        headers={[unit === 'week' ? 'Tydzień' : 'Dzień', 'Udane nawyki']}
        rows={points.map((point, index) => [pointLabel(point.date, unit), describe(point, index)])}
      />
    </figure>
  )
}
