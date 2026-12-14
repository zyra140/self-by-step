import { useId } from 'react'

// Drawing of the money jar (step 10b), inline SVG like the other illustrations.
//   amount  - money in the jar (zł)
//   visible - false: the glass is frosted, so neither the level nor the amount can be seen
//             (like a real piggy bank); true: coins fill the jar and the amount is shown inside
//   dropKey - changes after every deposit, so a new coin falls into the jar (CSS animation)

// The jar has no fixed size: its capacity grows in steps, so a small amount is still visible
// and a big one never overflows: 100, 250, 500, 1000, 2500, 5000, 10 000 zł...
function jarCapacity(amount) {
  let capacity = 100
  while (amount > capacity) {
    capacity *= String(capacity).startsWith('1') ? 2.5 : 2
  }
  return capacity
}

// Inside of the jar (the glass) in SVG units: coins fill it from FILL_BOTTOM up to FILL_TOP.
const GLASS = 'M34 28h52q16 0 16 16v76q0 14-14 14H32q-14 0-14-14V44q0-16 16-16Z'
const FILL_TOP = 40
const FILL_BOTTOM = 134

// Coins lying on the surface of the pile and a few more inside it (x, y relative to the surface).
const SURFACE_COINS = [
  [24, 1], [38, -2], [52, 0], [66, -3], [80, 0], [94, -1],
  [31, 6], [59, 5], [87, 6],
]
const INNER_COINS = [[28, 18], [62, 24], [92, 16], [44, 36], [78, 42], [30, 54], [64, 60], [96, 58]]

export default function MoneyJar({ amount, visible, dropKey = 0 }) {
  // A unique id for the clipPath: there can be more than one jar on a page (e.g. the /design mockups).
  const clipId = `jar-glass-${useId()}`
  const capacity = jarCapacity(amount)
  // A non-empty jar always shows at least a thin layer of coins.
  const level = amount > 0 ? Math.max(0.06, amount / capacity) : 0
  const surface = FILL_BOTTOM - level * (FILL_BOTTOM - FILL_TOP)

  return (
    <figure className="money-jar">
      <svg
        className="money-jar__art"
        viewBox="0 0 120 140"
        role="img"
        aria-label={visible ? `W skarbonce: ${amount} zł` : 'Stan skarbonki jest ukryty'}
      >
        <defs>
          <clipPath id={clipId}>
            <path d={GLASS} />
          </clipPath>
        </defs>

        {/* glass background */}
        <path d={GLASS} className="money-jar__glass" />

        {visible ? (
          <g clipPath={`url(#${clipId})`}>
            {/* the pile moves up and down with a CSS transition when the amount changes */}
            <g className="money-jar__pile" style={{ transform: `translateY(${surface}px)` }}>
              <rect x="0" y="2" width="120" height="140" className="money-jar__coins" />
              {INNER_COINS.map(([x, y]) => (
                <ellipse key={`${x}-${y}`} cx={x} cy={y} rx="8" ry="3.5" className="money-jar__coin-inner" />
              ))}
              {SURFACE_COINS.map(([x, y]) => (
                <ellipse key={`${x}-${y}`} cx={x} cy={y} rx="8" ry="3.5" className="money-jar__coin" />
              ))}
            </g>
          </g>
        ) : (
          // frosted glass: gray glass with soft light spots, nothing of the real content is drawn
          <>
            <path d={GLASS} className="money-jar__frost-glass" />
            <g clipPath={`url(#${clipId})`} className="money-jar__frost">
              <circle cx="40" cy="70" r="22" />
              <circle cx="82" cy="98" r="26" />
              <circle cx="56" cy="122" r="18" />
            </g>
          </>
        )}

        {/* a coin falling through the slot after a deposit; key restarts the animation */}
        {dropKey > 0 && (
          <ellipse key={dropKey} cx="60" cy="0" rx="7" ry="7" className="money-jar__drop" />
        )}

        {/* glass outline and a highlight, lid with the coin slot */}
        <path d={GLASS} className="money-jar__outline" />
        <path d="M27 50v54" className="money-jar__shine" />
        <rect x="30" y="8" width="60" height="16" rx="5" className="money-jar__lid" />
        <rect x="48" y="14" width="24" height="4" rx="2" className="money-jar__slot" />

        {/* amount (or dots when hidden) in a white pill in the upper part of the jar */}
        <g className="money-jar__label">
          <rect x="24" y="46" width="72" height="24" rx="12" />
          <text x="60" y="63" textAnchor="middle">
            {visible ? `${amount} zł` : '•••'}
          </text>
        </g>
      </svg>
      {visible && <figcaption className="money-jar__caption">Słoik na {capacity} zł</figcaption>}
    </figure>
  )
}
