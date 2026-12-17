import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { ChartTable, TooltipBox } from './ChartParts.jsx'
import { axisLabel, axisProps, axisWidth, cssVar, formatNumber, niceTicks, pointLabel } from './chartUtils.js'

// "Udane nawyki" chart: one bar per day (or per week for "Wszystko") with the number of
// successful habits. A count, not a percentage: weekly habits (e.g. gym 3x a week) are not
// expected every day, so a rest day would look like a failure in a percentage.
// points = [{ date, active, successful }] from GET /api/habits/stats (chart.success).
export default function SuccessChart({ points, unit }) {
  const axes = axisProps()
  const ticks = niceTicks(Math.max(...points.map((point) => point.active)))

  // One line of text per point, used by the tooltip and the table.
  const describe = (point) =>
    unit === 'week'
      ? `średnio ${formatNumber(point.successful)} z ${formatNumber(point.active)} dziennie`
      : `${point.successful} z ${point.active} nawyków`

  return (
    <figure className="card chart">
      <figcaption className="chart__title">Udane nawyki</figcaption>
      <div aria-hidden="true">
        <ResponsiveContainer width="100%" height={200}>
          <BarChart accessibilityLayer={false} data={points} margin={{ top: 8, right: 4, bottom: 0, left: 0 }}>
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
                    lines={[describe(payload[0].payload)]}
                  />
                ) : null
              }
            />
            <Bar dataKey="successful" fill={cssVar('--color-success')} radius={[4, 4, 0, 0]} maxBarSize={24} />
          </BarChart>
        </ResponsiveContainer>
      </div>
      <ChartTable
        caption="Udane nawyki"
        headers={[unit === 'week' ? 'Tydzień' : 'Dzień', 'Udane nawyki']}
        rows={points.map((point) => [pointLabel(point.date, unit), describe(point)])}
      />
    </figure>
  )
}
