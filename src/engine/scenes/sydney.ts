import { clamp, CW, K, lerp, noise, SH, smooth } from "../core"
import { createBankPainter, createPainter, type DynamicDrawContext, M, type ScenePreset } from "./types"

/**
 * Sydney — Real Single Vantage Point (Southern Hemisphere! 33.86°S):
 * Mrs Macquarie's Chair looking west-northwest across Sydney Harbour toward the Sydney Opera House
 * (悉尼歌剧院) in front-right and the Sydney Harbour Bridge (悉尼海港大桥) arching behind-left.
 */
const SHORE = 73

/**
 * Draws one billowing spherical sail shell of the Sydney Opera House with bright sunlit ceramic
 * tiles on the outer curve and recessed warm glass atrium mouth underneath.
 */
function drawOperaShell(
  p: ReturnType<typeof createPainter>,
  baseX: number,
  baseY: number,
  height: number,
  width: number,
  lean: number,
) {
  for (let j = 0; j < height; j++) {
    const f = j / Math.max(1, height - 1) // 0 at sharp tip .. 1 at podium base
    const y = baseY - height + j
    // Graceful billowing curved sail spine leaning outward
    const spineX = baseX + lean * Math.pow(1 - f, 1.55)
    const leftSpan = Math.round(Math.sin(Math.pow(f, 0.72) * Math.PI * 0.54) * width * 0.64)
    const rightSpan = Math.round(Math.sin(Math.pow(f, 0.82) * Math.PI * 0.52) * width * 0.44)
    const xStart = Math.round(spineX - leftSpan)
    const xEnd = Math.round(spineX + rightSpan)

    for (let x = xStart; x <= xEnd; x++) {
      const nx = (x - spineX) / Math.max(1, width * 0.52)
      const isBackRim = x === xStart || x === xStart + 1
      const isFrontRim = x === xEnd
      // Compact recessed glass arch mouth only at the very bottom-front quarter
      const inMouth =
        f > 0.64 &&
        (lean < 0 ? x > spineX + 1 && x < xEnd - 1 : x < spineX - 1 && x > xStart + 1)
      if (inMouth) {
        const mullion = (x + y) % 3 === 0
        p.put(x, y, mullion ? M.SIDE : M.GLASS, mullion ? 0.85 : 0.45, 0)
      } else if (isBackRim) {
        // Crisp sunlit white leading edge + subtle separation contour between overlapping sails
        p.put(x, y, x === xStart ? M.SIDE : M.ROOF, x === xStart ? 0.55 : 2.85, -0.7)
        if (x !== xStart) p.tint(x, y, 0.92, 0.4)
      } else if (isFrontRim) {
        p.put(x, y, M.SIDE, 0.72, 0.7)
      } else {
        // Luminous white glazed ceramic sail surface curving smoothly from bright sun to soft shadow
        const sailTone = lerp(2.9, 1.75, clamp((nx + 0.8) * 0.55, 0, 1))
        p.put(x, y, M.WALL, sailTone, nx * 0.75)
        p.tint(x, y, lerp(0.95, 0.45, clamp((nx + 0.8) * 0.55, 0, 1)), 0.35)
      }
    }
  }
}

/**
 * Sydney Opera House (悉尼歌剧院) perched on Bennelong Point right-of-center (ux = 68..122,
 * shell peaks at uy ~ 46..50 so the top-right temperature numeral stays completely open!).
 */
function drawOperaHouse(p: ReturnType<typeof createPainter>, baseU: number) {
  const yBase = Math.round(baseU * K)
  const podY = Math.round((baseU - 5.5) * K)

  // Monumental granite podium platform jutting into Sydney Harbour
  p.rect(Math.round(64 * K), podY, Math.round(60 * K), yBase - podY, M.SIDE, 1.45, -0.2)
  p.rect(Math.round(63 * K), podY, Math.round(62 * K), 2, M.ROOF, 2.35, 0)
  for (let ux = 67; ux < 120; ux += 4.5) {
    p.urect(ux, baseU - 3.8, 2.2, 2.4, M.GLASS, 0.45)
  }

  // Sculptural billowing white sail clusters layered front-to-back with crisp overlap contours
  drawOperaShell(p, Math.round(73 * K), podY, 20, 21, -7)
  drawOperaShell(p, Math.round(83 * K), podY, 29, 26, -9)
  drawOperaShell(p, Math.round(92 * K), podY, 37, 30, -10)
  drawOperaShell(p, Math.round(100 * K), podY, 24, 22, 8)
  drawOperaShell(p, Math.round(110 * K), podY, 29, 25, -8)
  drawOperaShell(p, Math.round(118 * K), podY, 21, 20, 7)
}

/**
 * Sydney Harbour Bridge ("The Coathanger" / 悉尼海港大桥) — monumental steel through-arch spanning
 * left-to-center behind the Opera House (ux = 4..74, arch apex at uy = 30).
 */
function drawHarbourBridge(p: ReturnType<typeof createPainter>, shoreU: number) {
  const xStart = Math.round(10 * K)
  const xEnd = Math.round(66 * K)
  const deckY = Math.round((shoreU - 9) * K)
  const waterY = Math.round(shoreU * K)
  const archRise = 34 // Upper steel truss chord rise in cells

  // Horizontal bridge deck spanning left across the harbour
  p.rect(0, deckY, Math.round(76 * K), 3, M.WALL, 1.85, 0)
  p.rect(0, deckY + 3, Math.round(76 * K), 1, M.SIDE, 0.85, 0)
  for (let x = 4; x < Math.round(72 * K); x += 7) p.put(x, deckY - 1, M.GLASS, 0.5)

  // Signature twin parabolic steel arch chords + cross-lattice trusses + vertical hangers
  for (let x = xStart; x <= xEnd; x++) {
    const f = (x - xStart) / (xEnd - xStart)
    const archCurve = 4 * f * (1 - f) // 0 at pylons .. 1 at crown
    const yLower = Math.round(deckY + 4 - archCurve * (archRise - 3))
    const yUpper = Math.round(deckY - 6 - archCurve * (archRise + 5))

    // Upper & lower main steel arch ribs
    p.put(x, yUpper, M.METAL, 2.2, 0)
    p.put(x, yUpper + 1, M.METAL, 1.75, 0)
    p.put(x, yLower, M.METAL, 2.0, 0)
    p.put(x, yLower - 1, M.METAL, 1.65, 0)

    // Diagonal steel lattice webbing between upper and lower arch chords
    for (let y = yUpper + 2; y < yLower - 1; y++) {
      if (((x + y) % 5 + 5) % 5 === 0 || ((x - y) % 5 + 5) % 5 === 0) {
        p.put(x, y, M.METAL, 1.55, 0)
      }
    }

    // Vertical deck hangers suspended from the lower arch chord
    if (x % 4 === 0 && yLower < deckY) {
      for (let y = yLower + 1; y < deckY; y++) {
        p.put(x, y, M.METAL, 1.35, 0)
      }
    }
  }

  // Iconic twin Art Deco granite bridge pylons anchoring both ends of the steel arch
  for (const px of [xStart - 2, xEnd + 2]) {
    const topY = Math.round(45 * K)
    for (let y = topY; y < waterY; y++) {
      const hw = y < topY + 6 ? 4 : 5
      for (let dx = -hw; dx <= hw; dx++) {
        const isLeft = dx < 0
        p.put(px + dx, y, isLeft ? M.WALL : M.SIDE, isLeft ? 1.85 : 1.15, isLeft ? -0.5 : 0.55)
      }
    }
    p.rect(px - 4, topY, 9, 2, M.ROOF, 2.1, 0)
  }
}

function buildLand() {
  const p = createPainter()

  // 1. Distant North Sydney / Circular Quay low CBD towers behind the bridge
  const cbd: Array<[number, number, number, number]> = [
    [1, 6, 56, 1001],
    [18, 6.5, 52, 1002],
    [27, 6, 54, 1003],
    [36, 7, 50, 1004],
    [46, 6.5, 53, 1005],
    [55, 6, 55, 1006],
    [125, 6, 59, 1007],
    [132, 6, 62, 1008],
  ]
  for (const [ux, uw, topY, seed] of cbd) {
    p.tower({
      ux,
      uw,
      topY,
      baseY: SHORE,
      seed,
      toneFront: 1.55,
      toneSide: 1.0,
      winStepX: 3,
      winStepY: 4,
      winDensity: 0.48,
    })
  }

  // 2. Hero 1: Sydney Harbour Bridge arching across the left-center harbour
  drawHarbourBridge(p, SHORE)

  // 3. Hero 2: Sydney Opera House glowing white sails on Bennelong Point
  drawOperaHouse(p, SHORE)

  // 4. Sydney Harbour sparkling blue water
  p.fillWater(SHORE)

  return { mat: p.mat, base: p.base, turn: p.turn, accent: p.accent, accentGlow: p.accentGlow }
}

function buildBank() {
  const b = createBankPainter()

  // Mrs Macquarie's Point natural coastal sandstone rocks & botanic garden headland
  b.fillBottom(
    (u) =>
      105.6 -
      smooth(36, -6, u) * 7.2 -
      smooth(104, 144, u) * 6.4 +
      (noise(u / 4.2, 14) - 0.5) * 2.2,
  )

  // Coastal Australian eucalyptus / fig bushes framing both rocky headlands
  for (const [cxU, cyU, r] of [
    [7, 96, 10],
    [16, 99, 8],
    [124, 99, 8],
    [132, 96, 11],
  ] as Array<[number, number, number]>) {
    const cx = cxU * K
    const cy = cyU * K
    for (let dy = -r; dy <= r; dy++) {
      for (let dx = -r; dx <= r; dx++) {
        if (dx * dx + dy * dy <= r * r + (noise(cx + dx, cy + dy) - 0.5) * 18) {
          b.set(cx + dx, cy + dy)
        }
      }
    }
  }

  return b.bank
}

/** Graceful sailboats tacking across Sydney Harbour under the Bridge & Opera House. */
function drawWaterDynamic(ctx: DynamicDrawContext) {
  const { tone, t, night, lamp, rain, wind, sto, waterY } = ctx
  const sailTone = lerp(3.0, 1.45, Math.max(night, sto * 0.5))
  const hullTone = lerp(0.55, 0.22, night)
  const mastLight = lerp(0.9, 3.2, lamp)

  const put = (x: number, y: number, v: number) => {
    if (x >= 0 && x < CW && y >= waterY - 16 && y < SH) tone[y * CW + x] = v
  }

  // Two yachts at different depths gliding smoothly in opposite directions
  const yachts: Array<[number, number, number, 1 | -1]> = [
    [((38 + t * 1.4) % 148 - 10) * K, waterY + 10 * K, 1.0, 1],
    [(((118 - t * 1.1) % 148) + 148) % 148 * K - 10 * K, waterY + 17 * K, 1.25, -1],
  ]

  for (const [bxF, byBase, sc, dir] of yachts) {
    const bx = Math.round(bxF)
    const bob = Math.max(rain, wind) > 0.4 && Math.sin(t * 5.2 + sc * 3) > 0 ? 1 : 0
    const by = Math.round(byBase) + bob
    const h = Math.round(12 * sc)

    for (let j = 0; j < h; j++) {
      put(bx, by - j, hullTone)
      if (j >= 2 && j < h - 1) {
        const mainW = Math.max(1, Math.round(((h - j) / h) * 6 * sc))
        const jibW = Math.max(0, Math.round(((h - 1 - j) / h) * 3.5 * sc))
        for (let dx = 1; dx <= mainW; dx++) put(bx + dir * dx, by - j, sailTone)
        for (let dx = 1; dx <= jibW; dx++) put(bx - dir * dx, by - j, sailTone * 0.88)
      }
    }
    if (lamp > 0.4) put(bx, by - h, mastLight)
    const hw = Math.round(7 * sc)
    for (let dx = -hw; dx <= hw; dx++) {
      put(bx + dx, by, sailTone * 0.85)
      put(bx + dx, by + 1, hullTone)
    }
    for (let j = 1; j <= 3; j++) {
      for (let dx = -hw + j; dx <= hw - j; dx++) {
        const sway = Math.round(Math.sin(t * 5.2 + dx * 0.5 + j) * 1.2)
        put(bx + dx + sway, by + 1 + j, Math.min(tone[(by + 1 + j) * CW + clamp(bx + dx + sway, 0, CW - 1)] as number, 0.6 + j * 0.25))
      }
    }
  }
}

export const sydneyScene: ScenePreset = {
  id: "sydney",
  nameZh: "悉尼",
  nameEn: "Sydney",
  taglineZh: "麦考瑞夫人岬 · 悉尼歌剧院 · 海港大桥",
  taglineEn: "Sydney Harbour · Opera House · Harbour Bridge",
  spot: { hex: "fffef6", nightHex: "f5f2e6", mode: "both" },
  shoreY: SHORE,
  hasWater: true,
  buildLand,
  buildBank,
  drawWaterDynamic,
}
