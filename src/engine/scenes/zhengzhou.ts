import { CW, hash, K, lerp, noise, SH, smooth } from "../core"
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
 * Zhengzhou — Real Single Vantage Point (Ruyi Lake looking across Zhengdong New District CBD):
 * - Hero Center-Left (ux = 48): Greenland Plaza / Millennium Royal Plaza ("Big Corn" / 大玉米, 280m)
 *   — unmistakable cylindrical tapered octagonal skyscraper inspired by Songyue Pagoda! Warm metallic
 *   champagne-gold diagrid facade by day, glowing completely golden-amber across Ruyi Lake at night (Slot 1)!
 * - Hero Right Waterfront (ux = 74..134, safely below top-right temp!): Zhengzhou International
 *   Convention & Exhibition Centre (郑州国际会展中心) — sweeping white cable-stayed sail canopies (Slot 3)!
 * - Photographic Foreground: Ruyi Lake warm-timber diagonal waterfront boardwalk deck + lakeside
 *   emerald reeds & weeping willow on the left + carved granite steps & warm bollard lamp on the right!
 */
const SHORE = 73
const CORN_U = 48

/**
 * Millennium Royal Plaza ("Big Corn" / 千玺广场大玉米, 280m) — Iconic cylindrical tapering golden tower
 * with characteristic horizontal recessed ring bands & fine vertical metallic ribs!
 */
function drawBigCornTower(p: ReturnType<typeof createPainter>, centerU: number, baseU: number) {
  const cx = Math.round(centerU * K)
  const yBase = Math.round(baseU * K)
  const yTop = Math.round(16 * K)
  const ySpire = Math.round(12 * K)
  const totalH = yBase - yTop

  // Slender golden crown pinnacle
  p.line(cx, ySpire, cx, yTop, M.METAL, 2.48, 2, 0)
  for (let y = ySpire; y <= yTop; y++) p.tint(cx, y, 0.82, 0.96, 1)

  for (let y = yTop; y < yBase; y++) {
    const t = (y - yTop) / totalH // 0 at crown .. 1 at Ruyi Lake base
    // Authentic Songyue-Pagoda inspired parabolic-cylindrical "corn" taper: rounded dome crown -> gently swelling body
    const profile = t < 0.12 ? Math.pow(t / 0.12, 0.55) * 0.72 : lerp(0.72, 1.0, Math.pow((t - 0.12) / 0.88, 0.65))
    const halfW = Math.max(2, Math.round(11.2 * profile))
    const isCornBand = (y - yTop) % 6 === 0 // Iconic horizontal "corn-kernel" stepped facade bands!
    const isDarkGroove = (y - yTop) % 6 === 1 // Crisp dark recessed architectural shadow separating tiers at night!

    for (let dx = -halfW; dx <= halfW; dx++) {
      const x = cx + dx
      const nx = dx / Math.max(1, halfW)
      const isEdge = Math.abs(dx) === halfW
      const isVertRib = Math.abs(dx) % 3 === 0

      if (isDarkGroove && !isEdge) {
        // Dark horizontal shadow band gives dramatic Songyue-Pagoda layered night rhythm (NO solid yellow bar!)
        p.put(x, y, M.SIDE, 0.68, nx * 0.5)
      } else if (isCornBand || isEdge) {
        const shade = lerp(2.38, 1.25, (nx + 1) * 0.5)
        p.put(x, y, M.METAL, shade, nx * 0.85)
        p.tint(x, y, nx < 0.25 ? 0.78 : 0.48, isCornBand ? 0.96 : 0.78, 1)
      } else if (!isVertRib && y % 2 === 1 && hash(x * 7 + 11, y * 13) < 0.54) {
        p.put(x, y, M.GLASS, 0.48)
        p.tint(x, y, 0.28, 0.82, 1)
      } else {
        const shade = lerp(2.22, 1.08, (nx + 1) * 0.5) + (isVertRib ? 0.14 : 0)
        p.put(x, y, nx < 0.2 ? M.WALL : M.SIDE, shade, nx * 0.85)
        p.tint(x, y, nx < 0.2 ? 0.62 : 0.36, 0.28, 1)
      }
    }
  }
}

/** Zhengzhou International Convention & Exhibition Centre sweeping white tensioned sails (ux = 74..132). */
function drawConventionSails(p: ReturnType<typeof createPainter>, shoreU: number) {
  const x0 = Math.round(74 * K)
  const x1 = Math.round(132 * K)
  const yBase = Math.round(shoreU * K)
  const yWallTop = Math.round((shoreU - 7.5) * K)

  // Low glass exhibition concourse
  for (let x = x0; x <= x1; x++) {
    for (let y = yWallTop; y < yBase; y++) {
      const isWin = y > yWallTop + 1 && x % 3 !== 0
      p.put(x, y, isWin ? M.GLASS : M.WALL, isWin ? 0.46 : 1.8, 0)
      if (isWin) p.tint(x, y, 0, 0.78, 2)
    }
  }

  // 4 billowing white tensile sail canopies supported by slender inclined masts (Slot 3)
  const masts = [Math.round(84 * K), Math.round(98 * K), Math.round(112 * K), Math.round(124 * K)]
  for (let m = 0; m < masts.length; m++) {
    const mx = masts[m]!
    const mastTop = yWallTop - 16
    p.line(mx, mastTop, mx - 2, yWallTop, M.SIDE, 0.92, 1, 0)
    p.line(mx + 1, mastTop, mx - 1, yWallTop, M.METAL, 2.38, 1, 0)
    p.line(mx, mastTop + 2, mx - 11, yWallTop - 2, M.SIDE, 0.95, 1, 0)
    p.line(mx, mastTop + 2, mx + 11, yWallTop - 2, M.SIDE, 0.95, 1, 0)
    for (let dx = -12; dx <= 12; dx++) {
      const f = Math.abs(dx) / 12
      const roofY = Math.round(lerp(yWallTop - 9, yWallTop - 1, Math.pow(f, 0.75)))
      for (let y = roofY; y <= yWallTop; y++) {
        const isEdge = y === roofY
        const shade = isEdge ? 1.15 : dx < 0 ? lerp(2.42, 1.9, f) : lerp(1.75, 1.32, f)
        p.put(mx + dx, y, isEdge ? M.SIDE : M.ROOF, shade, dx / 12)
        p.tint(mx + dx, y, isEdge ? 0.35 : 0.72, 0.38, 3)
      }
    }
  }
}

function buildLand() {
  const p = createPainter()

  // 1. Zhengdong CBD ring skyline encircling Ruyi Lake (symmetrical ring-city rhythm!)
  for (const [ux, uw, topY, seed] of [
    [2, 7, 50, 1201],
    [11, 7.5, 46, 1202],
    [20.5, 7, 45, 1203],
    [29.5, 6.5, 49, 1204],
    [60, 6.5, 48, 1205],
    [68, 6.5, 51, 1206],
    [126, 7, 55, 1207],
  ]) {
    p.tower({ ux, uw, topY, baseY: SHORE, seed, toneFront: 1.72, toneSide: 1.1, winDensity: 0.56 })
  }

  // 2. Hero Center-Left: "Big Corn" Millennium Royal Plaza (千玺广场大玉米)
  drawBigCornTower(p, CORN_U, SHORE)

  // 3. Hero Right: Convention Centre White Sails
  drawConventionSails(p, SHORE)

  // Lakeside greenbelt & warm Ruyi Lake ring promenade lamps
  for (let ux = 1; ux < 74; ux += 3.5) {
    p.disc(Math.round(ux * K), Math.round((SHORE - 1.8) * K), 1.4 * K, M.TREE, 0.3 + hash(ux, 3) * 0.2)
  }
  p.urect(0, SHORE - 1.2, 138, 1.2, M.WOOD, 0.65, 0)
  for (let ux = 3; ux < 135; ux += 6.5) {
    const x = Math.round(ux * K)
    const y = Math.round((SHORE - 1.8) * K)
    p.put(x, y, M.GLASS, 0.5)
    p.tint(x, y, 0, 0.88, 1)
  }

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
  b.fillBottom((u) => 104.8 - smooth(48, -6, u) * 5.6 - smooth(104, 144, u) * 4.4, 2)
  return b.bank
}

/**
 * Authentic Ruyi Lake Promenade photographic foreground:
 * - Left hero framing (ux = 0..52): angled warm-timber lakeside boardwalk deck + overarching weeping
 *   willow strands & swaying golden-tipped lakeside reeds framing the left shore
 * - Right balancing framing (ux = 100..138): warm-grey granite waterside steps + sleek modern CBD
 *   lakeside bollard lantern (glowing softly warm amber at night!).
 */
function buildForeground() {
  const f = createForegroundPainter()

  f.fillLedge(
    (u) =>
      104.8 -
      smooth(52, -6, u) * 3.8 -
      smooth(98, 142, u) * 5.6 +
      (noise(u / 11, 13) - 0.5) * 0.3,
    FG.STONE,
    0.84,
    0.46,
    2,
  )

  // Left angled warm-timber Ruyi Lake boardwalk + modern wooden handrail & posts (stronger framing presence!)
  const deckEnd = Math.round(48 * K)
  for (let x = 0; x < deckEnd; x++) {
    const t = x / deckEnd
    const yt = Math.round(lerp(94.2 * K, 105.0 * K, Math.pow(t, 0.92)))
    for (let y = yt; y < SH; y++) {
      const d = y - yt
      const seam = d > 2 && (y % 4 === 0 || (x + y * 2) % 23 === 0)
      f.put(x, y, FG.WOOD, d <= 1 ? 0.9 : seam ? 0.32 : 0.66 - d * 0.015, d <= 1 ? -0.35 : -0.15)
    }
  }
  const bRailEnd = Math.round(32 * K)
  for (let x = 0; x <= bRailEnd; x++) {
    const t = x / bRailEnd
    const yt = Math.round(lerp(94.2 * K, 101.6 * K, t))
    const ry = yt - Math.round(lerp(12, 6, t))
    f.put(x, ry, FG.WOOD, 0.9, -0.35)
    f.put(x, ry + 1, FG.WOOD, 0.5, 0.3)
    if (x % 15 === 6) f.rect(x, ry + 2, 3, Math.max(2, yt - ry - 2), FG.WOOD, 0.62, -0.3)
  }

  // Swaying lakeside reeds & golden plume grass framing the left Ruyi Lake boardwalk (clean open sky!)
  for (const [ux, baseUy, hU, lean, plume] of [
    [2.5, 95.0, 15, 3.4, true],
    [6.5, 96.2, 13, 3.0, true],
    [11.5, 97.4, 11, 2.5, false],
    [27.0, 100.5, 11, 3.0, true],
    [32.5, 101.8, 13, 3.5, true],
    [38.0, 103.0, 9.5, 2.4, false],
  ] as Array<[number, number, number, number, boolean]>) {
    const x0 = ux * K
    const y0 = baseUy * K
    const steps = Math.round(hU * K)
    for (let s = 0; s <= steps; s++) {
      const frac = s / Math.max(1, steps)
      const isTip = plume && frac > 0.8
      f.put(x0 + lean * K * frac * frac, y0 - s, isTip ? FG.STONE : FG.LEAF, isTip ? 0.9 : 0.46 + frac * 0.36, -0.35)
    }
  }

  // Right granite waterfront terrace steps & sleek CBD bollard light (ux = 100..138)
  for (const [startU, y0U, y1U] of [
    [100, 103.2, 98.4],
    [114, 99.6, 94.8],
  ]) {
    const x0 = Math.round(startU * K)
    for (let x = x0; x < CW; x++) {
      const yt = Math.round(lerp(y0U * K, y1U * K, (x - x0) / Math.max(1, CW - x0)))
      for (let y = yt; y < SH; y++) {
        const d = y - yt
        f.put(x, y, FG.STONE, d < 2 ? 0.9 : d === 2 ? 0.34 : 0.56, d < 2 ? -0.3 : 0.4)
      }
    }
  }
  // Modern granite & warm-glow bollard lamp post at ux = 124
  const lx = Math.round(124 * K)
  const ly = Math.round(96.5 * K)
  f.rect(lx - 3, ly - 16, 7, 22, FG.STONE, 0.7, -0.3)
  f.rect(lx - 2, ly - 14, 5, 5, FG.ACCENT, 0.88, 0, 1.0) // Glowing warm bollard lamp lens!
  f.rect(lx - 4, ly - 17, 9, 2, FG.STONE, 0.92, -0.25)

  return { mat: f.mat, shade: f.shade, turn: f.turn, glow: f.glow }
}

/** Gentle pulsing warm golden beacon atop Big Corn Tower at night. */
function drawSkyDynamic(ctx: DynamicDrawContext) {
  const { tone, spot, spotSlot, H, t, night, mist } = ctx
  const glowGate = smooth(0.25, 0.85, Math.max(night, smooth(18.3, 19.3, H))) * (1 - mist * 0.4)
  if (glowGate < 0.08) return
  const pulse = 0.5 + 0.5 * Math.sin(t * 2.5)
  if (pulse > 0.35) {
    const i = Math.round(12 * K) * CW + Math.round(CORN_U * K)
    tone[i] = Math.max(tone[i] as number, 2.75 + pulse * 0.5)
    spot[i] = Math.max(spot[i] as number, 1.6 * glowGate)
    spotSlot[i] = 1
  }
}

export const zhengzhouScene: ScenePreset = {
  id: "zhengzhou",
  nameZh: "郑州",
  nameEn: "Zhengzhou",
  taglineZh: "郑东如意湖 · 千玺广场大玉米 · 会展中心",
  taglineEn: "Ruyi Lake · Millennium Plaza · Convention Centre",
  // Slot 1: Big Corn champagne-gold facade & golden night brilliance; Slot 2: Warm interior lights; Slot 3: White convention sails
  spotColors: [
    { hex: "dbb058", nightHex: "ffca48", mode: "both" },
    { hex: "e8b862", nightHex: "ffd274", mode: "emissive" },
    { hex: "e6eef4", nightHex: "f2f8ff", mode: "both" },
  ],
  fgColors: {
    stone: "a6a298",
    leaf: "4d7a54",
    wood: "98704a",
    accent: "dca854",
    accentNight: "ffd272",
    accentEmissive: true,
  },
  shoreY: SHORE,
  hasWater: true,
  buildLand,
  buildBank,
  buildForeground,
  drawSkyDynamic,
}
