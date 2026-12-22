import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { weekStart } from '../../utils/dates.js'
import { ChartTable, TooltipBox } from './ChartParts.jsx'
import { axisLabel, axisProps, cssVar, pointLabel } from './chartUtils.js'

const TICKS = [0, 25, 50, 75, 100]

// "Trend" chart for the "Wszystko" period: the share of successful habits in every week, as a line,
// so the user sees whether it is getting better (e.g. 62% -> 70% -> 75%).
// rate = successful / active, like "Dni tygodnia" (skipped and rest days are not counted).
// The current week is left out: it is still in progress, and on a Monday morning it would look like a drop to 0%.
// points = weekly points [{ date: Monday, active, successful }] from GET /api/habits/stats (chart.success).
export default function TrendChart({ points, today }) {
  const axes = axisProps()
  const color = cssVar('--color-success')
  const data = points
    .filter((point) => point.date !== weekStart(today) && point.active > 0)
    .map((point) => ({ ...point, rate: Math.round((point.successful / point.active) * 100) }))

  const title = (
    <figcaption className="chart__title">
      Trend <span className="chart__subtitle">% udanych nawyków w tygodniu</span>
    </figcaption>
  )

  if (data.length === 0) {
    return (
      <figure className="card chart">
        {title}
        <p className="chart__empty">Trend pojawi się po pierwszym pełnym tygodniu.</p>
      </figure>
    )
  }

  // One line of text per week, used by the tooltip and the table.
  const describe = (point) => `${point.rate}% udanych nawyków`
  // Week labels at even steps counted back from the last week, so the gaps between them are always the same
  // (Recharts' own skipping left an irregular gap before the last label). At most about 6 labels (they fit on a phone).
  const step = Math.ceil(data.length / 6)
  const xTicks = data.filter((_, index) => (data.length - 1 - index) % step === 0).map((point) => point.date)

  return (
    <figure className="card chart">
      {title}
      <div aria-hidden="true">
        <ResponsiveContainer width="100%" height={200}>
          <AreaChart accessibilityLayer={false} data={data} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
            <CartesianGrid {...axes.grid} />
            <XAxis
              dataKey="date"
              {...axes.xAxis}
              ticks={xTicks}
              interval={0}
              padding={{ left: 14, right: 18 }}
              tickFormatter={(date) => axisLabel(date, 'week', data.length)}
            />
            <YAxis
              {...axes.yAxis}
              width={44}
              ticks={TICKS}
              interval={0}
              domain={[0, 100]}
              tickFormatter={(value) => `${value}%`}
            />
            <Tooltip
              cursor={{ stroke: cssVar('--color-separator'), strokeWidth: 1 }}
              content={({ active, payload }) =>
                active && payload?.length ? (
                  <TooltipBox title={pointLabel(payload[0].payload.date, 'week')} lines={[describe(payload[0].payload)]} />
                ) : null
              }
            />
            <Area
              type="monotone"
              dataKey="rate"
              stroke={color}
              strokeWidth={2}
              fill={color}
              fillOpacity={0.1}
              dot={{ r: 3, fill: color, stroke: cssVar('--color-surface'), strokeWidth: 2 }}
              activeDot={{ r: 6, fill: color, stroke: cssVar('--color-surface'), strokeWidth: 2 }}
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>
      <ChartTable
        caption="Trend: udane nawyki w tygodniu"
        headers={['Tydzień', 'Udane nawyki']}
        rows={data.map((point) => [pointLabel(point.date, 'week'), describe(point)])}
      />
    </figure>
  )
}
