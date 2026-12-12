// Card on top of the "Today" screen: "3 z 5 nawyków wykonanych" and a progress bar.
// skipped: habits skipped today (step 10a); they are not in `total`, only mentioned.
export default function ProgressCard({ done, total, skipped = 0 }) {
  const percent = total > 0 ? (done / total) * 100 : 0
  return (
    <div className="card section progress-card">
      <div className="progress-card__text">
        <strong>{done} z {total}</strong> nawyków wykonanych
        {skipped > 0 && ` · pominięte: ${skipped}`}
      </div>
      <span
        className="progress"
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={total}
        aria-valuenow={done}
        aria-label="Postęp dnia"
      >
        <span className="progress__bar" style={{ width: `${percent}%` }} />
      </span>
    </div>
  )
}
