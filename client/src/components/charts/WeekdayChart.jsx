import { Link } from 'react-router-dom'

const SHORT_NAMES = ['pn', 'wt', 'śr', 'cz', 'pt', 'sb', 'nd']
const FULL_NAMES = ['poniedziałek', 'wtorek', 'środa', 'czwartek', 'piątek', 'sobota', 'niedziela']

// "Dni tygodnia": one row per weekday with a horizontal bar of the share of successful habits on that
// weekday in the chosen period and the numbers it comes from, e.g. "pn ▬▬▬▬▬ 74% 17 z 23".
// Plain HTML instead of a chart: the numbers are visible text, so it needs no hidden table for screen readers.
// points = [{ weekday: 1-7, active, successful, rate }] from GET /api/habits/stats (chart.weekdays),
// or null for "7 dni" (every weekday only once, nothing to compare): then a short note instead.
// Each row is a link to the details of that weekday (WeekdayPage).
export default function WeekdayChart({ points, period }) {
  // today is left out (still in progress), so a new user has no weekday with data yet: one note, not 7 empty rows
  const hasData = points?.some((point) => point.rate !== null)
  return (
    <figure className="card chart">
      <figcaption className="chart__title">
        Dni tygodnia <span className="chart__subtitle">ile nawyków się udaje</span>
      </figcaption>
      {hasData ? (
        <ul className="weekday-bars">
          {points.map((point) => {
            const name = SHORT_NAMES[point.weekday - 1]
            const content = (
              <>
                <span className="weekday-bars__name">{name}</span>
                <span className="weekday-bars__track" aria-hidden="true">
                  <span className="weekday-bars__fill" style={{ width: `${point.rate ?? 0}%` }} />
                </span>
                {point.rate === null ? (
                  <span className="weekday-bars__numbers">brak danych</span>
                ) : (
                  <span className="weekday-bars__numbers">
                    <strong>{point.rate}%</strong> {point.successful} z {point.active}
                  </span>
                )}
              </>
            )
            return (
              <li key={point.weekday}>
                {point.rate === null ? (
                  <span className="weekday-bars__row">{content}</span>
                ) : (
                  // the name starts with the visible text ("pn"), so voice control can find the link (WCAG 2.5.3)
                  <Link
                    to={`/stats/weekday/${point.weekday}?days=${period}`}
                    className="weekday-bars__row"
                    aria-label={`${name}, ${FULL_NAMES[point.weekday - 1]}: ${point.rate}%, ${point.successful} z ${point.active} nawyków udanych, szczegóły`}
                  >
                    {content}
                  </Link>
                )}
              </li>
            )
          })}
        </ul>
      ) : (
        <p className="chart__empty">
          {points
            ? 'Wykres pojawi się po pierwszym zakończonym dniu.'
            : 'Wybierz 30 dni albo Wszystko, żeby porównać dni tygodnia.'}
        </p>
      )}
    </figure>
  )
}
