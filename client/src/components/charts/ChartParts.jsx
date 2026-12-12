// Small components shared by the charts on the Statistics screen.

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
export function ChartTable({ caption, headers, rows }) {
  return (
    <table className="visually-hidden">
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
  )
}
