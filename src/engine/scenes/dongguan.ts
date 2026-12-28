import { clamp, CW, hash, K, lerp, noise, ridge, SH, smooth, unit } from "../core"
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
 * Dongguan — Real Single Vantage Point (Center Plaza Waterfront looking across Nancheng CBD & Huangqi Peak):
 * - Hero Left Third (ux = 34): Minying International Trade Centre T2 (民盈·国贸中心, 423m, tallest
 *   building in Dongguan) — dramatic sculpted tapering silver-blue glass skyscraper with diagonal
 *   beveled facets (Slot 1 cool silver-blue + Slot 3 warm golden office lights at night!).
 * - Hero Right Hilltop (ux = 96, safely below top-right temp!): Iconic Huangqi Mountain "Red Lantern"
 *   (黄旗山灯笼) perched high atop the lush green mountain peak — Dongguan's beloved city emblem,
 *   vivid crimson by day and glowing warmly crimson-gold reflected in the lake at night (Slot 2)!
 * - Photographic Foreground: Broad Lingnan warm-granite waterside promenade steps + overarching
 *   flame-tree (凤凰木) jade foliage dotted with subtle crimson flame blossoms on the right + palm/reeds left!
 */
const SHORE = 73
const TRADE_U = 34
const LANTERN_U = 96

const HUANGQI_HILL = ridge([
  -10, 66, 28, 65, 58, 62, 78, 56, 96, 51, 114, 56, 134, 62, 150, 65,
])

/** Minying International Trade Centre T2 (民盈·国贸中心, 423m) rising proudly on the left third (ux = 34). */
function drawMinyingTower(p: ReturnType<typeof createPainter>, centerU: number, baseU: number) {
  const cx = Math.round(centerU * K)
  const yBase = Math.round(baseU * K)
  const yTop = Math.round(13.5 * K)
  const totalH = yBase - yTop

  for (let y = yTop; y < yBase; y++) {
    const t = (y - yTop) / totalH
    const halfW = Math.max(2, Math.round(lerp(4.5, 10.5, Math.pow(t, 0.65))))
    // Iconic diagonal chamfered crystal crown cut
    const crownCut = t < 0.1 ? Math.round((1 - t / 0.1) * 6) : 0
    for (let dx = -halfW; dx <= halfW - crownCut; dx++) {
      const x = cx + dx
      const nx = dx / Math.max(1, halfW)
      const isEdge = dx === -halfW || dx === halfW - crownCut
      const spine = Math.round(lerp(-2, 3, t))
      const isSpine = dx === spine
      const isLeft = dx < spine
      if (isEdge || isSpine || Math.abs(dx) % 4 === 0) {
        p.put(x, y, M.METAL, isLeft ? 2.4 : 1.58, nx * 0.85)
        p.tint(x, y, isLeft ? 0.58 : 0.3, t < 0.18 || isEdge ? 0.88 : 0.22, 1)
      } else if (y % 3 === 1 && hash(x * 7 + 17, y * 13) < 0.58) {
        p.put(x, y, M.GLASS, 0.45)
        p.tint(x, y, 0, 0.88, 3) // Warm golden Nancheng CBD office lights at night!
      } else {
        p.put(x, y, isLeft ? M.WALL : M.SIDE, isLeft ? 2.04 : 1.22, isLeft ? -0.55 : 0.62)
        if (isLeft) p.tint(x, y, 0.4, 0, 1)
      }
    }
  }
}

/**
 * Huangqi Mountain Giant Crimson Lantern (黄旗山古亭大红灯笼, ux = 96, uy = 42..55):
 * Grounded on an authentic carved dark-stone mountain pavilion base & tiered stone terrace,
 * with oblate crimson lantern body, golden top cap, golden ribs, and hanging golden tassel!
 * (ZERO "ladybug/tomato perched on a hill" look!)
 */
function drawHuangqiLantern(p: ReturnType<typeof createPainter>, centerU: number, peakU: number) {
  const cx = Math.round(centerU * K)
  const yBase = Math.round(peakU * K)

  // 1. Broad dark-stone mountain terrace & viewing pavilion base grounding the lantern solidly onto Huangqi Peak!
  p.rect(cx - 12, yBase - 4, 25, 8, M.SIDE, 1.05, 0)
  p.rect(cx - 10, yBase - 8, 21, 4, M.WALL, 1.72, -0.2)
  // Flanking dark timber pavilion eaves beneath the giant lantern
  for (let dx = -11; dx <= 11; dx++) {
    p.put(cx + dx, yBase - 9, M.ROOF, Math.abs(dx) > 8 ? 1.85 : 1.15, dx / 11)
  }

  // 2. Authentic oblate-ellipsoid giant Chinese Red Lantern (wider than tall!) with golden ribs (Slot 2 + 3)
  const cy = yBase - 16
  for (let dy = -5; dy <= 5; dy++) {
    for (let dx = -8; dx <= 8; dx++) {
      const d = (dx * dx) / 64 + (dy * dy) / 26
      if (d > 1) continue
      const isGoldRib = Math.abs(dx) === 4 || dx === 0
      const shade = lerp(2.18, 1.18, (dx + 8) / 16)
      p.put(cx + dx, cy + dy, M.WALL, isGoldRib ? shade + 0.15 : shade, dx / 8)
      p.tint(cx + dx, cy + dy, isGoldRib ? 0.65 : 0.96, isGoldRib ? 0.85 : 0.98, isGoldRib ? 3 : 2)
    }
  }
  // Ornate golden top canopy cap, bottom golden collar & hanging central golden tassel!
  p.rect(cx - 6, cy - 7, 13, 2, M.ROOF, 2.38, 0)
  p.rect(cx - 5, cy + 5, 11, 2, M.ROOF, 2.28, 0)
  for (let dx = -6; dx <= 6; dx++) p.tint(cx + dx, cy - 7, 0.88, 0.92, 3)
  for (let dx = -5; dx <= 5; dx++) p.tint(cx + dx, cy + 5, 0.88, 0.88, 3)
  p.line(cx, cy - 10, cx, cy - 7, M.METAL, 2.48, 1, 0)
  p.tint(cx, cy - 9, 0.92, 0.94, 3)
  // Golden tassel hanging gently down onto the pavilion roof
  p.line(cx, cy + 7, cx, cy + 10, M.METAL, 2.32, 1, 0)
  p.tint(cx, cy + 8, 0.85, 0.9, 3)
}

function buildLand() {
  const p = createPainter()

  // 1. Huangqi Mountain lush green ridge rising on the right
  for (let x = 0; x < CW; x++) {
    const hill = HUANGQI_HILL(unit(x)) + (noise(unit(x) / 3.6, 7) - 0.5) * 1.5
    for (let y = 0; y < SHORE * K; y++) {
      if (unit(y) >= hill) p.put(x, y, M.MID, 1.12 + clamp((unit(y) - hill) * 0.02, 0, 0.28), 0)
    }
  }
  for (let ux = 62; ux < 136; ux += 3.2) {
    p.disc(Math.round(ux * K), Math.round((HUANGQI_HILL(ux) + 1.5) * K), 1.9 * K, M.TREE, 0.3 + hash(ux, 5) * 0.2)
  }

  // 2. Dongguan Nancheng CBD skyline flanking Minying Trade Centre
  for (const [ux, uw, topY, seed] of [
    [1, 6.5, 48, 1601],
    [9, 7, 43, 1602],
    [18, 7, 37, 1603],
    [45, 7, 39, 1604],
    [54, 6.5, 45, 1605],
    [63, 6.5, 51, 1606],
    [118, 6.5, 55, 1607],
    [127, 6.5, 58, 1608],
  ]) {
    p.tower({ ux, uw, topY, baseY: SHORE, seed, toneFront: 1.74, toneSide: 1.1, winDensity: 0.58 })
  }

  // 3. Hero Left: Minying Trade Centre T2 (423m) & Hero Right: Huangqi Peak Giant Red Lantern
  drawMinyingTower(p, TRADE_U, SHORE)
  drawHuangqiLantern(p, LANTERN_U, 52.0)

  // Subtropical waterfront greenery & warm plaza shore lights
  for (let ux = 1; ux < 137; ux += 3.5) {
    p.disc(Math.round(ux * K), Math.round((SHORE - 1.8) * K), 1.5 * K, M.TREE, 0.3 + hash(ux, 3) * 0.2)
  }
  p.urect(0, SHORE - 1.2, 138, 1.2, M.WOOD, 0.65, 0)
  for (let ux = 4; ux < 135; ux += 6.5) {
    const x = Math.round(ux * K)
    const y = Math.round((SHORE - 1.8) * K)
    p.put(x, y, M.GLASS, 0.5)
    p.tint(x, y, 0, 0.86, 3)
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
  b.fillBottom((u) => 104.8 - smooth(28, -6, u) * 3.4 - smooth(86, 142, u) * 5.6, 2)
  return b.bank
}

/**
 * Authentic Dongguan Lingnan Waterfront Park photographic foreground:
 * - Right hero framing (ux = 86..138): 3 broad warm-grey Lingnan granite waterside steps + overarching
 *   subtropical Royal Poinciana / Flame Tree (凤凰木) boughs with lacy emerald foliage and subtle
 *   crimson flame blossoms framing the right margin (clear of Huangqi Lantern at ux=96!)
 * - Left balancing framing (ux = 0..24): low granite shore corner + delicate arching palm blades & reeds!
 */
function buildForeground() {
  const f = createForegroundPainter()

  f.fillLedge(
    (u) =>
      104.8 -
      smooth(28, -6, u) * 3.4 -
      smooth(84, 142, u) * 5.8 +
      (noise(u / 11, 25) - 0.5) * 0.3,
    FG.STONE,
    0.86,
    0.48,
    2,
  )

  // Right 3-tier Lingnan granite steps (ux = 88..138)
  for (const [startU, y0U, y1U] of [
    [88, 103.6, 99.0],
    [102, 100.6, 95.2],
    [116, 97.6, 91.5],
  ]) {
    const x0 = Math.round(startU * K)
    for (let x = x0; x < CW; x++) {
      const yt = Math.round(lerp(y0U * K, y1U * K, (x - x0) / Math.max(1, CW - x0)))
      for (let y = yt; y < SH; y++) {
        const d = y - yt
        f.put(x, y, FG.STONE, d < 2 ? 0.9 : d === 2 ? 0.34 : 0.54, d < 2 ? -0.3 : 0.4)
      }
    }
  }

  // Right carved Lingnan granite waterfront balustrade & modern Dongguan park bollard (ZERO lollipop tree!)
  const rRail = Math.round(96 * K)
  for (let x = rRail; x < CW; x++) {
    const t = (x - rRail) / (CW - rRail)
    const yt = Math.round(lerp(101.5 * K, 91.5 * K, t))
    const ry = yt - Math.round(lerp(6, 12, t))
    f.put(x, ry, FG.STONE, 0.94, 0.3)
    f.put(x, ry + 1, FG.STONE, 0.56, -0.2)
    if ((x - rRail) % 9 === 4) f.rect(x, ry + 2, 2, Math.max(2, yt - ry - 2), FG.STONE, 0.62, 0.3)
  }
  // Lingnan carved stone garden lantern pillar at ux = 126 (clean architectural framing!)
  const plx = Math.round(126 * K)
  const ply = Math.round(92 * K)
  f.rect(plx - 5, ply - 2, 11, 20, FG.STONE, 0.76, -0.35)
  f.rect(plx - 6, ply - 4, 13, 2, FG.STONE, 0.94, -0.3)
  f.rect(plx - 3, ply - 14, 7, 10, FG.WOOD, 0.58, -0.2)
  f.rect(plx - 2, ply - 12, 5, 6, FG.ACCENT, 0.92, 0, 1.0)
  f.rect(plx - 5, ply - 16, 11, 2, FG.STONE, 0.9, 0)

  // Left balancing low shore rocks & swaying tropical reeds/palm blades (ux = 0..22)
  for (const [ux, baseUy, hU, lean] of [
    [2.5, 100.5, 12, 3.0],
    [6.2, 101.5, 14, 3.6],
    [10.5, 102.5, 10, 2.6],
    [15.2, 103.5, 8.5, 2.2],
  ]) {
    const x0 = ux * K
    const y0 = baseUy * K
    const steps = Math.round(hU * K)
    for (let s = 0; s <= steps; s++) {
      const frac = s / Math.max(1, steps)
      f.put(x0 + lean * K * frac * frac, y0 - s, FG.LEAF, 0.46 + frac * 0.36, -0.35)
    }
  }

  return { mat: f.mat, shade: f.shade, turn: f.turn, glow: f.glow }
}

/** Pulsing beacon on Minying Trade Centre + warm crimson shimmer on Huangqi Mountain Lantern at night. */
function drawSkyDynamic(ctx: DynamicDrawContext) {
  const { tone, spot, spotSlot, H, t, night, mist } = ctx
  const glowGate = smooth(0.25, 0.85, Math.max(night, smooth(18.3, 19.3, H))) * (1 - mist * 0.4)
  if (glowGate < 0.08) return
  const pulse = 0.5 + 0.5 * Math.sin(t * 2.6)
  const iLantern = Math.round(47 * K) * CW + Math.round(LANTERN_U * K)
  tone[iLantern] = Math.max(tone[iLantern] as number, 2.6 + pulse * 0.4)
  spot[iLantern] = Math.max(spot[iLantern] as number, 1.65 * glowGate)
  spotSlot[iLantern] = 2
}

export const dongguanScene: ScenePreset = {
  id: "dongguan",
  nameZh: "东莞",
  nameEn: "Dongguan",
  taglineZh: "民盈国贸中心 · 黄旗山灯笼 · 岭南水韵",
  taglineEn: "Minying Trade Centre · Huangqi Lantern",
  // Slot 1: Minying cool silver-blue glass; Slot 2: Huangqi Mountain iconic crimson lantern; Slot 3: Warm gold night lights
  spotColors: [
    { hex: "9ec6e2", nightHex: "78dcff", mode: "both" },
    { hex: "cc342c", nightHex: "ff4438", mode: "both" },
    { hex: "eeb95c", nightHex: "ffcf68", mode: "emissive" },
  ],
  fgColors: {
    stone: "a6a298",
    leaf: "4c7954",
    wood: "6b5544",
    accent: "dfa454",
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
