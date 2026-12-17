// Day progress on the Today screen, drawn as stairs: every habit counted today is one step,
// done habits are green steps, the navy dot stands on the last done step ("where you are")
// and the flag on the top step is the goal of the day. The stairs match the app's name.
// done / total: as in "2 z 6 nawyków wykonanych"; skipped habits (step 10a) are not in `total`.
const WIDTH = 176 // the drawing's width when there are 6 or more habits
const HEIGHT = 80
const MAX_STEP_WIDTH = 30 // with few habits the steps keep this width, so the stairs get shorter
const TOP = 18 // space above the highest step for the flag
const TREAD = 4 // the darker top edge of each step
// with 1 or 2 habits the steps rise as if there were 3: one full-height step would look like a pillar, not stairs
const MIN_STEPS = 3

export default function DayStairs({ done, total, skipped = 0 }) {
  const stepWidth = Math.min(MAX_STEP_WIDTH, WIDTH / Math.max(total, 1))
  const width = stepWidth * total
  // with 3 or more habits the highest step reaches TOP, the others are spread evenly below it
  const rise = (HEIGHT - TOP) / Math.max(total, MIN_STEPS)
  const stepTop = (i) => HEIGHT - rise * (i + 1)
  const steps = Array.from({ length: total }, (_, i) => i)
  const last = total - 1
  // the flag stands on the right part of the top step, the dot on the left part of its step,
  // so they do not cover each other when every habit is done
  const flagX = last * stepWidth + stepWidth * 0.62

  return (
    <div className="card section day-stairs">
      {/* nothing to draw when every habit was skipped today */}
      {total > 0 && (
        <svg className="day-stairs__art" width={width} height={HEIGHT} viewBox={`0 0 ${width} ${HEIGHT}`} aria-hidden="true">
          {steps.map((i) => (
            <g key={i} className={i < done ? 'day-stairs__step day-stairs__step--done' : 'day-stairs__step'}>
              {/* +0.5: the steps overlap a little, so no thin gap shows between them */}
              <rect x={i * stepWidth} y={stepTop(i)} width={stepWidth + 0.5} height={HEIGHT - stepTop(i)} />
              <rect className="day-stairs__tread" x={i * stepWidth} y={stepTop(i)} width={stepWidth + 0.5} height={TREAD} />
            </g>
          ))}
          {/* the goal: a flag on the top step */}
          <path className="day-stairs__flag" d={`M${flagX} ${stepTop(last)} V${stepTop(last) - 16}`} />
          <path className="day-stairs__flag-cloth" d={`M${flagX} ${stepTop(last) - 16} l12 5 -12 5z`} />
          {/* where you are: on the last done step (none yet = no dot) */}
          {done > 0 && (
            <circle className="day-stairs__dot" cx={(done - 1) * stepWidth + Math.min(stepWidth * 0.38, 10)} cy={stepTop(done - 1) - 9} r="7" />
          )}
        </svg>
      )}
      <p className="day-stairs__text">
        <span className="day-stairs__count">
          {done}
          <span className="day-stairs__total"> z {total}</span>
        </span>
        <span>nawyków wykonanych</span>
        {skipped > 0 && <span>pominięte: {skipped}</span>}
      </p>
    </div>
  )
}
