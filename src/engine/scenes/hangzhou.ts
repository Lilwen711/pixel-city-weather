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
 * Hangzhou — Real Single Vantage Point (Upgraded to 3-slot real architectural colors + Su Causeway
 * lush willow & West Lake lotus photographic foreground!):
 * Su Causeway looking south-southwest across West Lake: Leifeng Pagoda crowns Sunset Hill on the
 * right third (ux = 98, finial cleanly below top-right temperature numeral), while Three Pools
 * Mirroring the Moon and a quiet canopy boat float across the expansive open lake on the left.
 */
const SHORE = 72
const PAGODA_U = 85

const FAR_HILLS = ridge([
  -10, 56, 14, 52, 34, 49, 56, 53, 78, 52, 98, 51, 124, 53, 150, 56,
])

const SUNSET_HILL = ridge([
  -10, 69, 22, 68, 52, 67, 68, 66.5, 78, 65.8, 85, 65.4, 96, 66.2, 120, 67.5, 150, 68,
])

/**
 * Leifeng Pagoda (雷峰塔) — Authentic Song-style octagonal bronze-tiled pagoda:
 * Slot 1: weathered bronze-gold upturned eaves (glowing warm golden at night!)
 * Slot 2: warm ochre-vermilion timber gallery walls
 * Slot 3: pale grey-white carved stone pedestal & Su Causeway stone bridge.
 */
function drawLeifengPagoda(p: ReturnType<typeof createPainter>, centerU: number, hillY: number) {
  const cx = Math.round(centerU * K)
  let curY = Math.round(hillY * K)

  // Pale carved stone terrace podium (Slot 3)
  p.rect(cx - 13, curY - 4, 27, 6, M.WALL, 1.9, -0.2)
  for (let dx = -13; dx <= 13; dx++) {
    p.tint(cx + dx, curY - 4, 0.72, 0.2, 3)
    p.tint(cx + dx, curY - 3, 0.58, 0.15, 3)
  }
  curY -= 4

  // 5 graceful stories rising cleanly to uy ≈ 41.5 (safe air gap below temperature numeral!)
  const tiers = 5
  for (let t = 0; t < tiers; t++) {
    const f = t / (tiers - 1)
    const wallW = Math.round(lerp(9, 5, f))
    const eaveW = wallW + Math.round(lerp(6, 3, f))
    const wallH = t === 0 ? 5 : 4
    const roofH = 3

    for (let y = curY - wallH; y < curY; y++) {
      for (let dx = -wallW; dx <= wallW; dx++) {
        const isWin = y >= curY - wallH + 1 && y <= curY - 2 && Math.abs(dx) % 3 !== 0 && Math.abs(dx) < wallW - 1
        if (isWin) {
          p.put(cx + dx, y, M.GLASS, 0.48)
          p.tint(cx + dx, y, 0.25, 0.96, 1) // Warm illuminated pagoda lantern windows at night
        } else {
          p.put(cx + dx, y, dx < 0 ? M.WALL : M.SIDE, dx < 0 ? 1.65 : 1.05, dx < 0 ? -0.45 : 0.5)
          p.tint(cx + dx, y, 0.78, 0.18, 2) // Ochre-vermilion timber facade (Slot 2)
        }
      }
    }

    const rTop = curY - wallH - roofH
    for (let j = 0; j < roofH; j++) {
      const rf = j / Math.max(1, roofH - 1)
      const hw = Math.round(lerp(wallW - 1, eaveW, rf))
      for (let dx = -hw; dx <= hw; dx++) {
        const nx = dx / Math.max(1, hw)
        const lift = rf > 0.6 && Math.abs(nx) > 0.72 ? 1 : 0
        p.put(cx + dx, rTop + j - lift, M.ROOF, lerp(1.9, 0.95, (nx + 1) * 0.5), nx * 0.75)
        p.tint(cx + dx, rTop + j - lift, 0.84, 0.78, 1) // Warm bronze-gold eaves (Slot 1)
      }
    }
    curY = rTop
  }

  // Pagoda bronze crown & slender gilt spire
  for (let j = 0; j < 5; j++) {
    const hw = Math.round(lerp(1, 6, j / 4))
    for (let dx = -hw; dx <= hw; dx++) {
      p.put(cx + dx, curY - 5 + j, M.ROOF, dx < 0 ? 1.9 : 1.05, dx < 0 ? -0.5 : 0.5)
      p.tint(cx + dx, curY - 5 + j, 0.88, 0.82, 1)
    }
  }
  p.line(cx, curY - 8, cx, curY - 5, M.METAL, 2.4, 1, 0)
  for (let y = curY - 8; y <= curY - 5; y++) p.tint(cx, y, 0.9, 0.9, 1)
}

function buildLand() {
  const p = createPainter()

  // 1. Soft misty West Lake hills (Nanping & Yuhuang)
  for (let x = 0; x < CW; x++) {
    const ux = unit(x)
    const far = FAR_HILLS(ux) + (noise(ux / 4, 5) - 0.5) * 1.8
    const mid = SUNSET_HILL(ux) + (noise(ux / 3, 17) - 0.5) * 1.2
    const slopeFar = (FAR_HILLS(ux + 3) - FAR_HILLS(ux - 3)) / 6
    const slopeMid = (SUNSET_HILL(ux + 3) - SUNSET_HILL(ux - 3)) / 6
    for (let y = 0; y < SHORE * K; y++) {
      const uy = unit(y)
      if (uy >= far) {
        const d = uy - far
        const g = (fbm(ux / 7, uy / 9) - 0.5) * 0.45
        p.put(x, y, M.FAR, 1.52 + d * 0.01 + g * 0.3, clamp(slopeFar * 1.5 + g, -1, 1))
      }
      if (uy >= mid) {
        const d = uy - mid
        const tex = (noise(ux * 1.2, uy * 1.2) - 0.5) * 0.5
        p.put(x, y, M.MID, 1.05 + clamp(d * 0.02, 0, 0.25) + tex * 0.45, clamp(slopeMid * 1.6, -1, 1))
      }
    }
  }

  // 2. Lush trees along Sunset Hill & distant Su Causeway islets
  for (let ux = 2; ux < 136; ux += 3.2) {
    const hillH = SUNSET_HILL(ux)
    const r = 1.5 + hash(Math.round(ux * 3), 21) * 1.3
    p.disc(Math.round(ux * K), Math.round((hillH + 0.8) * K), r * K, M.TREE, 0.32 + hash(ux, 9) * 0.25)
  }

  // 3. Delicate pale-stone Su Causeway arched bridge on the far left shoreline (Slot 3)
  const brX0 = Math.round(12 * K)
  const brX1 = Math.round(44 * K)
  for (let x = brX0; x <= brX1; x++) {
    const f = (x - brX0) / (brX1 - brX0)
    const archTop = Math.round((SHORE - 2.3 - Math.sin(f * Math.PI) * 3.8) * K)
    const archUnder = Math.round((SHORE - Math.sin(f * Math.PI) * 3.5) * K)
    for (let y = archTop; y < SHORE * K; y++) {
      if (f > 0.28 && f < 0.72 && y > archUnder) continue
      p.put(x, y, M.WALL, y === archTop ? 2.2 : 1.6, 0)
      if (y <= archTop + 2) p.tint(x, y, 0.65, 0.15, 3)
    }
  }

  drawLeifengPagoda(p, PAGODA_U, 66.2)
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
  b.fillBottom((u) => 105.5 - smooth(36, -8, u) * 5.4 - smooth(116, 146, u) * 3.6, 2)
  return b.bank
}

/**
 * Authentic West Lake Su Causeway photographic foreground (Dual-side Jiangnan framing!):
 * - Left hero framing (ux = 0..46): mossy bluestone embankment + graceful gnarled weeping willow
 *   trunk curving gracefully along the far-left frame with airy deep-jade drooping willow curtains
 *   framing the lake (sky & Three Pools peek cleanly through the hanging tendrils!)
 * - Right balancing framing (ux = 104..138): low lakeside Taihu garden stones, a classic Jiangnan
 *   carved stone garden lantern (glowing softly warm amber at night!), and floating emerald lotus
 *   pads with 2–3 restrained pale-pink lotus buds along the right shore!
 */
function buildForeground() {
  const f = createForegroundPainter()

  // 1. Undulating Su Causeway bluestone shore ledge across bottom
  const shoreU = (u: number) =>
    105.0 -
    smooth(46, -6, u) * 6.4 -
    smooth(104, 142, u) * 5.0 +
    (noise(u / 8, 13) - 0.5) * 0.6
  f.fillLedge(shoreU, FG.STONE, 0.84, 0.46, 2)

  // 2. Sculpted Jiangnan Taihu lakeside rocks on left & right banks
  for (const [ux, uy, rxU, ryU] of [
    [18, 100.5, 5.2, 2.8],
    [27, 102.5, 4.4, 2.2],
    [114, 103.0, 5.0, 2.4],
    [125, 100.8, 6.0, 3.0],
  ]) {
    const cx = Math.round(ux * K)
    const cy = Math.round(uy * K)
    const rx = rxU * K
    const ry = ryU * K
    for (let dy = -Math.ceil(ry); dy <= Math.ceil(ry); dy++) {
      for (let dx = -Math.ceil(rx); dx <= Math.ceil(rx); dx++) {
        const nx = dx / Math.max(1, rx)
        const ny = dy / Math.max(1, ry)
        if (nx * nx + ny * ny <= 1.0 + (noise(cx + dx, cy + dy) - 0.5) * 0.42) {
          f.put(cx + dx, cy + dy, FG.STONE, clamp(0.68 - ny * 0.25 - nx * 0.16, 0.24, 0.9), nx * 0.65)
        }
      }
    }
  }

  // 3. Graceful gnarled Jiangnan weeping willow framing the left margin (ux = 0..42, uy = 46..98)
  const wx = 3.5 * K
  const wy = 100 * K
  for (let j = 0; j < 46 * K; j++) {
    const frac = j / (46 * K)
    const cx = wx + Math.pow(frac, 1.35) * 15 * K
    const cy = wy - j
    const thick = frac < 0.3 ? 5 : frac < 0.7 ? 4 : 2
    for (let dx = -Math.floor(thick / 2); dx <= Math.floor(thick / 2); dx++) {
      f.put(cx + dx, cy, FG.WOOD, dx <= 0 ? 0.68 : 0.36, dx <= 0 ? -0.55 : 0.55)
    }
  }
  f.line(wx + 12 * K, wy - 36 * K, wx + 32 * K, wy - 44 * K, FG.WOOD, 0.48, 2, -0.2)
  f.line(wx + 8 * K, wy - 40 * K, wx + 22 * K, wy - 50 * K, FG.WOOD, 0.46, 2, -0.2)

  // Dappled airy willow crown puffs (with sky holes) + long hanging willow curtains
  for (const [ux, uy, rxU, ryU] of [
    [6, 51, 9, 4.5],
    [16, 48, 10, 4.8],
    [26, 52, 9, 4.2],
    [35, 56, 7.5, 3.6],
  ]) {
    const cx = Math.round(ux * K)
    const cy = Math.round(uy * K)
    const rx = rxU * K
    const ry = ryU * K
    for (let dy = -Math.ceil(ry); dy <= Math.ceil(ry); dy++) {
      for (let dx = -Math.ceil(rx); dx <= Math.ceil(rx); dx++) {
        const nx = dx / Math.max(1, rx)
        const ny = dy / Math.max(1, ry)
        if (nx * nx + ny * ny <= 1 + (noise(cx + dx, cy + dy) - 0.5) * 0.4 && hash(cx + dx * 3, cy + dy * 5) < 0.76) {
          f.put(cx + dx, cy + dy, FG.LEAF, clamp(0.62 - ny * 0.25 - nx * 0.14, 0.24, 0.9), nx * 0.5)
        }
      }
    }
  }
  for (let ux = 3; ux <= 40; ux += 3.2) {
    const x0 = Math.round(ux * K)
    const startY = Math.round((54 + Math.abs(ux - 16) * 0.28) * K)
    const len = Math.round((16 + hash(x0, 7) * 20 - ux * 0.22) * K)
    for (let s = 0; s < len; s++) {
      if (s % 3 === 2) continue
      const sway = Math.round(Math.sin(s * 0.14 + ux) * 1.6)
      f.put(x0 + sway, startY + s, FG.LEAF, 0.46 + (s % 4 === 0 ? 0.3 : 0.06), -0.35)
    }
  }

  // 4. Right classic West Lake carved stone lantern (西湖古石灯, ux = 128, uy = 82..100 — glows warmly at night!)
  const slx = Math.round(128 * K)
  const sly = Math.round(99 * K)
  f.rect(slx - 4, sly - 3, 9, 4, FG.STONE, 0.72, -0.25)
  f.rect(slx - 2, sly - 13, 5, 10, FG.STONE, 0.64, -0.3)
  f.rect(slx - 5, sly - 15, 11, 2, FG.STONE, 0.86, -0.3)
  // Glowing lantern chamber
  f.rect(slx - 3, sly - 21, 7, 6, FG.STONE, 0.45, 0)
  f.rect(slx - 2, sly - 20, 5, 4, FG.ACCENT, 0.82, 0, 1.0)
  // Upturned hexagonal stone cap
  for (let j = 0; j < 5; j++) {
    const hw = Math.round(lerp(1, 7, j / 4))
    for (let dx = -hw; dx <= hw; dx++) {
      f.put(slx + dx, sly - 26 + j, FG.STONE, dx < 0 ? 0.88 : 0.56, dx < 0 ? -0.45 : 0.45)
    }
  }
  f.put(slx, sly - 27, FG.STONE, 0.94, 0)

  // 5. Floating emerald West Lake lotus leaves & reeds along the right shore (ux = 100..136)
  for (const [ux, uy, rxU] of [
    [104, 104.2, 4.5],
    [111, 103.4, 5.2],
    [119, 104.0, 4.2],
    [98, 105.0, 3.6],
  ]) {
    const cx = Math.round(ux * K)
    const cy = Math.round(uy * K)
    const rx = rxU * K
    for (let dy = -2; dy <= 2; dy++) {
      for (let dx = -Math.ceil(rx); dx <= Math.ceil(rx); dx++) {
        if ((dx * dx) / (rx * rx) + (dy * dy) / 4.5 <= 1) {
          f.put(cx + dx, cy + dy, FG.LEAF, dy < 0 ? 0.78 : 0.46, dx / rx)
        }
      }
    }
  }
  // Slender green lakeside reeds on far right
  for (const [ux, hU, lean] of [
    [118, 9, -2.5],
    [122, 11, -3.0],
    [134, 12, -2.0],
    [136, 9, -1.8],
  ]) {
    const x0 = ux * K
    const y0 = 101 * K
    const steps = Math.round(hU * K)
    for (let s = 0; s <= steps; s++) {
      const frac = s / Math.max(1, steps)
      f.put(x0 + lean * K * frac * frac, y0 - s, FG.LEAF, 0.48 + frac * 0.34, 0.3)
    }
  }

  return { mat: f.mat, shade: f.shade, turn: f.turn, glow: f.glow }
}

/** Three Pools Mirroring the Moon (三潭印月) on the open left-center lake + canopy rowing boat. */
function drawWaterDynamic(ctx: DynamicDrawContext) {
  const { tone, spot, spotSlot, t, night, lamp, rain, wind, waterY } = ctx
  const stoneTone = lerp(1.75, 0.85, night)
  const candle = lerp(0.7, 3.2, lamp)

  const put = (x: number, y: number, v: number) => {
    if (x >= 0 && x < CW && y >= waterY - 20 && y < SH) tone[y * CW + x] = v
  }

  const lanterns: Array<[number, number, number]> = [
    [32, waterY + 13 * K, 1.0],
    [54, waterY + 9 * K, 0.82],
    [76, waterY + 14 * K, 1.04],
  ]

  for (const [ux, by, sc] of lanterns) {
    const cx = Math.round(ux * K)
    const h = Math.round(14 * sc)
    const darkStone = lerp(0.42, 0.2, night)
    // Broader stone pedestal base & crisp backlit silhouette so Three Pools read clearly by day too!
    for (let dx = -4; dx <= 4; dx++) put(cx + dx, by, darkStone)
    for (let dx = -3; dx <= 3; dx++) put(cx + dx, by - 1, stoneTone)
    for (let dy = -6; dy <= -2; dy++) {
      const hw = dy === -4 ? 4 : 3
      for (let dx = -hw; dx <= hw; dx++) {
        const isHole = dy === -4 && (dx === 0 || Math.abs(dx) === 2)
        const v = isHole ? candle : dx > 1 ? darkStone : stoneTone
        put(cx + dx, by + dy, v)
        if (isHole && lamp > 0.35) {
          const idxCell = (by + dy) * CW + (cx + dx)
          spot[idxCell] = Math.max(spot[idxCell] as number, 1.5 * lamp)
          spotSlot[idxCell] = 1
        }
      }
    }
    for (let dx = -5; dx <= 5; dx++) put(cx + dx, by - 7, dx > 2 ? darkStone : stoneTone)
    for (let dx = -3; dx <= 3; dx++) put(cx + dx, by - 8, stoneTone)
    for (let dy = -h; dy <= -9; dy++) {
      put(cx, by + dy, stoneTone)
      put(cx + 1, by + dy, darkStone)
    }
    for (let j = 1; j <= 6; j++) {
      const sway = Math.round(Math.sin(t * 4.5 + j * 0.9 + ux) * 1.1)
      if (by + j < SH) {
        if (lamp > 0.35 && j <= 4) {
          put(cx + sway, by + j, 2.7 - j * 0.35)
          spot[(by + j) * CW + cx + sway] = Math.max(spot[(by + j) * CW + cx + sway] as number, 1.1 * lamp)
          spotSlot[(by + j) * CW + cx + sway] = 1
        } else {
          put(cx + sway, by + j, darkStone)
          put(cx + sway + 1, by + j, darkStone)
        }
      }
    }
  }

  // Quiet wooden canopy rowing boat (西湖手划船) gliding smoothly across the left-center water
  const bx = Math.round(((16 + t * 1.0) % 146 - 10) * K)
  const bob = Math.max(rain, wind) > 0.4 && Math.sin(t * 5.235) > 0 ? 1 : 0
  const by = waterY + 17 * K + bob
  const hull = lerp(0.5, 0.2, night)
  const roof = lerp(1.5, 0.7, night)
  for (let x = 0; x <= 14; x++) put(bx + x, by, hull)
  for (let x = 2; x <= 12; x++) put(bx + x, by + 1, hull * 0.7)
  for (let x = 4; x <= 10; x++) {
    put(bx + x, by - 1, roof)
    if (x >= 5 && x <= 9) put(bx + x, by - 2, roof * 1.1)
  }
  if (lamp > 0.35) {
    put(bx + 3, by - 1, 3.2)
    if (by + 2 < SH) put(bx + 3, by + 2, 2.3)
  }
}

export const hangzhouScene: ScenePreset = {
  id: "hangzhou",
  nameZh: "杭州",
  nameEn: "Hangzhou",
  taglineZh: "西湖苏堤 · 雷峰夕照 · 三潭印月",
  taglineEn: "West Lake · Leifeng Pagoda · Three Pools",
  // Slot 1: Leifeng bronze-gold eaves & glowing lanterns; Slot 2: Ochre-vermilion timber; Slot 3: Pale stone bridge/base
  spotColors: [
    { hex: "c8943a", nightHex: "ffca5c", mode: "both" },
    { hex: "a84836", nightHex: "c45a42", mode: "pigment" },
    { hex: "e2ddd0", nightHex: "c6c1b4", mode: "pigment" },
  ],
  fgColors: {
    stone: "9e9d95",
    leaf: "4f7a54",
    wood: "6f5642",
    accent: "e0b566",
    accentNight: "ffd478",
    accentEmissive: true,
  },
  shoreY: SHORE,
  hasWater: true,
  buildLand,
  buildBank,
  buildForeground,
  drawWaterDynamic,
}
