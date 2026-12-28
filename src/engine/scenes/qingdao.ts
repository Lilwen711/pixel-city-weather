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
 * Qingdao — Real Single Vantage Point (Qingdao Bay looking across Zhanqiao Pier & Old Town):
 * Iconic "Red Roofs, Green Trees, Blue Sea, Clear Sky" (红瓦绿树，碧海蓝天):
 * - Hero Center-Left (ux = 48): Zhanqiao Pier & Huilan Pavilion (栈桥回澜阁) — century-old pale
 *   granite seawall pier jutting into the Yellow Sea, crowned by the unmistakable double-eave
 *   octagonal GOLDEN-YELLOW glazed roof pavilion (Slot 1) with VERMILION columns (Slot 2)!
 * - Background Coastal Hill: Old Qingdao German-style terracotta RED-TILED roofs & St. Michael's
 *   Cathedral twin spires (ux = 26, Slot 2) nestled among lush coastal pines + Fushan Bay skyline right!
 * - Photographic Foreground: Sculpted coastal granite reef boulders & vintage European stone pier
 *   balustrade on the bottom-right + wind-swept coastal black pine boughs framing the upper-left!
 */
const SHORE = 73
const PAVILION_U = 48

const OLD_TOWN_HILL = ridge([
  -10, 58, 12, 54, 28, 51, 46, 54, 68, 57, 94, 59, 122, 62, 150, 64,
])

/** St. Michael's Cathedral twin Gothic spires (圣弥厄尔教堂双塔) on the left old-town hillside (ux = 24). */
function drawCathedral(p: ReturnType<typeof createPainter>, centerU: number, hillU: number) {
  const cx = Math.round(centerU * K)
  const yBase = Math.round(hillU * K)
  // Warm pale stone church nave
  p.rect(cx - 10, yBase - 14, 21, 16, M.WALL, 1.98, -0.2)
  // Twin Romanesque/Gothic bell towers crowned by Qingdao terracotta-red spires (Slot 2)
  for (const dxOff of [-6, 6]) {
    const tx = cx + dxOff
    p.rect(tx - 3, yBase - 24, 7, 14, M.WALL, dxOff < 0 ? 2.08 : 1.78, dxOff < 0 ? -0.4 : 0.4)
    p.put(tx, yBase - 19, M.GLASS, 0.48)
    for (let j = 0; j < 11; j++) {
      const hw = Math.round(lerp(0, 3.6, j / 10))
      for (let dx = -hw; dx <= hw; dx++) {
        p.put(tx + dx, yBase - 35 + j, M.ROOF, dx < 0 ? 1.85 : 1.15, dx < 0 ? -0.5 : 0.5)
        p.tint(tx + dx, yBase - 35 + j, 0.92, 0.35, 2) // Authentic Qingdao red spire tiles!
      }
    }
    p.line(tx, yBase - 39, tx, yBase - 35, M.METAL, 2.4, 1, 0)
  }
}

/**
 * Zhanqiao Pier & Huilan Pavilion (栈桥回澜阁) jutting into Qingdao Bay (ux = 48, uy = 38..73):
 * Pale granite causeway & circular sea platform + double-tier golden-yellow octagonal pavilion!
 */
function drawZhanqiaoPavilion(p: ReturnType<typeof createPainter>, centerU: number, shoreU: number) {
  const cx = Math.round(centerU * K)
  const yWater = Math.round(shoreU * K)

  // Long pale-stone Zhanqiao Pier causeway extending from the right-back shore to the pavilion (Slot 3)
  const pierY = Math.round((shoreU - 5.2) * K)
  p.rect(cx + 12, pierY, Math.round(62 * K), 3, M.WALL, 2.15, 0)
  for (let x = cx + 14; x < cx + Math.round(72 * K); x += 8) {
    p.tint(x, pierY, 0.72, 0.25, 3)
    // Iconic lotus-shaped pier streetlamps lining Zhanqiao Pier!
    p.put(x, pierY - 2, M.GLASS, 0.52)
    p.tint(x, pierY - 2, 0.2, 0.94, 1)
    p.rect(x - 1, pierY + 3, 3, yWater - pierY - 2, M.SIDE, 1.15, 0)
  }

  // Circular pale granite sea-wall bastion platform supporting Huilan Pavilion (Slot 3)
  const platTop = yWater - 12
  for (let y = platTop; y < yWater; y++) {
    const hw = Math.round(lerp(21, 24, (y - platTop) / 12))
    for (let dx = -hw; dx <= hw; dx++) {
      const isLeft = dx < 2
      p.put(cx + dx, y, isLeft ? M.WALL : M.SIDE, isLeft ? 2.18 : 1.52, isLeft ? -0.45 : 0.5)
      p.tint(cx + dx, y, isLeft ? 0.78 : 0.48, 0.16, 3)
    }
  }
  // White marble parapet rail circling the pavilion deck
  for (let dx = -21; dx <= 21; dx++) {
    p.put(cx + dx, platTop - 2, M.WALL, dx % 4 === 0 ? 2.55 : 2.25, 0)
    p.tint(cx + dx, platTop - 2, 0.88, 0.28, 3)
  }

  // Two-story octagonal Huilan Pavilion (朱红双层廊柱 + 明黄重檐琉璃瓦顶!)
  let curY = platTop - 2
  const tiers: Array<[number, number, number, number]> = [
    [14, 21, 8, 6],
    [10, 16, 6, 7],
  ]
  for (const [wHW, eHW, wH, rH] of tiers) {
    for (let y = curY - wH; y < curY; y++) {
      for (let dx = -wHW; dx <= wHW; dx++) {
        const isPillar = Math.abs(dx) === wHW || Math.abs(dx) % 5 === 0
        const isWin = !isPillar && y >= curY - wH + 1 && y <= curY - 2
        if (isWin) {
          p.put(cx + dx, y, M.GLASS, 0.52)
          p.tint(cx + dx, y, 0.25, 0.96, 1)
        } else {
          p.put(cx + dx, y, dx < 0 ? M.WALL : M.SIDE, dx < 0 ? 1.56 : 1.08, dx < 0 ? -0.45 : 0.45)
          p.tint(cx + dx, y, 0.92, 0.28, 2)
        }
      }
    }
    const rTop = curY - wH - rH
    for (let j = 0; j < rH; j++) {
      const t = j / Math.max(1, rH - 1)
      const hw = Math.round(lerp(Math.max(1, wHW - 3), eHW, Math.pow(t, 1.38)))
      for (let dx = -hw; dx <= hw; dx++) {
        const nx = dx / Math.max(1, hw)
        const lift = t > 0.55 && Math.abs(nx) > 0.65 ? Math.round((Math.abs(nx) - 0.65) * 9 * t) : 0
        const py = rTop + j - lift
        p.put(cx + dx, py, M.ROOF, j <= 1 ? 2.48 : lerp(2.08, 1.12, (nx + 1) * 0.5), nx * 0.75)
        p.tint(cx + dx, py, 0.94, 0.85, 1) // Imperial golden-yellow octagonal roof!
      }
    }
    curY = rTop
  }
  p.line(cx, curY - 5, cx, curY + 1, M.METAL, 2.5, 2, 0)
  for (let y = curY - 5; y <= curY; y++) p.tint(cx, y, 0.96, 0.92, 1)
}

function buildLand() {
  const p = createPainter()

  // 1. Coastal hillside behind Qingdao Bay ("Green Trees")
  for (let x = 0; x < CW; x++) {
    const hill = OLD_TOWN_HILL(unit(x)) + (noise(unit(x) / 3.8, 11) - 0.5) * 1.6
    for (let y = 0; y < SHORE * K; y++) {
      if (unit(y) >= hill) p.put(x, y, M.MID, 1.15 + clamp((unit(y) - hill) * 0.02, 0, 0.28), 0)
    }
  }
  for (let ux = 2; ux < 136; ux += 3.2) {
    p.disc(Math.round(ux * K), Math.round((OLD_TOWN_HILL(ux) + 2) * K), 2.0 * K, M.TREE, 0.3 + hash(ux, 9) * 0.2)
  }

  // 2. Old Qingdao European red-roofed villas (staggered heights/widths/gables!) & St. Michael's Cathedral shifted clear of left pine!
  drawCathedral(p, 29, 57)
  for (const [ux, uw, baseY, h, roofH] of [
    [5, 8.5, 65, 5.5, 5],
    [39, 7.5, 63, 4.8, 4],
    [66, 10.5, 66, 7.2, 6],
    [79, 7.0, 64, 4.8, 5],
    [89, 11.0, 67, 6.2, 7],
  ]) {
    const x0 = Math.round(ux * K)
    const w = Math.round(uw * K)
    const y0 = Math.round((baseY - h) * K)
    const hh = Math.round(h * K)
    p.rect(x0, y0, w, hh, M.WALL, 1.98, -0.3)
    // Dark stone villa base & rhythmic arched windows
    p.rect(x0, y0 + hh - 3, w, 3, M.SIDE, 1.15, 0)
    for (let wx = x0 + 3; wx < x0 + w - 3; wx += 4) {
      p.rect(wx, y0 + 3, 2, 3, M.GLASS, 0.48)
    }
    for (let j = 0; j < roofH; j++) {
      for (let dx = j; dx < w - j; dx++) {
        p.put(x0 + dx, y0 - roofH + j, M.ROOF, dx < w * 0.5 ? 1.75 : 1.25, dx < w * 0.5 ? -0.4 : 0.4)
        p.tint(x0 + dx, y0 - roofH + j, 0.9, 0.2, 2) // Iconic Qingdao terracotta-red villa roofs!
      }
    }
  }

  // Distant Fushan Bay modern skyline far right (cleanly below top-right temp!)
  for (const [ux, uw, topY, seed] of [
    [106, 6.5, 52, 1501],
    [115, 7, 49, 1502],
    [125, 6.5, 54, 1503],
  ]) {
    p.tower({ ux, uw, topY, baseY: SHORE, seed, toneFront: 1.72, toneSide: 1.1, winDensity: 0.56 })
  }

  // 3. Hero Center-Left: Zhanqiao Pier & Huilan Pavilion!
  drawZhanqiaoPavilion(p, PAVILION_U, SHORE)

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
  b.fillBottom((u) => 104.8 - smooth(32, -6, u) * 3.8 - smooth(94, 142, u) * 5.8, 2)
  return b.bank
}

/**
 * Authentic Qingdao Coastal Reef & Pine photographic foreground:
 * - Right hero framing (ux = 92..138): sculpted warm-granite coastal reef boulders + vintage Qingdao
 *   European coastal stone balustrade corner (with pale-stone post & warm coastal lantern!)
 * - Left balancing framing (ux = 0..32): rugged shore rocks + wind-sculpted dark-emerald coastal
 *   black pine (海岸黑松) boughs arching boldly into the upper-left corner!
 */
function buildForeground() {
  const f = createForegroundPainter()

  f.fillLedge(
    (u) =>
      104.8 -
      smooth(36, -6, u) * 4.2 -
      smooth(88, 142, u) * 6.4 +
      (noise(u / 10, 29) - 0.5) * 0.5,
    FG.STONE,
    0.84,
    0.48,
    2,
  )

  // Sculpted Qingdao coastal granite reef boulders along right & left shores
  for (const [ux, uy, rxU, ryU] of [
    [94, 103.5, 6.5, 3.0],
    [105, 101.2, 7.5, 3.8],
    [118, 99.0, 8.2, 4.4],
    [131, 97.5, 7.5, 4.8],
    [8, 102.0, 6.2, 3.2],
    [18, 104.2, 5.2, 2.4],
  ]) {
    const cx = Math.round(ux * K)
    const cy = Math.round(uy * K)
    const rx = rxU * K
    const ry = ryU * K
    for (let dy = -Math.ceil(ry); dy <= Math.ceil(ry); dy++) {
      for (let dx = -Math.ceil(rx); dx <= Math.ceil(rx); dx++) {
        if ((dx * dx) / (rx * rx) + (dy * dy) / (ry * ry) <= 1 + (noise(cx + dx, cy + dy) - 0.5) * 0.42) {
          f.put(cx + dx, cy + dy, FG.STONE, clamp(0.72 - (dy / ry) * 0.28 - (dx / rx) * 0.16, 0.24, 0.92), dx / rx)
        }
      }
    }
  }

  // Right European coastal stone pier balustrade & warm seaside lamp (ux = 114..138)
  const px = Math.round(125 * K)
  const py = Math.round(92.5 * K)
  f.rect(px - 2, py - 2, 16, 2, FG.STONE, 0.94, -0.3, 0.2)
  for (let y = py; y < SH; y++) {
    for (let dx = 0; dx < 12; dx++) {
      f.put(px + dx, y, FG.STONE, dx < 8 ? 0.78 : 0.44, dx < 8 ? -0.5 : 0.6, clamp(1 - (y - py) / 14, 0, 1) * 0.18)
    }
  }
  const lx = px + 6
  f.rect(lx - 1, py - 15, 3, 13, FG.WOOD, 0.56, -0.2)
  for (let dy = -3; dy <= 3; dy++) {
    for (let dx = -3; dx <= 3; dx++) {
      if (dx * dx + dy * dy <= 9.5) {
        const isRim = dx * dx + dy * dy > 5
        f.put(lx + dx, py - 18 + dy, isRim ? FG.WOOD : FG.ACCENT, isRim ? 0.56 : 0.9, dx / 3, isRim ? 0.5 : 1.0)
      }
    }
  }

  // Wind-swept Qingdao coastal Black Pine (海岸黑松) trunk & tiered needle pads in upper-left margin (ux = 0..29)
  f.line(-2, 98 * K, 8 * K, 62 * K, FG.WOOD, 0.52, 4, -0.35)
  f.line(6 * K, 68 * K, 23 * K, 58 * K, FG.WOOD, 0.48, 2, -0.25)
  f.line(8 * K, 62 * K, 19 * K, 48 * K, FG.WOOD, 0.46, 2, -0.2)
  f.line(4 * K, 78 * K, 18 * K, 73 * K, FG.WOOD, 0.45, 2, -0.2)
  for (const [ux, uy, rxU, ryU] of [
    [6, 49, 8, 3.6],
    [16, 49, 7.5, 3.4],
    [12, 57, 9, 3.8],
    [23, 58, 7.2, 3.2],
    [8, 66, 8.5, 3.6],
    [18, 72, 6.8, 3.0],
  ]) {
    const cx = Math.round(ux * K)
    const cy = Math.round(uy * K)
    const rx = rxU * K
    const ry = ryU * K
    for (let dy = -Math.ceil(ry); dy <= Math.ceil(ry); dy++) {
      for (let dx = -Math.ceil(rx); dx <= Math.ceil(rx); dx++) {
        if ((dx * dx) / (rx * rx) + (dy * dy) / (ry * ry) <= 1 + (noise(cx + dx, cy + dy) - 0.5) * 0.45 && hash(cx + dx * 3, cy + dy * 5) < 0.85) {
          f.put(cx + dx, cy + dy, FG.LEAF, clamp(0.54 - (dy / ry) * 0.26, 0.22, 0.88), -0.35)
        }
      }
    }
  }

  return { mat: f.mat, shade: f.shade, turn: f.turn, glow: f.glow }
}

/** White racing sailboat gliding across Qingdao Bay ("Sailing Capital of China"!). */
function drawWaterDynamic(ctx: DynamicDrawContext) {
  const { tone, t, night, lamp, rain, wind, sto, waterY } = ctx
  const bx = Math.round(((78 + t * 1.3) % 146 - 10) * K)
  const bob = Math.max(rain, wind) > 0.4 && Math.sin(t * 5.235) > 0 ? 1 : 0
  const by = waterY + 12 * K + bob
  const sail = lerp(2.9, 1.35, Math.max(night, sto * 0.55))
  const hull = lerp(0.55, 0.22, night)
  const put = (x: number, y: number, v: number) => {
    if (x >= 0 && x < CW && y >= waterY - 12 && y < SH) tone[y * CW + x] = v
  }
  for (let j = 0; j < 11; j++) {
    put(bx + 7, by - j, hull)
    if (j >= 2 && j <= 9) {
      const sw = Math.max(1, Math.round(((10 - j) / 8) * 5))
      for (let dx = 1; dx <= sw; dx++) put(bx + 7 + dx, by - j, sail)
      const jib = Math.max(0, Math.round(((9 - j) / 8) * 3))
      for (let dx = 1; dx <= jib; dx++) put(bx + 7 - dx, by - j, sail * 0.85)
    }
  }
  if (lamp > 0.4) put(bx + 7, by - 11, 3.2)
  for (let x = 1; x <= 14; x++) put(bx + x, by, sail * 0.9)
  for (let x = 2; x <= 13; x++) put(bx + x, by + 1, hull)
}

export const qingdaoScene: ScenePreset = {
  id: "qingdao",
  nameZh: "青岛",
  nameEn: "Qingdao",
  taglineZh: "栈桥回澜阁 · 红瓦绿树 · 帆船之都",
  taglineEn: "Zhanqiao Pier · Huilan Pavilion · Qingdao Bay",
  // Slot 1: Huilan Pavilion golden-yellow roof & pier lamps; Slot 2: Qingdao red roofs & vermilion columns; Slot 3: Pale granite pier
  spotColors: [
    { hex: "dea834", nightHex: "ffcb58", mode: "both" },
    { hex: "c44636", nightHex: "d85644", mode: "pigment" },
    { hex: "e6e0d2", nightHex: "cec8b8", mode: "pigment" },
  ],
  fgColors: {
    stone: "b2aa9a", // Qingdao coastal warm yellow-grey granite reef!
    leaf: "3f6848", // Deep coastal black pine emerald
    wood: "6a5240",
    accent: "dca854",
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
