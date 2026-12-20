import { Link, useNavigate } from 'react-router-dom'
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
// A click on a column, or on the weekday name below it, opens the details of that weekday (WeekdayPage).
// The names are real links under the chart (not chart labels), so they also work with the keyboard.
export default function WeekdayChart({ points, period }) {
  const navigate = useNavigate()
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

  const detailsPath = (point) => `/stats/weekday/${point.weekday}?days=${period}`

  // Finds the clicked column from the position of the click: the area with the grid lines is 7 equal columns.
  // (The click event of Recharts knows the column only after a hover, so the first tap on a phone did nothing.)
  function handleChartClick(event) {
    const grid = event.currentTarget.querySelector('.recharts-cartesian-grid')?.getBoundingClientRect()
    if (!grid) return
    const point = data[Math.floor(((event.clientX - grid.left) / grid.width) * data.length)]
    if (point && point.rate !== null) navigate(detailsPath(point))
  }

  // One line of text per weekday, used by the tooltip and the table.
  const describe = (point) =>
    point.rate === null ? 'brak danych' : `${point.rate}% (${point.successful} z ${point.active} nawyków)`

  return (
    <figure className="card chart">
      <figcaption className="chart__title">
        Dni tygodnia <span className="chart__subtitle">% udanych nawyków</span>
      </figcaption>
      <div className="weekday-chart" aria-hidden="true" onClick={handleChartClick}>
        <ResponsiveContainer width="100%" height={170}>
          <BarChart
            accessibilityLayer={false}
            data={data}
            margin={{ top: 8, right: 4, bottom: 6, left: 0 }}
          >
            <CartesianGrid {...axes.grid} />
            <XAxis dataKey="name" hide />
            <YAxis
              {...axes.yAxis}
              width={44}
              ticks={TICKS}
              interval={0}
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
      <ul className="weekday-links">
        {data.map((point) => (
          <li key={point.weekday}>
            {point.rate === null ? (
              point.name
            ) : (
              // the name starts with the visible text ("pn"), so voice control can find the link (WCAG 2.5.3)
              <Link to={detailsPath(point)} aria-label={`${point.name}, ${FULL_NAMES[point.weekday - 1]}: szczegóły`}>
                {point.name}
              </Link>
            )}
          </li>
        ))}
      </ul>
      <ChartTable
        caption="Dni tygodnia"
        headers={['Dzień tygodnia', 'Udane nawyki']}
        rows={points.map((point) => [FULL_NAMES[point.weekday - 1], describe(point)])}
      />
    </figure>
  )
}
