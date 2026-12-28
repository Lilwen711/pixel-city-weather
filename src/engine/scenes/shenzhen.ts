import { clamp, CW, fbm, hash, K, lerp, noise, ridge, SH, smooth, unit } from "../core"
import {
  createBankPainter,
  createForegroundPainter,
  createPainter,
  type DynamicDrawContext,
  FG,
  M,
  type ScenePreset,
} from "./types"

/**
 * Shenzhen — Real Single Vantage Point (Talent Park looking west across Houhai Inner Bay):
 * China Resources "Spring Bamboo" (华润春笋) rises on the left third (ux = 34) in authentic
 * cool silver-white/light-grey diagrid steel & glass by day, glowing with signature warm-gold
 * interior office lights and crown illumination reflected across Houhai Bay at night.
 */
const SHORE = 73
const CHUNSUN_U = 34

// Dananshan (大南山) coastal ridge rising behind Houhai on the left and tapering toward the bay on the right
const DANANSHAN = ridge([
  -10, 52, 8, 49, 22, 46, 36, 48.5, 52, 54, 68, 59, 86, 62, 108, 65, 128, 67, 150, 68,
])

const FOOTHILLS = ridge([
  -10, 63, 16, 60, 38, 62.5, 64, 65.5, 92, 67.5, 122, 68.5, 150, 69,
])

/**
 * China Resources Tower ("Spring Bamboo" / 华润春笋, 392.5m) — Hero landmark of Houhai Bay.
 * Slot 1: cool silver-white / light-grey diagrid glass curtain wall (daytime pigment).
 * Slot 2: authentic warm-gold interior office & sky-lobby glow (nighttime emissive only).
 */
function drawChunSunHero(p: ReturnType<typeof createPainter>, centerU: number, baseU: number) {
  const cx = Math.round(centerU * K)
  const yTop = Math.round(16 * K)
  const yBase = Math.round(baseU * K)
  const totalH = yBase - yTop
  const maxHalf = 11.4

  // Crisp silver metallic apex spire
  p.line(cx, yTop - 6, cx, yTop, M.METAL, 2.42, 1, 0)
  for (let y = yTop - 6; y <= yTop; y++) p.tint(cx, y, 0.55, 0, 1)

  for (let y = yTop; y < yBase; y++) {
    const t = (y - yTop) / totalH // 0 at apex .. 1 at base
    // Authentic Spring Bamboo bullet-taper curve: slender pointed top, rounded mid-body, subtle base tuck
    const profile = Math.pow(clamp(t, 0, 1), 0.54) * (1.04 - 0.07 * t * t)
    const halfW = Math.max(1, Math.round(maxHalf * profile))

    for (let dx = -halfW; dx <= halfW; dx++) {
      const x = cx + dx
      const nx = dx / Math.max(1, halfW) // -1..+1 cylindrical normal for smooth solar shading
      const isEdge = Math.abs(dx) === halfW
      // Fine architectural diagrid exoskeleton wrapping the conical facade
      const diagA = (((x + y) % 6) + 6) % 6 === 0
      const diagB = (((x - y) % 6) + 6) % 6 === 0
      const isDiag = diagA || diagB
      // Vertical steel flutes converging toward the tapered crown
      const isCrownRib = t < 0.28 && Math.abs(dx) === Math.round(halfW * 0.45)

      if (isEdge || isCrownRib) {
        p.put(x, y, M.METAL, nx < 0 ? 2.42 : 1.48, nx)
        // Cool silver-white architectural ribs by day (Slot 1); subtle warm crown edge glint at night
        if (t < 0.22 && isCrownRib) {
          p.tint(x, y, 0, 0.72, 2)
        } else {
          p.tint(x, y, nx < 0.15 ? 0.62 : 0.32, 0, 1)
        }
      } else {
        // Horizontal office floor bands with authentic warm-gold interior lighting at night
        const isWinRow = y % 3 === 1
        const winProb = lerp(0.36, 0.66, smooth(0.08, 0.86, t))
        if (isWinRow && !isDiag && hash(x * 7 + 31, y * 13 + 5) < winProb) {
          p.put(x, y, M.GLASS, 0.48)
          // Slot 2 emissive warm gold: completely unlit in bright daytime, glowing softly at dusk/night!
          p.tint(x, y, 0, 0.92, 2)
        } else if (t < 0.16 && !isDiag && y % 2 === 0 && Math.abs(dx) < halfW) {
          // Iconic warm translucent lantern glow inside the tapered top sky-lobby crown at night
          p.put(x, y, M.WALL, lerp(2.26, 1.32, (nx + 1) * 0.5), nx * 0.75)
          p.tint(x, y, 0, 0.85, 2)
        } else {
          // Cylindrical cool silver-grey steel & glass shading (Slot 1 pigment only)
          const shade = lerp(2.28, 1.12, (nx + 1) * 0.5) + (isDiag ? 0.2 : 0)
          p.put(x, y, nx < 0.2 ? M.WALL : M.SIDE, shade, nx * 0.85)
          if (isDiag || nx < -0.1) {
            p.tint(x, y, isDiag ? 0.58 : 0.34, 0, 1)
          }
        }
      }
    }
  }
}

/**
 * One Shenzhen Bay (深圳湾一号) — Sculptural stepped waterfront residential/office towers
 * immediately south (left) of Spring Bamboo along Houhai Bay.
 */
function drawShenzhenBayOne(p: ReturnType<typeof createPainter>, leftU: number, baseU: number) {
  p.tower({
    ux: leftU + 8,
    uw: 7.5,
    topY: 31,
    baseY: baseU,
    seed: 101,
    split: 0.58,
    toneFront: 2.02,
    toneSide: 1.24,
    winStepX: 3,
    winStepY: 3,
    winDensity: 0.58,
    crown: "stepped",
  })
  p.tower({
    ux: leftU,
    uw: 6.5,
    topY: 40,
    baseY: baseU,
    seed: 102,
    split: 0.6,
    toneFront: 1.9,
    toneSide: 1.18,
    winStepX: 3,
    winStepY: 4,
    winDensity: 0.54,
    crown: "slope-right",
  })
  p.tower({
    ux: leftU + 16,
    uw: 5.5,
    topY: 47,
    baseY: baseU,
    seed: 103,
    toneFront: 1.75,
    toneSide: 1.12,
    winDensity: 0.52,
  })
}

/**
 * Houhai Headquarters cluster (后海总部基地) extending north (right) of Spring Bamboo,
 * kept cleanly below uy = 44 to preserve the top-right temperature numeral clarity.
 */
function drawHouhaiCluster(p: ReturnType<typeof createPainter>, baseU: number) {
  const bgTowers: Array<[number, number, number, number]> = [
    [4, 5.5, 53, 201],
    [13, 6, 48, 202],
    [39, 5.5, 45, 203],
    [62, 6, 46, 204],
    [76, 6.5, 50, 205],
    [92, 6, 52, 206],
    [108, 5.5, 56, 207],
    [122, 6, 60, 208],
  ]
  for (const [ux, uw, topY, seed] of bgTowers) {
    p.tower({
      ux,
      uw,
      topY,
      baseY: baseU,
      seed,
      toneFront: 1.38,
      toneSide: 0.94,
      winStepX: 3,
      winStepY: 4,
      winDensity: 0.4,
    })
  }

  p.tower({ ux: 0.5, uw: 6, topY: 50, baseY: baseU, seed: 211, crown: "flat", winDensity: 0.48 })
  drawShenzhenBayOne(p, 7.5, baseU)
  drawChunSunHero(p, CHUNSUN_U, baseU)

  p.tower({ ux: 46, uw: 7, topY: 43, baseY: baseU, seed: 221, crown: "stepped", winDensity: 0.62 })
  p.tower({ ux: 54.5, uw: 6.5, topY: 47, baseY: baseU, seed: 222, crown: "slope-right", winDensity: 0.58 })
  p.tower({ ux: 63, uw: 7.5, topY: 46, baseY: baseU, seed: 223, crown: "flat", winDensity: 0.6 })
  p.tower({ ux: 72.5, uw: 6.5, topY: 51, baseY: baseU, seed: 224, crown: "slope-left", winDensity: 0.54 })
  p.tower({ ux: 81, uw: 6, topY: 55, baseY: baseU, seed: 225, crown: "flat", winDensity: 0.5 })
  p.tower({ ux: 89, uw: 5.5, topY: 59, baseY: baseU, seed: 226, crown: "flat", winDensity: 0.44 })
  p.tower({ ux: 97, uw: 5, topY: 63, baseY: baseU, seed: 227, crown: "flat", winDensity: 0.36 })

  // Talent Park pavilion silhouette (求贤阁) on the serene open right peninsula
  p.urect(114.5, baseU - 5.5, 11, 4.3, M.WALL, 1.75, -0.3)
  p.urect(113.5, baseU - 6.8, 13, 1.4, M.ROOF, 0.8, 0)
  for (let gx = 116; gx <= 123.5; gx += 2.2) {
    p.urect(gx, baseU - 4.2, 1.2, 2.2, M.GLASS, 0.4)
  }
}

function buildLand() {
  const p = createPainter()

  // 1. Dananshan (大南山) behind Houhai
  for (let x = 0; x < CW; x++) {
    const ux = unit(x)
    const far = DANANSHAN(ux) + (noise(ux / 3.8, 7) - 0.5) * 2.1
    const mid = FOOTHILLS(ux) + (noise(ux / 2.5, 19) - 0.5) * 1.2
    const slope = (DANANSHAN(ux + 3) - DANANSHAN(ux - 3)) / 6
    for (let y = 0; y < SHORE * K; y++) {
      const uy = unit(y)
      if (uy >= far) {
        const d = uy - far
        const gully = (fbm(ux / 6 + uy / 9, uy / 12) - 0.5) * 0.6
        p.put(x, y, M.FAR, 1.48 + d * 0.012 + gully * 0.35, clamp(slope * 1.5 + gully, -1, 1))
      }
      if (uy >= mid) {
        const d = uy - mid
        const tex = (noise(ux * 1.1, uy * 1.2) - 0.5) * 0.5
        p.put(x, y, M.MID, 1.04 + clamp(d * 0.025, 0, 0.28) + tex * 0.45, clamp(slope, -1, 1))
      }
    }
  }

  // 2. Authentic Houhai Bay skyline led by Spring Bamboo
  drawHouhaiCluster(p, SHORE)

  // 3. Coastal greenbelt & mangrove canopy along the Talent Park opposite embankment
  for (let ux = 0; ux < 138; ux += 3.0) {
    const h = 2.6 + hash(Math.round(ux * 3), 91) * 3.0
    const r = 1.5 + hash(Math.round(ux * 3), 92) * 1.3
    const cx = Math.round(ux * K)
    const cy = Math.round((SHORE - h * 0.48) * K)
    p.disc(cx, cy, r * K, M.TREE, 0.3 + hash(cx, 5) * 0.22)
  }

  // Waterfront promenade seawall + continuous warm Talent Park shore promenade lamps
  p.urect(0, SHORE - 1.2, 138, 1.2, M.WOOD, 0.62, 0)
  for (let ux = 3; ux < 136; ux += 6.5) {
    p.put(Math.round(ux * K), Math.round((SHORE - 2) * K), M.GLASS, 0.42)
  }

  // 4. Houhai Inner Bay / Shenzhen Bay water surface
  p.fillWater(SHORE)

  return {
    mat: p.mat,
    base: p.base,
    turn: p.turn,
    accent: p.accent,
    accentGlow: p.accentGlow,
    accentSlot: p.accentSlot,
  }
}

function buildBank() {
  const b = createBankPainter()
  b.fillBottom(
    (u) =>
      105.0 -
      smooth(28, -8, u) * 2.1 -
      smooth(118, 148, u) * 1.4 +
      (noise(u / 8, 4) - 0.5) * 0.55,
    3,
  )
  return b.bank
}

/**
 * Authentic Shenzhen Bay Talent Park photographic foreground (Left boardwalk + Right airy palm frame!):
 * - Bottom-left broad angled warm-timber waterfront boardwalk deck (ux = 0..56, uy = 91..108) with
 *   crisp perspective plank seams, minimalist low wood-and-cable corner railing (ux = 0..23),
 *   sculpted coastal boulder clusters, and tall wind-swept green reeds with golden miscanthus plumes
 * - Right side airy tropical coastal palm (slender curved brown trunk hugging the extreme right edge
 *   with 6 feathery, sky-peeking emerald fronds arching gracefully into uy = 50..74) + tidal rocks,
 *   filling the open right bay with rich depth while keeping Spring Bamboo & its reflection 100% clear!
 */
function buildForeground() {
  const f = createForegroundPainter()

  // 1. Natural undulating bay shore edge across the bottom
  f.fillLedge(
    (u) =>
      104.8 -
      smooth(60, -6, u) * 3.4 -
      smooth(104, 144, u) * 3.8 +
      (noise(u / 9, 4) - 0.5) * 0.55,
    FG.STONE,
    0.76,
    0.44,
    2,
  )

  // 2. Broad, perspective-sweeping Talent Park warm-timber boardwalk deck (ux = 0..56, uy = 91.5..108)
  const deckEndX = Math.round(56 * K)
  for (let x = 0; x < deckEndX; x++) {
    const t = x / deckEndX
    const deckTopY = Math.round(lerp(91.8 * K, 105.2 * K, Math.pow(t, 0.9)))
    for (let y = deckTopY; y < SH; y++) {
      const d = y - deckTopY
      const isTrim = d <= 2
      // Perspective-converging timber plank seams & natural wood grain
      const plankRow = d > 2 && y % 4 === 0
      const plankJoint = d > 2 && (x + Math.floor(y / 4) * 19) % 27 === 0
      const grain = (noise(x * 0.3, y * 0.25) - 0.5) * 0.14
      const s = isTrim ? 0.9 - d * 0.08 : plankRow || plankJoint ? 0.3 : 0.68 - d * 0.015 + grain
      f.put(x, y, FG.WOOD, clamp(s, 0.24, 0.95), isTrim ? -0.4 : -0.15)
    }
  }
  // Minimalist Talent Park timber posts & airy dual cable wires on the far-left deck corner (ux = 0..22)
  const railEndX = Math.round(22 * K)
  for (let x = 0; x <= railEndX; x++) {
    const t = x / deckEndX
    const deckY = Math.round(lerp(91.8 * K, 105.2 * K, Math.pow(t, 0.9)))
    const railTop = deckY - Math.round(lerp(13, 9, x / railEndX))
    // Sleek timber handrail + two ultra-thin horizontal cable wires (maximum open air!)
    f.put(x, railTop, FG.WOOD, 0.86, -0.35)
    f.put(x, railTop + 1, FG.WOOD, 0.46, 0.35)
    if (x % 2 === 0) {
      f.put(x, railTop + 5, FG.STONE, 0.72, 0)
      f.put(x, railTop + 9, FG.STONE, 0.65, 0)
    }
  }
  for (const [pxU, w] of [
    [3.0, 4],
    [20.5, 3],
  ]) {
    const px = Math.round(pxU * K)
    const t = px / deckEndX
    const deckY = Math.round(lerp(91.8 * K, 105.2 * K, Math.pow(t, 0.9)))
    const postTop = deckY - Math.round(lerp(13, 9, px / railEndX))
    for (let y = postTop; y <= deckY + 2; y++) {
      for (let dx = 0; dx < w; dx++) {
        f.put(px + dx, y, FG.WOOD, dx < Math.ceil(w * 0.6) ? 0.82 : 0.42, dx < 2 ? -0.5 : 0.5)
      }
    }
  }

  // 3. Sculpted coastal boulders nestled along the boardwalk edge & right shoreline
  const rocks: Array<[number, number, number, number]> = [
    [47.5, 102.8, 5.8, 3.0],
    [55.5, 104.2, 4.8, 2.4],
    [38.5, 100.8, 4.4, 2.4],
    [62.5, 105.4, 3.6, 1.8],
    [116.5, 103.5, 5.4, 2.8],
    [125.5, 101.8, 6.2, 3.2],
    [134.5, 100.5, 5.6, 3.4],
  ]
  for (const [ux, uy, rxU, ryU] of rocks) {
    const cx = Math.round(ux * K)
    const cy = Math.round(uy * K)
    const rx = rxU * K
    const ry = ryU * K
    for (let dy = -Math.ceil(ry); dy <= Math.ceil(ry); dy++) {
      for (let dx = -Math.ceil(rx); dx <= Math.ceil(rx); dx++) {
        const nx = dx / Math.max(1, rx)
        const ny = dy / Math.max(1, ry)
        if (nx * nx + ny * ny <= 1.0 + (noise(cx + dx, cy + dy) - 0.5) * 0.38) {
          const s = 0.7 - ny * 0.26 - nx * 0.18 + (noise(cx + dx * 0.45, cy + dy * 0.45) - 0.5) * 0.14
          f.put(cx + dx, cy + dy, FG.STONE, clamp(s, 0.24, 0.92), nx * 0.7)
        }
      }
    }
  }

  // 4. Tall, wind-swept coastal green reeds & golden miscanthus plumes framing the boardwalk & rocks
  const reeds: Array<[number, number, number, number, boolean]> = [
    // [ux, baseUy, heightU, leanU, hasGoldenPlume]
    [2.0, 93.5, 13.0, 3.5, true],
    [5.5, 94.5, 15.0, 4.5, false],
    [9.2, 95.8, 11.5, 3.0, true],
    [14.0, 97.2, 9.5, 2.6, false],
    [35.0, 100.5, 11.5, 3.4, true],
    [39.0, 101.5, 14.0, 4.2, false],
    [43.2, 102.2, 12.5, 3.8, true],
    [48.0, 103.2, 9.5, 2.8, false],
    [52.5, 104.2, 8.2, 2.4, true],
    [114.0, 103.5, 9.2, -2.5, true],
    [119.5, 102.0, 11.0, -3.2, false],
    [124.0, 101.0, 8.8, -2.2, true],
  ]
  for (const [ux, baseUy, hU, leanU, hasPlume] of reeds) {
    const x0 = ux * K
    const y0 = baseUy * K
    const steps = Math.round(hU * K)
    for (let s = 0; s <= steps; s++) {
      const frac = s / Math.max(1, steps)
      const rx = x0 + leanU * K * frac * frac
      const ry = y0 - s
      const isPlume = hasPlume && frac > 0.76
      f.put(rx, ry, isPlume ? FG.ACCENT : FG.LEAF, isPlume ? 0.88 : 0.44 + frac * 0.38, leanU >= 0 ? -0.35 : 0.35)
      if (isPlume && s % 2 === 0) {
        f.put(rx + (leanU >= 0 ? 1 : -1), ry, FG.ACCENT, 0.72, 0)
      }
    }
  }

  // 5. Crisp, sculptural coastal coconut palm framing the far-right bay edge (ux = 108..138, uy = 50..104)
  // Slightly sturdier ringed trunk & clean cohesive palm fronds (readable both by day AND against night towers!)
  const trunkBaseX = 138.0 * K
  const trunkBaseY = 103.5 * K
  const trunkH = 41 * K
  let crownX = trunkBaseX
  let crownY = trunkBaseY - trunkH
  for (let j = 0; j <= trunkH; j++) {
    const frac = j / trunkH
    const cx = trunkBaseX - Math.pow(frac, 1.35) * 11.0 * K
    const cy = trunkBaseY - j
    const thick = frac < 0.35 ? 5 : frac < 0.78 ? 4 : 3
    const ring = j % 4 === 0 ? -0.14 : 0
    for (let dx = -Math.floor(thick / 2); dx <= Math.floor(thick / 2); dx++) {
      const lit = (dx <= 0 ? 0.78 : 0.42) + ring
      f.put(cx + dx, cy, FG.WOOD, clamp(lit, 0.25, 0.88), dx <= 0 ? -0.55 : 0.55)
    }
    if (j === trunkH) {
      crownX = cx
      crownY = cy
    }
  }

  // 5 bold, clean arched emerald palm fronds (tighter, cohesive silhouettes — never scattered green dots!)
  const fronds: Array<[number, number, number, number]> = [
    [-1.08, -0.2, 21.5, 8.8],
    [-0.92, -0.76, 19.0, 6.8],
    [-0.4, -1.02, 14.5, 5.4],
    [-0.96, 0.28, 16.0, 7.0],
    [0.65, -0.78, 12.5, 4.8],
  ]
  for (const [dx, dy, lenU, droopU] of fronds) {
    const len = lenU * K
    const steps = Math.ceil(len)
    for (let s = 1; s <= steps; s++) {
      const frac = s / steps
      const fx = crownX + dx * len * frac
      const fy = crownY + dy * len * frac + frac * frac * droopU * K
      // Subtle moonlit/sunlit midrib highlight (glow: 0.16 keeps palm gracefully visible at night!)
      f.put(fx, fy, FG.LEAF, clamp(0.88 - frac * 0.14, 0.52, 0.94), -0.45, 0.14)
      f.put(fx, fy + 1, FG.LEAF, clamp(0.68 - frac * 0.14, 0.38, 0.78), -0.3)
      if (s > 3 && s % 2 === 0) {
        const bladeLen = Math.round((1.6 + Math.sin(frac * Math.PI) * 4.2) * K)
        for (let l = 1; l <= bladeLen; l++) {
          const lf = l / Math.max(1, bladeLen)
          const bx = fx + (dx < 0 ? -0.18 : 0.18) * l
          const by = fy + l
          f.put(bx, by, FG.LEAF, lerp(0.76, 0.36, lf), dx < 0 ? -0.3 : 0.3)
        }
      }
    }
  }

  return { mat: f.mat, shade: f.shade, turn: f.turn, glow: f.glow }
}

/** Gentle pulsing warm-gold aviation beacon on Spring Bamboo's apex strictly at dusk/night. */
function drawSkyDynamic(ctx: DynamicDrawContext) {
  const { tone, spot, spotSlot, H, t, night, mist } = ctx
  const glowGate = smooth(0.25, 0.85, Math.max(night, smooth(18.3, 19.3, H))) * (1 - mist * 0.4)
  if (glowGate < 0.08) return

  const pulse = 0.5 + 0.5 * Math.sin(t * 2.6)
  const cx = Math.round(CHUNSUN_U * K)
  const cy = Math.round(13 * K)
  if (pulse > 0.35) {
    const glow = 2.45 + pulse * 0.65
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        if (Math.abs(dx) + Math.abs(dy) <= 1) {
          const i = (cy + dy) * CW + (cx + dx)
          tone[i] = Math.max(tone[i] as number, glow)
          spot[i] = Math.max(spot[i] as number, 1.55 * glowGate)
          spotSlot[i] = 2
        }
      }
    }
  }
}

/**
 * Quiet sailboat / skiff drifting gently on Shenzhen Bay in calm weather, keeping the inner bay serene.
 */
function drawWaterDynamic(ctx: DynamicDrawContext) {
  const { tone, t, night, lamp, rain, wind, sto, waterY } = ctx
  const bx = Math.round(((84 + t * 1.1) % 148 - 10) * K)
  const bob = Math.max(rain, wind) > 0.4 && Math.sin(t * 5.235) > 0 ? 1 : 0
  const by = waterY + 12 * K + bob

  const sailTone = lerp(2.85, 1.35, Math.max(night, sto * 0.55))
  const hullTone = lerp(0.6, 0.25, night)
  const mastLight = lerp(0.9, 3.2, lamp)

  const put = (x: number, y: number, v: number) => {
    if (x >= 0 && x < CW && y >= waterY - 12 && y < SH) tone[y * CW + x] = v
  }

  for (let j = 0; j < 11; j++) {
    put(bx + 7, by - j, hullTone)
    if (j >= 2 && j <= 9) {
      const sw = Math.max(1, Math.round(((10 - j) / 8) * 5))
      for (let dx = 1; dx <= sw; dx++) put(bx + 7 + dx, by - j, sailTone)
      const jib = Math.max(0, Math.round(((9 - j) / 8) * 3))
      for (let dx = 1; dx <= jib; dx++) put(bx + 7 - dx, by - j, sailTone * 0.85)
    }
  }
  if (lamp > 0.4) put(bx + 7, by - 11, mastLight)

  for (let x = 1; x <= 14; x++) put(bx + x, by, sailTone * 0.9)
  for (let x = 2; x <= 13; x++) put(bx + x, by + 1, hullTone)

  for (let j = 0; j < 3; j++) {
    for (let x = 3 + j; x <= 12 - j; x++) {
      const sway = Math.round(Math.sin(t * 5.235 + x * 0.6 + j) * 1.2)
      const rx = bx + x + sway
      const ry = by + 2 + j
      if (rx >= 0 && rx < CW && ry >= waterY && ry < SH) {
        tone[ry * CW + rx] = Math.min(tone[ry * CW + rx] as number, 0.55 + j * 0.25)
      }
    }
  }
}

export const shenzhenScene: ScenePreset = {
  id: "shenzhen",
  nameZh: "深圳",
  nameEn: "Shenzhen",
  taglineZh: "深圳湾人才公园 · 华润春笋 · 后海湾",
  taglineEn: "Talent Park · Spring Bamboo · Houhai Bay",
  // Slot 1: cool silver-white/light-grey diagrid glass by day; Slot 2: authentic warm-gold office & crown glow at night
  spotColors: [
    { hex: "d8e1eb", nightHex: "98acc0", mode: "pigment" },
    { hex: "f0b860", nightHex: "ffc45e", mode: "emissive" },
  ],
  fgColors: {
    stone: "969086",
    leaf: "527b56",
    wood: "9c724c",
    accent: "cbb070",
    accentNight: "7a6845",
    accentEmissive: false,
  },
  shoreY: SHORE,
  hasWater: true,
  buildLand,
  buildBank,
  buildForeground,
  drawSkyDynamic,
  drawWaterDynamic,
}
