import { CW, hash, K, lerp, noise, SH, smooth } from "../core"
import { createBankPainter, createPainter, type DynamicDrawContext, M, type ScenePreset } from "./types"

/**
 * New York — Real Single Vantage Point (Corrected geographic left/right orientation!):
 * Standing at Brooklyn Bridge Park Pier 1 looking northwest across the East River:
 * Lower Manhattan & One World Trade Center rise on the LEFT third (ux = 36), while the
 * Brooklyn Bridge's Neo-Gothic granite tower anchors the RIGHT side (ux = 104, sitting cleanly
 * below the top-right temperature digits) with its steel cables sweeping leftward across the river.
 */
const SHORE = 73
const WTC_U = 36
const BRIDGE_TOWER_U = 104

function drawOneWTC(p: ReturnType<typeof createPainter>, centerU: number, baseU: number) {
  const cx = Math.round(centerU * K)
  const yBase = Math.round(baseU * K)
  const yRoof = Math.round(21.5 * K)
  const ySpireTop = Math.round(11 * K)
  const totalH = yBase - yRoof

  p.line(cx, ySpireTop, cx, yRoof, M.METAL, 2.4, 1, 0)
  p.rect(cx - 2, yRoof - 4, 5, 3, M.METAL, 2.25, 0)

  for (let y = yRoof; y < yBase; y++) {
    const t = (y - yRoof) / totalH
    const halfW = Math.round(lerp(6.8, 10.2, t))
    const innerTri = Math.round(lerp(1, halfW - 1, t))
    const isPodium = t > 0.82

    for (let dx = -halfW; dx <= halfW; dx++) {
      const x = cx + dx
      const isEdge = Math.abs(dx) === halfW || Math.abs(Math.abs(dx) - innerTri) <= 0
      const inCenterFace = Math.abs(dx) < innerTri
      const isLeftFacet = dx < -innerTri

      if (y <= yRoof + 1) {
        p.put(x, y, M.ROOF, 2.05, 0)
      } else if (isEdge) {
        p.put(x, y, M.METAL, 2.25, dx < 0 ? -0.4 : 0.4)
      } else if (isPodium) {
        p.put(x, y, M.SIDE, dx % 2 === 0 ? 1.35 : 0.95, 0)
      } else {
        const winRow = y % 3 === 1
        if (winRow && hash(x * 7 + 23, y * 11) < 0.56) {
          p.put(x, y, M.GLASS, 0.44)
          p.tint(x, y, 0.35, 0.85)
        } else if (inCenterFace) {
          p.put(x, y, M.WALL, 2.08 - t * 0.15, -0.25)
          p.tint(x, y, 0.58, 0.35)
        } else if (isLeftFacet) {
          p.put(x, y, M.WALL, 2.35, -0.75)
          p.tint(x, y, 0.72, 0.42)
        } else {
          p.put(x, y, M.SIDE, 1.12, 0.78)
          p.tint(x, y, 0.35, 0.2)
        }
      }
    }
  }
}

/**
 * Brooklyn Bridge sweeping from the RIGHT shore across the East River toward Lower Manhattan
 * (tower top at uy = 42, sitting cleanly beneath the top-right temperature numeral!).
 */
function drawBrooklynBridgeRight(p: ReturnType<typeof createPainter>, towerU: number, shoreU: number) {
  const tx = Math.round(towerU * K)
  const deckY = Math.round((shoreU - 7.5) * K)
  const topY = Math.round(42 * K)
  const waterY = Math.round(shoreU * K)
  const spanStart = Math.round(52 * K)

  // Bridge roadway sweeping from right edge leftward to Manhattan
  p.rect(spanStart, deckY, CW - spanStart, 3, M.WALL, 1.78, 0)
  p.rect(spanStart, deckY + 3, CW - spanStart, 1, M.SIDE, 0.72, 0)
  for (let x = spanStart + 4; x < CW - 2; x += 6) p.put(x, deckY - 1, M.GLASS, 0.48)

  // Main catenary suspension cables curving down from the Gothic tower top
  for (let x = spanStart; x < CW; x++) {
    const dist = Math.abs(x - tx)
    const span = x < tx ? tx - spanStart : CW - tx
    const f = dist / Math.max(1, span)
    const cy = Math.round(lerp(topY + 4, deckY - 2, Math.pow(f, 1.35)))
    p.put(x, cy, M.METAL, 1.95, 0)
    if (x % 4 === 0 && dist > 11 && cy < deckY - 2) {
      for (let y = cy + 1; y < deckY; y++) p.put(x, y, M.METAL, 1.2, 0)
    }
  }

  // Iconic diagonal spider-web stays radiating from the tower crown
  for (let i = 1; i <= 6; i++) {
    const targetL = tx - 14 - i * 11
    if (targetL >= spanStart) p.line(tx - 8, topY + 6, targetL, deckY, M.METAL, 1.48, 1, 0)
    const targetR = tx + 14 + i * 9
    if (targetR < CW) p.line(tx + 8, topY + 6, targetR, deckY, M.METAL, 1.48, 1, 0)
  }

  // Monumental Neo-Gothic granite tower with twin pointed sky-piercing arches
  const hw = 11
  for (let y = topY; y < waterY; y++) {
    const isCornice = y <= topY + 3 || y === topY + 11
    const isBase = y >= deckY + 3
    for (let dx = -hw; dx <= hw; dx++) {
      if (y >= topY + 13 && y < deckY) {
        const archF = (y - (topY + 13)) / Math.max(1, deckY - (topY + 13))
        const archW = archF < 0.35 ? Math.round((archF / 0.35) * 3.1) : 3
        if (Math.abs(dx + 5) < archW || Math.abs(dx - 5) < archW) continue
      }

      const x = tx + dx
      const isLeft = dx < 0
      const stoneTex = ((x >> 1) + (y >> 1)) % 5 === 0 ? -0.14 : 0
      if (isCornice) {
        p.put(x, y, M.ROOF, 1.95, 0)
      } else {
        p.put(
          x,
          y,
          isLeft ? M.WALL : M.SIDE,
          (isBase ? 1.15 : isLeft ? 1.72 : 1.12) + stoneTex,
          isLeft ? -0.55 : 0.6,
        )
      }
    }
  }
}

function buildLand() {
  const p = createPainter()

  // 1. Lower Manhattan / Financial District dense cluster on the LEFT half, tapering right behind the bridge
  const bgTowers: Array<[number, number, number, number]> = [
    [1, 6.5, 48, 701],
    [9, 7, 43, 702],
    [18, 6.5, 45, 703],
    [25, 6.5, 41, 704],
    [45, 7, 38, 705],
    [54, 6.5, 44, 706],
    [63, 7, 47, 707],
    [72, 6.5, 51, 708],
    [82, 6, 54, 709],
    [118, 6.5, 56, 710],
    [127, 6.5, 59, 711],
  ]
  for (const [ux, uw, topY, seed] of bgTowers) {
    p.tower({
      ux,
      uw,
      topY,
      baseY: SHORE,
      seed,
      toneFront: 1.54,
      toneSide: 0.98,
      winStepX: 3,
      winStepY: 3,
      winDensity: 0.56,
      crown: seed % 3 === 0 ? "stepped" : "flat",
    })
  }

  // Distinct Wall Street / Financial District foreground towers flanking One WTC on the left
  p.tower({ ux: 12, uw: 6.5, topY: 46, baseY: SHORE, seed: 721, crown: "stepped", winDensity: 0.6 })
  p.tower({ ux: 20, uw: 7, topY: 37, baseY: SHORE, seed: 722, crown: "spire", winDensity: 0.62 })
  p.tower({ ux: 47, uw: 6.5, topY: 42, baseY: SHORE, seed: 723, crown: "slope-right", winDensity: 0.62 })
  p.tower({ ux: 56, uw: 6.5, topY: 46, baseY: SHORE, seed: 724, crown: "stepped", winDensity: 0.58 })
  p.tower({ ux: 65, uw: 6, topY: 51, baseY: SHORE, seed: 725, crown: "flat", winDensity: 0.54 })

  // 2. Hero 1: One World Trade Center anchored on the LEFT third (authentic Pier 1 view!)
  drawOneWTC(p, WTC_U, SHORE)

  // 3. Hero 2: Brooklyn Bridge sweeping across the RIGHT side into Manhattan
  drawBrooklynBridgeRight(p, BRIDGE_TOWER_U, SHORE)

  // Manhattan South Street Seaport seawall & pier lights
  p.urect(0, SHORE - 1.3, 138, 1.3, M.WOOD, 0.62, 0)
  for (let ux = 4; ux < 135; ux += 6) {
    p.put(Math.round(ux * K), Math.round((SHORE - 2) * K), M.GLASS, 0.45)
  }

  // 4. East River
  p.fillWater(SHORE)

  return { mat: p.mat, base: p.base, turn: p.turn, accent: p.accent, accentGlow: p.accentGlow }
}

function buildBank() {
  const b = createBankPainter()
  b.fillBottom((u) => 105.0 - smooth(24, -4, u) * 3.0 - smooth(116, 142, u) * 3.2 + (noise(u / 7, 12) - 0.5) * 0.6)

  // Iconic weathered wooden pier piling posts at Brooklyn Bridge Park
  const pilings: Array<[number, number, number]> = [
    [6, 16, 4],
    [12, 12, 3],
    [17, 14, 4],
    [22, 9, 3],
    [116, 11, 3],
    [121, 15, 4],
    [127, 18, 4],
    [133, 14, 3],
  ]
  for (const [ux, uh, w] of pilings) {
    const x = Math.round(ux * K)
    const yTop = Math.round((105 - uh) * K)
    b.rect(x, yTop, w, SH - yTop)
  }

  b.railing(Math.round(100.8 * K), 16, 26 * K, 112 * K)
  return b.bank
}

function drawSkyDynamic(ctx: DynamicDrawContext) {
  const { tone, lamp, t } = ctx
  if (lamp < 0.25) return
  const cx = Math.round(WTC_U * K)
  const tipY = Math.round(11 * K)
  const pulse = 0.5 + 0.5 * Math.sin(t * 2.7)
  if (pulse > 0.38) {
    tone[tipY * CW + cx] = 3.2
    tone[(tipY + 1) * CW + cx] = Math.max(tone[(tipY + 1) * CW + cx] as number, 2.6)
    ctx.spot[tipY * CW + cx] = 1.8
    ctx.spot[(tipY + 1) * CW + cx] = 1.4
  }
}

function drawWaterDynamic(ctx: DynamicDrawContext) {
  const { tone, t, night, lamp, rain, wind, sto, waterY } = ctx
  const bx = Math.round(((76 + t * 2.1) % 154 - 16) * K)
  const bob = Math.max(rain, wind) > 0.4 && Math.sin(t * 5.235) > 0 ? 1 : 0
  const by = waterY + 12 * K + bob

  const deck = lerp(2.75, 1.35, Math.max(night, sto * 0.55))
  const hull = lerp(0.55, 0.22, night)
  const win = lerp(0.85, 3.2, lamp)

  const put = (x: number, y: number, v: number) => {
    if (x >= 0 && x < CW && y >= waterY && y < SH) tone[y * CW + x] = v
  }
  for (let x = 5; x < 21; x++) put(bx + x, by, deck)
  for (let x = 3; x < 23; x++) put(bx + x, by + 1, x % 3 === 1 ? win : deck * 0.85)
  for (let x = 1; x < 25; x++) put(bx + x, by + 2, hull)
  for (let x = 3; x < 23; x++) put(bx + x, by + 3, hull * 0.6)

  for (let j = 0; j < 3; j++) {
    for (let x = 3 + j; x < 23 - j; x++) {
      const sway = Math.round(Math.sin(t * 5.235 + x * 0.6 + j) * 1.2)
      const rx = bx + x + sway
      const ry = by + 4 + j
      if (rx >= 0 && rx < CW && ry >= waterY && ry < SH) {
        tone[ry * CW + rx] = Math.min(tone[ry * CW + rx] as number, 0.55 + j * 0.25)
      }
    }
  }
}

export const newyorkScene: ScenePreset = {
  id: "newyork",
  nameZh: "纽约",
  nameEn: "New York",
  taglineZh: "布鲁克林大桥公园 · 下城天际线与东河大桥",
  taglineEn: "Brooklyn Bridge Park · Lower Manhattan & Bridge",
  spot: { hex: "48b0e8", nightHex: "70d6ff", mode: "both" },
  shoreY: SHORE,
  hasWater: true,
  buildLand,
  buildBank,
  drawSkyDynamic,
  drawWaterDynamic,
}
