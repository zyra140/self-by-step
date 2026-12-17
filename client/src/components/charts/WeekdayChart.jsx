import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { ChartTable, TooltipBox } from './ChartParts.jsx'
import { axisProps, cssVar } from './chartUtils.js'

const SHORT_NAMES = ['pn', 'wt', 'śr', 'cz', 'pt', 'sb', 'nd']
const FULL_NAMES = ['poniedziałek', 'wtorek', 'środa', 'czwartek', 'piątek', 'sobota', 'niedziela']
const TICKS = [0, 25, 50, 75, 100]

// "Dni tygodnia" chart: one bar per weekday with the share of successful habits on that weekday
// in the chosen period, e.g. "w niedziele idzie mi najgorzej".
// points = [{ weekday: 1-7, active, successful, rate }] from GET /api/habits/stats (chart.weekdays),
// or null for "7 dni" (every weekday only once, nothing to compare): then the card stays with a short
// note instead of the chart, at the same height, so the page does not jump when the period changes.
export default function WeekdayChart({ points }) {
  if (!points) {
    return (
      <figure className="card chart">
        <figcaption className="chart__title">
          Dni tygodnia <span className="chart__subtitle">% udanych nawyków</span>
        </figcaption>
        <p className="chart__empty">Wybierz 30 dni albo Wszystko, żeby porównać dni tygodnia.</p>
      </figure>
    )
  }
  const axes = axisProps()
  const data = points.map((point) => ({ ...point, name: SHORT_NAMES[point.weekday - 1] }))

  // One line of text per weekday, used by the tooltip and the table.
  const describe = (point) =>
    point.rate === null ? 'brak danych' : `${point.rate}% (${point.successful} z ${point.active} nawyków)`

  return (
    <figure className="card chart">
      <figcaption className="chart__title">
        Dni tygodnia <span className="chart__subtitle">% udanych nawyków</span>
      </figcaption>
      <div aria-hidden="true">
        <ResponsiveContainer width="100%" height={200}>
          <BarChart accessibilityLayer={false} data={data} margin={{ top: 8, right: 4, bottom: 0, left: 0 }}>
            <CartesianGrid {...axes.grid} />
            <XAxis dataKey="name" {...axes.xAxis} />
            <YAxis
              {...axes.yAxis}
              width={44}
              ticks={TICKS}
              domain={[0, 100]}
              tickFormatter={(value) => `${value}%`}
            />
            <Tooltip
              cursor={{ fill: cssVar('--color-fill'), opacity: 0.6 }}
              content={({ active, payload }) =>
                active && payload?.length ? (
                  <TooltipBox
                    title={FULL_NAMES[payload[0].payload.weekday - 1]}
                    lines={[describe(payload[0].payload)]}
                  />
                ) : null
              }
            />
            <Bar dataKey="rate" fill={cssVar('--color-success')} radius={[4, 4, 0, 0]} maxBarSize={32} />
          </BarChart>
        </ResponsiveContainer>
      </div>
      <ChartTable
        caption="Dni tygodnia"
        headers={['Dzień tygodnia', 'Udane nawyki']}
        rows={points.map((point) => [FULL_NAMES[point.weekday - 1], describe(point)])}
      />
    </figure>
  )
}
