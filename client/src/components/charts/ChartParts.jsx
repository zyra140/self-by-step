// Small components shared by the charts on the Statistics screen.
import { cssVar } from './chartUtils.js'

// The box shown when the user hovers or taps a point. `lines` = the text lines below the date.
export function TooltipBox({ title, lines }) {
  return (
    <div className="chart-tooltip">
      <strong>{title}</strong>
      {lines.map((line) => (
        <span key={line}>{line}</span>
      ))}
    </div>
  )
}

// The chart data as a table, visible only to screen readers (a chart alone is not accessible).
// The table sits inside a hidden div: a table ignores `width: 1px` and would stay as wide as its
// content, so on phones the page could be scrolled sideways.
export function ChartTable({ caption, headers, rows }) {
  return (
    <div className="visually-hidden">
      <table>
        <caption>{caption}</caption>
        <thead>
          <tr>
            {headers.map((header) => (
              <th key={header} scope="col">
                {header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row[0]}>
              {row.map((cell, index) => (
                <td key={index}>{cell}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

// A label on the X axis; today's label is "dziś" in bold, so today stands out without an extra bar.
export function DayTick({ x, y, payload, today, label }) {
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
