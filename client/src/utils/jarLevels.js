// Money jar levels (step 10b). The jar "grows" with the money deposited into the real jar:
// 5 kinds of money box (skins), each with 5 stages (shown as stars), so 25 levels in total.
// The gaps between thresholds grow from skin to skin (20 zł in the jar, 500 zł in the safe),
// so the first upgrades come quickly and the later ones are rarer.
//
// thresholds = the amount (zł) at which each stage starts. A skin ends where the next one starts;
// the last one ends at MAX_AMOUNT (from there on the safe stays full: the highest level).
// Order: a plain wooden crate, then its "upgrade", a golden treasure chest, and a safe at the top.
export const JAR_SKINS = [
  { id: 'jar', name: 'Słoik', thresholds: [0, 20, 40, 60, 80] },
  { id: 'pig', name: 'Świnka', thresholds: [100, 150, 200, 250, 300] },
  { id: 'chest', name: 'Skrzynka', thresholds: [400, 500, 600, 700, 800] },
  { id: 'treasure', name: 'Skrzynia skarbów', thresholds: [1000, 1250, 1500, 1750, 2000] },
  { id: 'safe', name: 'Sejf', thresholds: [2500, 3000, 3500, 4000, 4500] },
]
export const MAX_AMOUNT = 5000
export const STAGES = 5

// Everything the drawing needs for an amount, e.g. jarLevel(140) ->
//   { skin: { id: 'pig', name: 'Świnka', ... }, skinIndex: 1, stage: 1, level: 6,
//     fill: 0.13, nextAt: 150, isMax: false }
//   stage  - 1-5 inside the skin (number of stars), level - 1-25 overall
//   fill   - how full the drawing is: progress from the start of the skin to the next skin (0-1),
//            so the coins rise through the 5 stages and the next skin starts almost empty
//   nextAt - the amount of the next level (null at the highest level)
export function jarLevel(amount) {
  let skinIndex = 0
  while (skinIndex < JAR_SKINS.length - 1 && amount >= JAR_SKINS[skinIndex + 1].thresholds[0]) {
    skinIndex++
  }
  const skin = JAR_SKINS[skinIndex]
  const stage = skin.thresholds.filter((threshold) => amount >= threshold).length

  const start = skin.thresholds[0]
  const end = JAR_SKINS[skinIndex + 1]?.thresholds[0] ?? MAX_AMOUNT
  const isMax = amount >= MAX_AMOUNT
  // A non-empty box always shows at least a thin layer of coins.
  const progress = Math.min(1, (amount - start) / (end - start))
  const fill = amount > 0 ? Math.max(0.06, progress) : 0

  const nextAt = isMax ? null : stage < STAGES ? skin.thresholds[stage] : end

  return { skin, skinIndex, stage, level: skinIndex * STAGES + stage, fill, nextAt, isMax }
}
