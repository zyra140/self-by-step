import { Area, AreaChart, CartesianGrid, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { formatAverage } from '../../utils/habits.js'
import HabitBadge from '../HabitBadge.jsx'
import { ChartTable, DayTick, TooltipBox } from './ChartParts.jsx'
import { axisInterval, axisLabel, axisProps, axisWidth, cssVar, formatNumber, niceTicks, padStart, pointLabel } from './chartUtils.js'

// Chart of one numeric habit (e.g. water in ml): the value per day (or the weekly average
// for "Wszystko") as an area, with a dashed line at the target ("do") or limit ("avoid").
// Days without a value are gaps. points = chart.values[habit.id] from GET /api/habits/stats.
// A new habit gets empty slots before its first day (at least 7 days / 4 weeks), so its few points stay on the right.
// picker: optional habit switcher shown at the top of the card (Statistics, more numeric habits).
export default function ValueChart({ habit, points, unit, picker = null }) {
  const axes = axisProps()
  // The line in the habit's color (the darker shade, readable on white); the app's green without a color.
  const lineColor = cssVar(habit.color ? `--habit-${habit.color}-strong` : '--color-success')
  const isAvoid = habit.kind === 'avoid'
  const targetText = `${isAvoid ? 'Limit' : 'Cel'} ${formatNumber(habit.targetValue)} ${habit.unit}`
  const { points: slots } = padStart(points, unit === 'week' ? 4 : 7, unit === 'week' ? 7 : 1, { value: null })
  const today = slots.at(-1).date // the points end today
  const tickLabel = (date) => (unit === 'day' && date === today ? 'dziś' : axisLabel(date, unit, slots.length))
  const ticks = niceTicks(Math.max(habit.targetValue, ...points.map((point) => point.value ?? 0)))

  // Text lines for one point (tooltip and table).
  function describe(point) {
    if (point.value === null) return ['Brak wpisu']
    if (unit === 'week') return [`średnio ${formatAverage(point.value)} ${habit.unit}`, `dni z wpisem: ${point.days}`]
    const result = isAvoid
      ? point.success ? 'w limicie' : 'limit przekroczony'
      : point.success ? 'cel osiągnięty' : 'poniżej celu'
    return [`${formatNumber(point.value)} ${habit.unit}`, result]
  }

  return (
    <figure className="card chart chart--wide">
      {picker}
      {/* The dashed key explains the dashed target line (a label on the line would cover the data). */}
      <figcaption className="chart__title">
        {/* the habit's icon (if any) ties the chart to the habit; the chart keeps the app's green */}
        <HabitBadge habit={habit} />
        {habit.name}{' '}
        <span className="chart__subtitle">
          <span className="chart__key" aria-hidden="true" /> {targetText.toLowerCase()}
        </span>
      </figcaption>
      <div aria-hidden="true">
        <ResponsiveContainer width="100%" height={200}>
          <AreaChart accessibilityLayer={false} data={slots} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
            <CartesianGrid {...axes.grid} />
            <XAxis
              dataKey="date"
              {...axes.xAxis}
              interval={axisInterval(slots.length)}
              // room at both ends: the first and the last point (and their labels, e.g. "dziś") are not cut off
              padding={{ left: 14, right: 18 }}
              // the last day is today: "dziś" in bold, like on the "Udane nawyki" chart (weeks keep their dates)
              tickFormatter={tickLabel}
              tick={(props) => <DayTick {...props} today={unit === 'day' ? today : null} label={tickLabel} />}
            />
            {/* The scale covers the highest value and the target, whichever is higher */}
            <YAxis
              {...axes.yAxis}
              width={axisWidth(ticks)}
              ticks={ticks}
              domain={[0, ticks.at(-1)]}
              tickFormatter={formatNumber}
            />
            <Tooltip
              cursor={{ stroke: cssVar('--color-separator'), strokeWidth: 1 }}
              content={({ active, payload }) =>
                active && payload?.length ? (
                  <TooltipBox title={pointLabel(payload[0].payload.date, unit)} lines={describe(payload[0].payload)} />
                ) : null
              }
            />
            <ReferenceLine
              y={habit.targetValue}
              stroke={cssVar('--color-text-secondary')}
              strokeWidth={1.5}
              strokeDasharray="6 4"
            />
            <Area
              type="monotone"
              dataKey="value"
              stroke={lineColor}
              strokeWidth={2}
              fill={lineColor}
              fillOpacity={0.1}
              connectNulls={false}
              dot={{ r: 4, fill: lineColor, stroke: cssVar('--color-surface'), strokeWidth: 2 }}
              activeDot={{ r: 6, fill: lineColor, stroke: cssVar('--color-surface'), strokeWidth: 2 }}
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>
      <ChartTable
        caption={`${habit.name}, ${targetText.toLowerCase()}`}
        headers={[unit === 'week' ? 'Tydzień' : 'Dzień', 'Wartość']}
        rows={points.map((point) => [pointLabel(point.date, unit), describe(point).join(', ')])}
      />
    </figure>
  )
}
