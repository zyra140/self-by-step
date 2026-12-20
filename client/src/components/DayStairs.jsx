import { useLayoutEffect, useRef } from 'react'

// Day progress on the Today screen, drawn as stairs: every habit of the day is one step, colored by
// its state like the habit's round button: done = green, missed ("niewykonane") = red, not marked yet =
// gray, skipped (a planned rest day, step 10a) = pale with a dashed outline. The navy dot stands on the
// last done step ("where you are"); the flag on the top step is the goal of the day.
// states: dayState() of every habit of the day (utils/habits.js), in any order.
// The text "2 z 6 nawyków wykonanych" leaves skipped habits out, like every day summary (step 10a).
const WIDTH = 176 // the drawing's width when there are 6 or more habits
const HEIGHT = 80
const MAX_STEP_WIDTH = 30 // with few habits the steps keep this width, so the stairs get shorter
const TOP = 18 // space above the highest step for the flag
const TREAD = 4 // the darker top edge of each step
// with 1 or 2 habits the steps rise as if there were 3: one full-height step would look like a pillar, not stairs
const MIN_STEPS = 3
const DOT_RADIUS = 7
const JUMP_MS = 450
const JUMP_FRAMES = 12 // points of the arc; more = smoother curve
// Order of the steps from the bottom: skipped steps first (they need nothing more, so they never stand
// between the dot and the flag), then done, missed and not marked yet.
const STEP_ORDER = ['skipped', 'done', 'missed', 'none']

// The dot's jump from (x0, y0) to (x1, y1) as keyframes along an arc (a parabola above both points).
// The dot is drawn at its new place; the keyframes move it with `transform` from the old place there.
function jumpKeyframes(x0, y0, x1, y1) {
  const height = 12 + Math.abs(y1 - y0) / 2 // how far above the straight line the arc goes
  return Array.from({ length: JUMP_FRAMES + 1 }, (_, frame) => {
    const t = frame / JUMP_FRAMES
    const x = x0 + (x1 - x0) * t
    const y = y0 + (y1 - y0) * t - height * 4 * t * (1 - t)
    return { transform: `translate(${x - x1}px, ${y - y1}px)` }
  })
}

export default function DayStairs({ states }) {
  const steps = STEP_ORDER.flatMap((state) => states.filter((s) => s === state))
  const count = (state) => steps.filter((s) => s === state).length
  const skipped = count('skipped')
  const done = count('done')
  const counted = steps.length - skipped // "z 6" in the text

  const total = steps.length
  const stepWidth = Math.min(MAX_STEP_WIDTH, WIDTH / Math.max(total, 1))
  const width = stepWidth * total
  // with 3 or more habits the highest step reaches TOP, the others are spread evenly below it
  const rise = (HEIGHT - TOP) / Math.max(total, MIN_STEPS)
  const stepTop = (i) => HEIGHT - rise * (i + 1)
  const last = total - 1
  // the flag stands at the right edge of the top step, the dot in the middle of its step,
  // so they do not cover each other when every habit is done
  const flagX = last * stepWidth + stepWidth - 3
  // the dot's place on step i (i = -1: the ground before the stairs, where the first jump starts)
  const dotX = (i) => i * stepWidth + stepWidth / 2
  const dotY = (i) => (i < 0 ? HEIGHT : stepTop(i)) - DOT_RADIUS - 2
  // the dot's step: the last done one, above the skipped ones (no done habit: no dot,
  // a first jump starts from the top skipped step or from the ground)
  const dotStep = skipped + done - 1
  const isReached = done > 0 && done === counted // every habit not skipped is done

  // When the dot's step changes, it jumps along an arc from the previous step to the new one
  // (Web Animations API). Not with "reduce motion" in the system settings, then it just moves.
  const dotRef = useRef(null)
  const previousStep = useRef(dotStep)
  useLayoutEffect(() => {
    const from = previousStep.current
    previousStep.current = dotStep
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    if (!dotRef.current || from === dotStep || reduceMotion) return
    dotRef.current.animate(jumpKeyframes(dotX(from), dotY(from), dotX(dotStep), dotY(dotStep)), {
      duration: JUMP_MS,
      easing: 'ease-in-out',
    })
  })

  return (
    <div className="card section day-stairs">
      {/* nothing to draw on a day without habits */}
      {total > 0 && (
        <svg className="day-stairs__art" width={width} height={HEIGHT} viewBox={`0 0 ${width} ${HEIGHT}`} aria-hidden="true">
          {steps.map((state, i) => (
            <g key={i} className={`day-stairs__step day-stairs__step--${state}`}>
              {/* +0.5: the steps overlap a little, so no thin gap shows between them */}
              <rect x={i * stepWidth} y={stepTop(i)} width={stepWidth + 0.5} height={HEIGHT - stepTop(i)} />
              <rect className="day-stairs__tread" x={i * stepWidth} y={stepTop(i)} width={stepWidth + 0.5} height={TREAD} />
            </g>
          ))}
          {/* the goal: a flag on the top step; when every habit is done it turns green and waves (index.css) */}
          <path className="day-stairs__flag" d={`M${flagX} ${stepTop(last)} V${stepTop(last) - 16}`} />
          <path
            className={isReached ? 'day-stairs__flag-cloth day-stairs__flag-cloth--reached' : 'day-stairs__flag-cloth'}
            d={`M${flagX} ${stepTop(last) - 16} l12 5 -12 5z`}
          />
          {/* where you are: on the last done step (none yet = no dot) */}
          {done > 0 && (
            <circle ref={dotRef} className="day-stairs__dot" cx={dotX(dotStep)} cy={dotY(dotStep)} r={DOT_RADIUS} />
          )}
        </svg>
      )}
      <p className="day-stairs__text">
        <span className="day-stairs__count">
          {done}
          <span className="day-stairs__total"> z {counted}</span>
        </span>
        {/* one line in both cases, so the list below does not move when a habit is skipped */}
        <span>{skipped > 0 ? `wykonane, pominięte: ${skipped}` : 'nawyków wykonanych'}</span>
      </p>
    </div>
  )
}
