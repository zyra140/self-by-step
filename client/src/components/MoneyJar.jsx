import { useId, useLayoutEffect, useRef } from 'react'
import { STAGES, jarLevel } from '../utils/jarLevels.js'

// Drawing of the money box (step 10b), inline SVG like the other illustrations.
//   amount    - money in the box (zł); it decides the skin and the stage (utils/jarLevels.js)
//   visible   - false: always the frosted level-1 jar, without the amount or the level (the skin alone
//               would tell the range of the amount, e.g. a safe = from 2500 zł)
//   dropKey   - changes after every deposit, so a new coin falls in (CSS animation)
//   celebrate - set by JarCard right after a deposit reached a new level: { id, fromAmount }.
//               A new stage: the box "pops" (scale 1 -> 1.08 -> 1). A new skin: the old box shrinks and
//               fades out, the new one pops in with a burst of sparkles. Every level-up has a new id,
//               so the animation plays again even when two level-ups come quickly one after another.
//
// Every skin is drawn in the same 120 x 140 box. `window` is the area where the pile of coins can be seen
// (clipPath): a glass window for the jar and the pig; for the open boxes (open: true - crate, safe,
// treasure chest) the space above the front wall or the inside, with no glass drawn. heap: true = the pile
// has a rounded top (a heap of coins), otherwise it is flat. fillTop/fillBottom = height range of the pile,
// slotX = where the falling coin goes, label = the place of the amount.
// minFill = the lowest pile level of a non-empty box, so a few coins are always visible (for the open
// boxes the bottom of the range is hidden behind the front wall).
//
// The 5 stages of a skin differ in two ways (one rule for every skin, not 25 drawings):
//   - trim: accent(color) draws the skin's ornament (jar band, pig collar, box corners, safe dial and
//     bolts, treasure bands) in the color of the stage: plain -> bronze -> silver -> gold -> gold + sparkles,
//   - size: the box grows from 80% (stage 1) to 100% (stage 5).
// Flat style (redesign "Schodki"): every skin has the same navy outline (LINE, the app's text color)
// and plain fills, like the rest of the interface.

// Outline of every skin: the navy text color of the app (--color-text in index.css).
const LINE = '#16213a'
// Trim color of each stage; null = the skin's plain look.
const TRIM = [null, '#b87333', '#d9dee4', '#f2b705', '#f2b705']
// Size of the drawing at stage 1-5; it grows from the bottom center, so the box "stands" in place.
const SCALE = [0.8, 0.85, 0.9, 0.95, 1]
const ORIGIN = { x: 60, y: 136 }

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
        <rect x="30" y="8" width="60" height="16" rx="5" fill="#3e4a61" />
        <rect x="48" y="14" width="24" height="4" rx="2" className="money-jar__slot" />
      </>
    ),
    // a band under the lid
    accent: (color) => color && <rect x="31" y="22" width="58" height="6" rx="3" fill={color} />,
  },
  // 2. ceramic piggy bank with a round window in its belly
  pig: {
    window: 'M32 92a20 20 0 1 0 40 0a20 20 0 1 0-40 0Z',
    fillTop: 72,
    fillBottom: 112,
    minFill: 0.12,
    slotX: 53,
    label: { x: 18, y: 48, width: 62 },
    back: (
      <g stroke={LINE} strokeWidth="2.5">
        <path d="M14 78q-9-2-7-9t8-1" fill="none" strokeLinecap="round" />
        {[28, 44, 66, 82].map((x) => (
          <rect key={x} x={x} y="104" width="12" height="24" rx="4" fill="#ffc2dd" />
        ))}
        <ellipse cx="58" cy="82" rx="46" ry="38" fill="#ffd9ec" />
        <path d="M76 50 88 30 94 54Z" fill="#ffc2dd" strokeLinejoin="round" />
        <ellipse cx="104" cy="86" rx="9" ry="12" fill="#ffc2dd" />
        <circle cx="105" cy="82" r="1.8" fill={LINE} stroke="none" />
        <circle cx="105" cy="90" r="1.8" fill={LINE} stroke="none" />
        <circle cx="88" cy="68" r="3" fill={LINE} stroke="none" />
      </g>
    ),
    front: <rect x="42" y="42" width="22" height="4" rx="2" className="money-jar__slot" />,
    rim: LINE,
    // a collar with a medal
    accent: (color) =>
      color && (
        <>
          <path d="M82 50Q74 84 84 116" fill="none" stroke={color} strokeWidth="6" strokeLinecap="round" />
          <circle cx="78" cy="96" r="5" fill={color} stroke="rgba(0, 0, 0, 0.25)" />
        </>
      ),
  },
  // 3. open wooden crate: the coins heap up above its edge
  chest: {
    open: true,
    heap: true,
    window: 'M16 0H104V72H16Z', // where coins can be seen: above the front wall, between the side walls
    fillTop: 40,
    fillBottom: 74,
    minFill: 0.4,
    slotX: 60,
    label: { x: 30, y: 90, width: 60 },
    back: <path d="M22 56H98L106 72H14Z" fill="#6b4423" />, // the inside, seen from above
    front: (
      <>
        <rect x="14" y="70" width="92" height="58" rx="3" fill="#c58a4f" stroke={LINE} strokeWidth="3" />
        <path d="M16 89H104M16 108H104" stroke="#a46d36" strokeWidth="2" />
        <rect x="12" y="66" width="96" height="7" rx="2" fill="#a46d36" stroke={LINE} strokeWidth="2" />
      </>
    ),
    // metal corners (iron when plain)
    accent: (color) =>
      [[12, 66], [96, 66], [12, 116], [96, 116]].map(([x, y]) => (
        <rect key={`${x}-${y}`} x={x} y={y} width="12" height="12" rx="2" fill={color ?? '#6b7280'} stroke={LINE} />
      )),
  },
  // 5. (last level) steel safe with its door open: coins fill the dark inside
  safe: {
    open: true,
    window: 'M18 26H80V114H18Z',
    fillTop: 34,
    fillBottom: 114,
    slotX: 49,
    label: { x: 20, y: 30, width: 58 },
    back: (
      <>
        <rect x="16" y="122" width="14" height="10" rx="2" fill="#4b5563" />
        <rect x="66" y="122" width="14" height="10" rx="2" fill="#4b5563" />
        <rect x="8" y="16" width="82" height="108" rx="8" fill="#9aa4ae" stroke={LINE} strokeWidth="3" />
        <rect x="16" y="24" width="66" height="92" rx="3" fill="#2f3742" />
      </>
    ),
    front: (
      <>
        <rect x="16" y="24" width="66" height="92" rx="3" fill="none" stroke={LINE} strokeWidth="2" />
        {/* the open door, swung to the right (seen at an angle) */}
        <path d="M90 18 112 28V112L90 122Z" fill="#b8c1ca" stroke={LINE} strokeWidth="3" strokeLinejoin="round" />
        <rect x="86" y="34" width="6" height="12" rx="2" fill="#4b5563" />
        <rect x="86" y="94" width="6" height="12" rx="2" fill="#4b5563" />
      </>
    ),
    // the dial, the handle and the bolts of the door (steel when plain)
    accent: (color) => (
      <>
        <ellipse cx="101" cy="60" rx="6" ry="8" fill={color ?? '#6b7280'} stroke={LINE} strokeWidth="1.5" />
        <ellipse cx="101" cy="60" rx="2" ry="3" fill="#4b5563" />
        <path d="M101 78v14" stroke={color ?? '#6b7280'} strokeWidth="4" strokeLinecap="round" />
        {[40, 104].map((y) => (
          <circle key={y} cx="107" cy={y} r="2.2" fill={color ?? '#6b7280'} stroke={LINE} strokeWidth="0.8" />
        ))}
      </>
    ),
  },
  // 4. golden treasure chest with the lid open and a heap of gold inside
  treasure: {
    open: true,
    heap: true,
    window: 'M12 0H108V68H12Z',
    fillTop: 30,
    fillBottom: 70,
    minFill: 0.35,
    slotX: 60,
    label: { x: 30, y: 98, width: 60 },
    back: (
      <>
        {/* the open lid behind the chest and its dark inside */}
        <path d="M12 64V36Q12 16 60 16Q108 16 108 36V64Z" fill="#d4961a" stroke={LINE} strokeWidth="3" />
        <path d="M20 64V40Q20 24 60 24Q100 24 100 40V64Z" fill="#6b4606" />
      </>
    ),
    front: (
      <>
        <rect x="10" y="66" width="100" height="62" rx="6" fill="#e6a817" stroke={LINE} strokeWidth="3" />
        <rect x="7" y="62" width="106" height="10" rx="3" fill="#f5c542" stroke={LINE} strokeWidth="2.5" />
        <rect x="52" y="74" width="16" height="18" rx="3" fill="#8a5d08" />
        <circle cx="60" cy="81" r="2.5" fill="#f5c542" />
        <rect x="59" y="82" width="2" height="5" fill="#f5c542" />
        <path d="M14 96l4-5 4 5-4 5Z" fill="#e11d48" />
        <path d="M98 96l4-5 4 5-4 5Z" fill="#10b981" />
        <path d="M108 6l2 5 5 2-5 2-2 5-2-5-5-2 5-2Z" fill="#fbbf24" />
      </>
    ),
    // two bands on the front (dark gold when plain)
    accent: (color) =>
      [26, 86].map((x) => (
        <rect key={x} x={x} y="72" width="8" height="55" fill={color ?? '#b7791f'} stroke={LINE} strokeWidth="1" />
      )),
    // higher stages: more treasure - gems on the heap and coins spilling over the edge
    onHeap: (stage) => (
      <>
        {stage >= 2 && <Gem x={42} y={heapY(42) - 4} color="#e11d48" />}
        {stage >= 3 && <Gem x={78} y={heapY(78) - 3} color="#10b981" />}
        {stage >= 4 && <Gem x={60} y={heapY(60) - 6} color="#2563eb" size={6} />}
        {stage >= 5 && <Crown x={60} y={heapY(60) - 8} />}
      </>
    ),
    spill: (stage) => (
      <>
        {stage >= 4 && (
          <>
            {/* coins on the edge, sliding down the sides and lying on the ground */}
            {[[18, 61], [27, 60], [94, 60], [103, 61]].map(([x, y]) => (
              <ellipse key={`${x}-${y}`} cx={x} cy={y} rx="6" ry="2.6" className="money-jar__coin" />
            ))}
            <ellipse cx="11" cy="80" rx="5" ry="2.4" transform="rotate(70 11 80)" className="money-jar__coin" />
            <ellipse cx="109" cy="86" rx="5" ry="2.4" transform="rotate(-70 109 86)" className="money-jar__coin" />
            {[[6, 131], [14, 132], [10, 127], [106, 132], [114, 131], [110, 127]].map(([x, y]) => (
              <ellipse key={`${x}-${y}`} cx={x} cy={y} rx="6" ry="2.6" className="money-jar__coin" />
            ))}
          </>
        )}
        {stage >= 5 && (
          <>
            {[[3, 122], [117, 122], [22, 134], [98, 134]].map(([x, y]) => (
              <ellipse key={`${x}-${y}`} cx={x} cy={y} rx="6" ry="2.6" className="money-jar__coin" />
            ))}
            <Gem x={18} y={125} color="#a855f7" size={4} />
            <Gem x={102} y={125} color="#e11d48" size={4} />
          </>
        )}
      </>
    ),
  },
}

// A gem: a diamond shape with a light facet. (x, y) = center, size = half of its height.
function Gem({ x, y, color, size = 5 }) {
  const w = size * 0.8
  return (
    <g className="money-jar__gem">
      <path d={`M${x} ${y - size}l${w} ${size}-${w} ${size}-${w}-${size}Z`} fill={color} stroke="rgba(0, 0, 0, 0.3)" />
      <path d={`M${x} ${y - size}l-${w / 2} ${size / 2}h${w}Z`} fill="rgba(255, 255, 255, 0.55)" />
    </g>
  )
}

// A small golden crown on top of the heap (last stage of the treasure chest).
function Crown({ x, y }) {
  return (
    <path
      className="money-jar__gem"
      d={`M${x - 9} ${y + 4}v-9l4.5 4 4.5-7 4.5 7 4.5-4v9Z`}
      fill="#fcd34d"
      stroke={LINE}
      strokeWidth="1.2"
      strokeLinejoin="round"
    />
  )
}

// Coins lying on the surface of the pile and a few more inside it (x, y relative to the surface).
const SURFACE_COINS = [
  [24, 1], [38, -2], [52, 0], [66, -3], [80, 0], [94, -1],
  [31, 6], [59, 5], [87, 6],
]
// Rounded top of a heap of coins: lower at the edges than in the middle (a quadratic curve).
const HEAP = 'M0 14Q60 -10 120 14V142H0Z'
// Height of that curve at x, so the coins on the surface lie on the heap.
function heapY(x) {
  const t = x / 120
  return 14 * (1 - t) ** 2 - 20 * t * (1 - t) + 14 * t ** 2 + 2
}
const INNER_COINS = [[28, 18], [62, 24], [92, 16], [44, 36], [78, 42], [30, 54], [64, 60], [96, 58]]

// Stars of the stage, e.g. stage 2: ★★☆☆☆ (gold = reached). Also used by the small jar card on Today.
export function Stars({ stage }) {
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

// The drawing itself (one <svg>). MoneyJar draws it once, or twice during a skin change (old + new).
function JarArt({ amount, visible, dropKey = 0, artRef, className = '' }) {
  // A unique id for the clipPath: there can be more than one box on a page (e.g. the /design gallery).
  const clipId = `jar-window-${useId()}`
  const level = jarLevel(amount)
  const skin = visible ? SKINS[level.skin.id] : SKINS.jar
  // A non-empty box starts at minFill and still rises evenly up to full.
  const minFill = skin.minFill ?? 0
  const fill = level.fill > 0 ? minFill + (1 - minFill) * level.fill : 0
  const surface = skin.fillBottom - fill * (skin.fillBottom - skin.fillTop)
  // Hidden: the plain level-1 jar at full size, so neither the trim nor the size tells anything.
  const stageIndex = visible ? level.stage - 1 : null
  const scale = visible ? SCALE[stageIndex] : 1
  // The amount label is not scaled (the text stays readable), only moved together with the box.
  const move = (value, origin) => origin + (value - origin) * scale
  // Only its center moves; width and height stay, so a long amount (e.g. "2500 zł") still fits.
  const label = {
    x: move(skin.label.x + skin.label.width / 2, ORIGIN.x) - skin.label.width / 2,
    y: move(skin.label.y + 12, ORIGIN.y) - 12,
    width: skin.label.width,
  }

  const description = visible
    ? `${level.skin.name}, poziom ${level.stage} z ${STAGES}. W skarbonce: ${amount} zł`
    : 'Stan skarbonki jest ukryty'

  return (
    <svg
      ref={artRef}
      className={`money-jar__art ${className}`}
      viewBox="0 0 120 140"
      role="img"
      aria-label={description}
    >
      <defs>
        <clipPath id={clipId}>
          <path d={skin.window} />
        </clipPath>
      </defs>

      {/* the box: grows with the stage (CSS transition, so a new stage grows smoothly) */}
      <g
        className="money-jar__box"
        style={{ transform: `scale(${scale})`, transformOrigin: `${ORIGIN.x}px ${ORIGIN.y}px` }}
      >
        {skin.back}
        {!skin.open && (
          <path d={skin.window} className={visible ? 'money-jar__glass' : 'money-jar__frost-glass'} />
        )}

        {visible ? (
          // the pile moves up and down with a CSS transition when the amount changes;
          // an empty box (0 zł) has no pile at all (the coins on its top would stick out above the bottom)
          <g clipPath={`url(#${clipId})`} visibility={amount > 0 ? 'visible' : 'hidden'}>
            <g className="money-jar__pile" style={{ transform: `translateY(${surface}px)` }}>
              {skin.heap ? (
                <path d={HEAP} className="money-jar__coins" />
              ) : (
                <rect x="0" y="2" width="120" height="140" className="money-jar__coins" />
              )}
              {INNER_COINS.map(([x, y]) => (
                <ellipse key={`${x}-${y}`} cx={x} cy={y} rx="8" ry="3.5" className="money-jar__coin-inner" />
              ))}
              {SURFACE_COINS.map(([x, y]) => (
                <ellipse
                  key={`${x}-${y}`}
                  cx={x}
                  cy={y + (skin.heap ? heapY(x) : 0)}
                  rx="8"
                  ry="3.5"
                  className="money-jar__coin"
                />
              ))}
              {skin.onHeap?.(level.stage)}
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

        {!skin.open && (
          <path d={skin.window} className="money-jar__outline" style={skin.rim ? { stroke: skin.rim } : undefined} />
        )}
        {skin.front}
        {/* the trim changes its color smoothly (CSS transition on fill) */}
        {visible && <g className="money-jar__trim">{skin.accent(TRIM[stageIndex])}</g>}
        {visible && skin.spill?.(level.stage)}
      </g>

      {/* the last stage: sparkles around the box (the next one will be a new box) */}
      {visible && stageIndex === STAGES - 1 && (
        <g className="money-jar__sparkles">
          {[[10, 22], [110, 48], [8, 98]].map(([x, y]) => (
            <path key={`${x}-${y}`} d={`M${x} ${y - 6}l1.6 4.4 4.4 1.6-4.4 1.6-1.6 4.4-1.6-4.4-4.4-1.6 4.4-1.6Z`} />
          ))}
        </g>
      )}

      {/* amount in a white pill (not dots when hidden: they looked like the "⋯" button) */}
      <g className="money-jar__label">
        <rect x={label.x} y={label.y} width={label.width} height="24" rx="12" />
        <text x={label.x + label.width / 2} y={label.y + 17} textAnchor="middle">
          {visible ? `${amount} zł` : 'ukryte'}
        </text>
      </g>
    </svg>
  )
}

// Sparkles flying out of the middle when a new box appears: [dx, dy] = where each one flies.
const BURST = [[0, -60], [42, -42], [60, 0], [42, 42], [0, 60], [-42, 42], [-60, 0], [-42, -42]]

const prefersReducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

// showNext: the "Następny poziom za X zł" line under the name (the /jar page shows its own progress bar instead).
export default function MoneyJar({ amount, visible, dropKey = 0, celebrate = null, showNext = true }) {
  const artRef = useRef(null)
  const level = jarLevel(amount)
  // A skin change: the box before the deposit is drawn on top of the new one and shrinks away.
  const isNewSkin = Boolean(celebrate) && visible && jarLevel(celebrate.fromAmount).skin.id !== level.skin.id

  // Web Animations API (element.animate) instead of a CSS class: it can be started again at any time.
  // useLayoutEffect runs before the browser paints, so the new box never flashes at full size first.
  const celebrateId = celebrate?.id
  useLayoutEffect(() => {
    if (!celebrateId || !artRef.current || prefersReducedMotion()) return
    if (isNewSkin) {
      // waits (scale 0) while the old box leaves, then pops in
      artRef.current.animate(
        [
          { transform: 'scale(0)', opacity: 0 },
          { transform: 'scale(0)', opacity: 0, offset: 0.3 },
          { transform: 'scale(1.1)', opacity: 1, offset: 0.75 },
          { transform: 'scale(1)', opacity: 1 },
        ],
        { duration: 1000, easing: 'ease-out' },
      )
    } else {
      artRef.current.animate(
        [{ transform: 'scale(1)' }, { transform: 'scale(1.08)' }, { transform: 'scale(1)' }],
        { duration: 500, easing: 'ease-out' },
      )
    }
  }, [celebrateId, isNewSkin])

  return (
    <figure className="money-jar">
      <div className="money-jar__stage">
        <JarArt
          // a new skin is a new element (so its CSS transitions do not start from the old skin's sizes)
          key={visible ? level.skin.id : 'hidden'}
          amount={amount}
          visible={visible}
          dropKey={dropKey}
          artRef={artRef}
        />
        {isNewSkin && (
          <>
            <JarArt
              key={`leaving-${celebrate.id}`}
              amount={celebrate.fromAmount}
              visible
              className="money-jar__art--leaving"
            />
            <svg key={`burst-${celebrate.id}`} className="money-jar__burst" viewBox="0 0 120 140" aria-hidden="true">
              {BURST.map(([dx, dy]) => (
                <path
                  key={`${dx}-${dy}`}
                  d="M60 62l2 6 6 2-6 2-2 6-2-6-6-2 6-2Z"
                  style={{ '--dx': `${dx}px`, '--dy': `${dy}px` }}
                />
              ))}
            </svg>
          </>
        )}
      </div>

      {visible && (
        <figcaption className="money-jar__caption">
          <span className="money-jar__name">
            {level.skin.name} <Stars stage={level.stage} />
          </span>
          {showNext && (
            <span>{level.isMax ? 'Najwyższy poziom' : `Następny poziom za ${level.nextAt - amount}\u00a0zł`}</span>
          )}
        </figcaption>
      )}
    </figure>
  )
}
