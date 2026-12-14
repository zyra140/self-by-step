import { useId } from 'react'
import { STAGES, jarLevel } from '../utils/jarLevels.js'

// Drawing of the money box (step 10b), inline SVG like the other illustrations.
//   amount    - money in the box (zł); it decides the skin and the stage (utils/jarLevels.js)
//   visible   - false: always the frosted level-1 jar, without the amount or the level (the skin alone
//               would tell the range of the amount, e.g. a safe = 1000-2499 zł)
//   dropKey   - changes after every deposit, so a new coin falls in (CSS animation)
//   celebrate - true right after a level-up: the box "pops" in (CSS animation)
//
// Every skin is drawn in the same 120 x 140 box and has a window (glass) through which the pile
// of coins is visible: `window` is its outline, fillTop/fillBottom the height range of the pile,
// slotX the coin slot (where the falling coin goes) and label the place of the amount.

const JAR_GLASS = 'M34 28h52q16 0 16 16v76q0 14-14 14H32q-14 0-14-14V44q0-16 16-16Z'

const SKINS = {
  // 1. glass jar with a lid
  jar: {
    window: JAR_GLASS,
    fillTop: 40,
    fillBottom: 134,
    slotX: 60,
    label: { x: 24, y: 46, width: 72 },
    back: null,
    front: (
      <>
        <path d="M27 50v54" className="money-jar__shine" />
        <rect x="30" y="8" width="60" height="16" rx="5" fill="#8e9aa6" />
        <rect x="48" y="14" width="24" height="4" rx="2" className="money-jar__slot" />
      </>
    ),
  },
  // 2. ceramic piggy bank with a round window in its belly
  pig: {
    window: 'M32 92a20 20 0 1 0 40 0a20 20 0 1 0-40 0Z',
    fillTop: 72,
    fillBottom: 112,
    slotX: 53,
    label: { x: 18, y: 48, width: 62 },
    back: (
      <g stroke="#c9667f" strokeWidth="2.5">
        <path d="M14 78q-9-2-7-9t8-1" fill="none" strokeLinecap="round" />
        {[28, 44, 66, 82].map((x) => (
          <rect key={x} x={x} y="104" width="12" height="24" rx="4" fill="#f29bb1" />
        ))}
        <ellipse cx="58" cy="82" rx="46" ry="38" fill="#f7b3c4" />
        <path d="M76 50 88 30 94 54Z" fill="#f29bb1" strokeLinejoin="round" />
        <ellipse cx="104" cy="86" rx="9" ry="12" fill="#f29bb1" />
        <circle cx="105" cy="82" r="1.8" fill="#c9667f" stroke="none" />
        <circle cx="105" cy="90" r="1.8" fill="#c9667f" stroke="none" />
        <circle cx="88" cy="68" r="3" fill="#3a2a30" stroke="none" />
      </g>
    ),
    front: <rect x="42" y="42" width="22" height="4" rx="2" className="money-jar__slot" />,
    rim: '#c9667f',
  },
  // 3. wooden box with metal corners and a glass pane
  chest: {
    window: 'M34 72h52q4 0 4 4v38q0 4-4 4H34q-4 0-4-4V76q0-4 4-4Z',
    fillTop: 72,
    fillBottom: 118,
    slotX: 60,
    label: { x: 28, y: 46, width: 64 },
    back: (
      <>
        <rect x="14" y="30" width="92" height="98" rx="6" fill="#c58a4f" stroke="#7a4e24" strokeWidth="3" />
        <path d="M37 44v84M83 44v84" stroke="#a46d36" strokeWidth="2" />
        <rect x="14" y="30" width="92" height="14" rx="6" fill="#a46d36" stroke="#7a4e24" strokeWidth="3" />
        {[[14, 30], [94, 30], [14, 116], [94, 116]].map(([x, y]) => (
          <rect key={`${x}-${y}`} x={x} y={y} width="12" height="12" rx="2" fill="#6b7280" />
        ))}
      </>
    ),
    front: <rect x="49" y="35" width="22" height="4" rx="2" className="money-jar__slot" />,
    rim: '#7a4e24',
  },
  // 4. steel safe with a dial and a round window
  safe: {
    window: 'M34 84a26 26 0 1 0 52 0a26 26 0 1 0-52 0Z',
    fillTop: 58,
    fillBottom: 110,
    slotX: 55,
    label: { x: 22, y: 33, width: 56 },
    back: (
      <>
        <rect x="22" y="122" width="14" height="10" rx="2" fill="#4b5563" />
        <rect x="84" y="122" width="14" height="10" rx="2" fill="#4b5563" />
        <rect x="12" y="14" width="96" height="112" rx="10" fill="#9aa4ae" stroke="#5b6570" strokeWidth="3" />
        <rect x="20" y="22" width="80" height="96" rx="6" fill="#b8c1ca" stroke="#7b8590" strokeWidth="2" />
        <rect x="9" y="36" width="6" height="14" rx="2" fill="#5b6570" />
        <rect x="9" y="90" width="6" height="14" rx="2" fill="#5b6570" />
        <circle cx="88" cy="42" r="8" fill="#6b7280" />
        <circle cx="88" cy="42" r="3" fill="#d1d5db" />
        <path d="M88 31v3M99 42h-3M88 53v-3M77 42h3" stroke="#4b5563" strokeWidth="1.5" />
      </>
    ),
    front: (
      <>
        <rect x="44" y="26" width="22" height="4" rx="2" className="money-jar__slot" />
        {[[60, 54], [60, 114], [30, 84], [90, 84]].map(([x, y]) => (
          <circle key={`${x}-${y}`} cx={x} cy={y} r="2" fill="#5b6570" />
        ))}
      </>
    ),
    rim: '#5b6570',
  },
  // 5. golden treasure chest with gems
  treasure: {
    window: 'M38 80h44q4 0 4 4v32q0 4-4 4H38q-4 0-4-4V84q0-4 4-4Z',
    fillTop: 80,
    fillBottom: 120,
    slotX: 60,
    label: { x: 34, y: 34, width: 52 },
    back: (
      <>
        <rect x="10" y="62" width="100" height="64" rx="6" fill="#e6a817" stroke="#8a5d08" strokeWidth="3" />
        <path d="M10 64V52Q10 28 60 28Q110 28 110 52V64Z" fill="#f5c542" stroke="#8a5d08" strokeWidth="3" />
        <rect x="24" y="31" width="8" height="94" fill="#b7791f" />
        <rect x="88" y="31" width="8" height="94" fill="#b7791f" />
        <rect x="52" y="60" width="16" height="16" rx="3" fill="#8a5d08" />
        <circle cx="60" cy="66" r="2.5" fill="#f5c542" />
        <path d="M14 54l4-5 4 5-4 5Z" fill="#e11d48" />
        <path d="M98 54l4-5 4 5-4 5Z" fill="#10b981" />
      </>
    ),
    front: (
      <>
        <rect x="48" y="29" width="24" height="4" rx="2" className="money-jar__slot" />
        <path d="M108 10l2 5 5 2-5 2-2 5-2-5-5-2 5-2Z" fill="#fbbf24" />
      </>
    ),
    rim: '#8a5d08',
  },
}

// Coins lying on the surface of the pile and a few more inside it (x, y relative to the surface).
const SURFACE_COINS = [
  [24, 1], [38, -2], [52, 0], [66, -3], [80, 0], [94, -1],
  [31, 6], [59, 5], [87, 6],
]
const INNER_COINS = [[28, 18], [62, 24], [92, 16], [44, 36], [78, 42], [30, 54], [64, 60], [96, 58]]

// Stars of the stage, e.g. stage 2: ★★☆☆☆ (gold = reached)
function Stars({ stage }) {
  return (
    <span className="money-jar__stars" aria-hidden="true">
      {Array.from({ length: STAGES }, (_, i) => (
        <span key={i} className={i < stage ? 'money-jar__star--on' : undefined}>
          ★
        </span>
      ))}
    </span>
  )
}

export default function MoneyJar({ amount, visible, dropKey = 0, celebrate = false }) {
  // A unique id for the clipPath: there can be more than one box on a page (e.g. the /design gallery).
  const clipId = `jar-window-${useId()}`
  const level = jarLevel(amount)
  const skin = visible ? SKINS[level.skin.id] : SKINS.jar
  const surface = skin.fillBottom - level.fill * (skin.fillBottom - skin.fillTop)
  const { label } = skin

  const description = visible
    ? `${level.skin.name}, poziom ${level.stage} z ${STAGES}. W skarbonce: ${amount} zł`
    : 'Stan skarbonki jest ukryty'

  return (
    <figure className="money-jar">
      <svg
        // key: a new skin is a new element, so the "pop" animation plays again
        key={visible ? level.skin.id : 'hidden'}
        className={`money-jar__art${celebrate ? ' money-jar__art--celebrate' : ''}`}
        viewBox="0 0 120 140"
        role="img"
        aria-label={description}
      >
        <defs>
          <clipPath id={clipId}>
            <path d={skin.window} />
          </clipPath>
        </defs>

        {skin.back}
        <path d={skin.window} className={visible ? 'money-jar__glass' : 'money-jar__frost-glass'} />

        {visible ? (
          // the pile moves up and down with a CSS transition when the amount changes
          <g clipPath={`url(#${clipId})`}>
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
          // frosted glass: soft light spots, nothing of the real content is drawn
          <g clipPath={`url(#${clipId})`} className="money-jar__frost">
            <circle cx="40" cy="70" r="22" />
            <circle cx="82" cy="98" r="26" />
            <circle cx="56" cy="122" r="18" />
          </g>
        )}

        {/* a coin falling through the slot after a deposit; key restarts the animation */}
        {dropKey > 0 && (
          <ellipse key={dropKey} cx={skin.slotX} cy="0" rx="7" ry="7" className="money-jar__drop" />
        )}

        <path d={skin.window} className="money-jar__outline" style={skin.rim ? { stroke: skin.rim } : undefined} />
        {skin.front}

        {/* amount (or dots when hidden) in a white pill */}
        <g className="money-jar__label">
          <rect x={label.x} y={label.y} width={label.width} height="24" rx="12" />
          <text x={label.x + label.width / 2} y={label.y + 17} textAnchor="middle">
            {visible ? `${amount} zł` : '•••'}
          </text>
        </g>
      </svg>

      {visible && (
        <figcaption className="money-jar__caption">
          <span className="money-jar__name">
            {level.skin.name} <Stars stage={level.stage} />
          </span>
          <span>{level.isMax ? 'Najwyższy poziom' : `Następny poziom za ${level.nextAt - amount}\u00a0zł`}</span>
        </figcaption>
      )}
    </figure>
  )
}
