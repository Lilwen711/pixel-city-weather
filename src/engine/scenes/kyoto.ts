import { clamp, CW, fbm, hash, K, lerp, noise, ridge, SH, smooth, unit } from "../core"
import { createBankPainter, createPainter, type DynamicDrawContext, M, type ScenePreset } from "./types"

/**
 * Kyoto — Real Single Vantage Point (Pure Land Winding Alley + Vermilion Spot Ink):
 * Yasaka-dori (八坂通) curving narrow stone-stepped alley winding from bottom-left up toward
 * Yasaka Pagoda (八坂之塔) at ux = 68, framed by asymmetrically staggered dark-tiled machiya
 * eaves, wooden utility poles with sagging overhead wires, vermilion paper lanterns & maple leaves.
 */
const HORIZON = 70
const PAGODA_U = 68

const HIGASHIYAMA = ridge([
  -10, 55, 14, 51, 36, 48, 58, 45, 84, 44, 108, 48, 132, 52, 150, 55,
])

/** Gentle S-curve centerline & narrow alley width winding from pagoda foot (t=0) to viewer (t=1). */
function alleyCenter(t: number): number {
  return lerp(PAGODA_U * K, 52 * K, Math.pow(t, 0.9)) + Math.sin(t * Math.PI * 1.35) * 18
}

function alleyHalfW(t: number): number {
  return lerp(7.5, 44, Math.pow(t, 1.18))
}

function drawYasakaPagoda(p: ReturnType<typeof createPainter>, centerU: number, baseU: number) {
  const cx = Math.round(centerU * K)
  let curY = Math.round(baseU * K)

  p.rect(cx - 14, curY - 4, 29, 4, M.SIDE, 1.35, 0)
  curY -= 4

  const tiers = 5
  for (let t = 0; t < tiers; t++) {
    const f = t / (tiers - 1)
    const wallW = Math.round(lerp(10, 5, f))
    const eaveW = wallW + Math.round(lerp(11, 6, f))
    const wallH = t === 0 ? 8 : 6
    const roofH = 5

    for (let y = curY - wallH; y < curY; y++) {
      for (let dx = -wallW; dx <= wallW; dx++) {
        const isCorner = Math.abs(dx) === wallW
        const isCenterGlow = Math.abs(dx) <= 2 && y >= curY - wallH + 2 && y <= curY - 2
        if (isCenterGlow) {
          p.put(cx + dx, y, M.GLASS, 0.5)
          p.tint(cx + dx, y, 0.15, 0.65)
        } else if (isCorner) {
          p.put(cx + dx, y, M.WOOD, 0.52, 0)
        } else {
          p.put(cx + dx, y, dx < 0 ? M.WALL : M.SIDE, dx < 0 ? 2.05 : 1.32, dx < 0 ? -0.4 : 0.45)
        }
      }
    }

    const rTop = curY - wallH - roofH
    for (let j = 0; j < roofH; j++) {
      const rf = j / Math.max(1, roofH - 1)
      const hw = Math.round(lerp(wallW - 1, eaveW, Math.pow(rf, 1.2)))
      for (let dx = -hw; dx <= hw; dx++) {
        const nx = dx / Math.max(1, hw)
        const lift = rf > 0.72 && Math.abs(nx) > 0.78 ? 1 : 0
        const rib = Math.abs(dx) % 3 === 0 ? -0.18 : 0
        p.put(cx + dx, rTop + j - lift, M.ROOF, lerp(1.28, 0.48, (nx + 1) * 0.5) + rib, nx * 0.65)
      }
    }
    curY = rTop
  }

  p.line(cx, curY - 15, cx, curY + 1, M.METAL, 2.25, 1, 0)
  for (let ry = curY - 11; ry <= curY - 4; ry += 2) {
    p.put(cx - 1, ry, M.METAL, 2.0, -0.3)
    p.put(cx + 1, ry, M.METAL, 1.6, 0.3)
  }
}

/**
 * Staggered asymmetric Kyoto Machiya townhouse with overhanging dark tiled eaves, cedar lattices,
 * and a hanging vermilion chōchin paper lantern (4+1 spot ink!).
 */
function drawMachiyaBlock(
  p: ReturnType<typeof createPainter>,
  x0U: number,
  x1U: number,
  yTopU: number,
  yBotU: number,
  side: "left" | "right",
  seed: number,
  lantern = true,
) {
  const x0 = Math.round(x0U * K)
  const x1 = Math.round(x1U * K)
  const y0 = Math.round(yTopU * K)
  const y1 = Math.round(yBotU * K)
  const roofH = Math.max(7, Math.round((y1 - y0) * 0.28))

  // Steep dark tiled gable/eave roof projecting slightly over the winding alley
  for (let j = 0; j < roofH; j++) {
    const f = j / Math.max(1, roofH - 1)
    const slant = Math.round((1 - f) * 6)
    const rx0 = side === "left" ? x0 : x0 + slant - 3
    const rx1 = side === "left" ? x1 - slant + 3 : x1
    for (let x = rx0; x <= rx1; x++) {
      const tileRib = (x + j) % 4 === 0 ? -0.2 : 0
      p.put(x, y0 + j, M.ROOF, lerp(1.18, 0.42, f) + tileRib, side === "left" ? -0.45 : 0.45)
    }
  }
  // Secondary lower shopfront awning eave (hisashi) typical of Kyoto machiya
  const midEaveY = y0 + roofH + Math.round((y1 - y0 - roofH) * 0.44)
  if (y1 - y0 > 26) {
    for (let j = 0; j < 4; j++) {
      const rx0 = side === "left" ? x0 : x0 - j
      const rx1 = side === "left" ? x1 + j : x1
      for (let x = rx0; x <= rx1; x++) {
        p.put(x, midEaveY + j, M.ROOF, 0.55 - j * 0.06, 0)
      }
    }
  }

  // Dark aged cedar kōshi slats & warm recessed shoji windows
  for (let y = y0 + roofH; y < y1; y++) {
    if (y1 - y0 > 26 && y >= midEaveY && y < midEaveY + 4) continue
    for (let x = x0; x <= x1; x++) {
      const isSlat = (x - x0) % 3 === 0
      const inWindow =
        y >= y0 + roofH + 3 &&
        y <= y1 - 4 &&
        (y - (y0 + roofH)) % 8 <= 4 &&
        Math.abs(x - (side === "left" ? x1 : x0)) >= 3 &&
        Math.abs(x - (side === "left" ? x1 : x0)) <= x1 - x0 - 3
      const lit = inWindow && !isSlat && hash(Math.floor(x / 4) + seed, Math.floor(y / 6)) < 0.64
      if (lit) {
        p.put(x, y, M.GLASS, 0.48)
      } else {
        const wallTone = side === "left" ? 1.15 : 0.85
        p.put(x, y, side === "left" ? M.WALL : M.SIDE, wallTone - (isSlat ? 0.25 : 0), side === "left" ? -0.35 : 0.45)
      }
    }
  }

  // Iconic vermilion paper lantern (Chōchin) hanging beneath the street-side eave!
  if (lantern) {
    const lx = side === "left" ? x1 + 1 : x0 - 1
    const ly = (y1 - y0 > 26 ? midEaveY + 4 : y0 + roofH + 2)
    for (let dy = 0; dy < 5; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        p.put(lx + dx, ly + dy, M.GLASS, 0.55)
        p.tint(lx + dx, ly + dy, 0.95, 1.0)
      }
    }
    // Small vermilion noren shop curtain hint near street doorway
    const nx0 = side === "left" ? x1 - 6 : x0 + 2
    for (let dy = 0; dy < 4; dy++) {
      for (let dx = 0; dx < 5; dx++) {
        if (dx === 2 && dy > 1) continue
        p.put(nx0 + dx, y1 - 7 + dy, M.WALL, 1.15, 0)
        p.tint(nx0 + dx, y1 - 7 + dy, 0.72, 0.15)
      }
    }
  }
}

/** Iconic Japanese wooden utility pole & delicate sagging overhead wires across the alley sky. */
function drawUtilityPoles(p: ReturnType<typeof createPainter>) {
  // Left midground pole (ux = 36) & right foreground pole (ux = 104)
  const poleL = Math.round(36 * K)
  const poleR = Math.round(104 * K)
  const topL = Math.round(35 * K)
  const topR = Math.round(31 * K)

  // Left pole + twin crossarms
  p.line(poleL, topL, poleL, Math.round(78 * K), M.WOOD, 0.42, 2, 0)
  p.rect(poleL - 6, topL + 4, 13, 2, M.WOOD, 0.42, 0)
  p.rect(poleL - 4, topL + 10, 9, 2, M.WOOD, 0.42, 0)

  // Right pole + twin crossarms
  p.line(poleR, topR, poleR, Math.round(88 * K), M.WOOD, 0.36, 2, 0)
  p.rect(poleR - 7, topR + 4, 15, 2, M.WOOD, 0.36, 0)
  p.rect(poleR - 5, topR + 11, 11, 2, M.WOOD, 0.36, 0)

  // Delicate sagging catenary power lines stretching across the upper machiya street
  const wire = (x0: number, y0: number, x1: number, y1: number, sag: number) => {
    const steps = Math.max(1, Math.abs(x1 - x0))
    for (let s = 0; s <= steps; s++) {
      const f = s / steps
      const x = Math.round(lerp(x0, x1, f))
      const y = Math.round(lerp(y0, y1, f) + 4 * f * (1 - f) * sag)
      // Keep the pagoda silhouette crisp and unobstructed
      if (x >= 0 && x < CW && y >= 0 && y < SH && (p.mat[y * CW + x] as number) === M.SKY) {
        p.put(x, y, M.WOOD, 0.38, 0)
      }
    }
  }
  wire(0, topL - 4, poleL - 5, topL + 4, 6)
  wire(0, topL + 3, poleL - 3, topL + 10, 7)
  wire(poleL + 5, topL + 4, poleR - 6, topR + 4, 10)
  wire(poleL + 3, topL + 10, poleR - 4, topR + 11, 12)
  wire(poleR + 6, topR + 4, CW - 1, topR - 3, 5)
}

function buildLand() {
  const p = createPainter()

  // 1. Soft Higashiyama mountain ridge
  for (let x = 0; x < CW; x++) {
    const ux = unit(x)
    const far = HIGASHIYAMA(ux) + (noise(ux / 4, 9) - 0.5) * 1.8
    const slope = (HIGASHIYAMA(ux + 3) - HIGASHIYAMA(ux - 3)) / 6
    for (let y = 0; y < HORIZON * K; y++) {
      const uy = unit(y)
      if (uy >= far) {
        const d = uy - far
        const g = (fbm(ux / 6, uy / 8) - 0.5) * 0.45
        p.put(x, y, M.FAR, 1.44 + d * 0.012 + g * 0.32, clamp(slope * 1.5 + g, -1, 1))
      }
    }
  }

  for (const [ux, foot, uh, uw] of [
    [12, 58, 12, 3.2],
    [28, 56, 13, 3.5],
    [48, 54, 14, 3.6],
    [86, 54, 13, 3.4],
    [108, 56, 12, 3.2],
    [126, 58, 13, 3.4],
  ] as Array<[number, number, number, number]>) {
    p.pine(ux, foot, uh, uw, 0.08)
  }

  // 2. Hero: Yasaka Pagoda rising at the crest of the winding lane (ux = 68)
  drawYasakaPagoda(p, PAGODA_U, 66)

  // 3. Winding S-curve stone-stepped Yasaka-dori cobblestone alley (y = 66*K .. SH)
  const roadTopY = 66 * K
  for (let y = roadTopY; y < SH; y++) {
    const t = (y - roadTopY) / Math.max(1, SH - roadTopY)
    const cx = alleyCenter(t)
    const hw = alleyHalfW(t)
    const roadL = cx - hw
    const roadR = cx + hw

    // Stone stair risers spaced progressively wider toward foreground
    const stepPos = Math.pow(t, 0.72) * 11
    const isStepRiser = Math.abs(stepPos - Math.round(stepPos)) < 0.09
    const rowStep = Math.max(2, Math.round(lerp(2, 6, t)))
    const isRowSeam = (y - roadTopY) % rowStep === 0

    for (let x = 0; x < CW; x++) {
      if (x >= roadL && x <= roadR) {
        const u = (x - roadL) / Math.max(1, roadR - roadL)
        const col = Math.floor(u * 7 + (Math.floor((y - roadTopY) / rowStep) % 2) * 0.5)
        const isSeam = isRowSeam || Math.abs((u * 7) % 1 - 0.5) > 0.44
        const stoneVar = (hash(col, Math.floor((y - roadTopY) / rowStep)) - 0.5) * 0.26
        // Darkened curved side gutters + crisp stone step shadow line
        const gutter = smooth(0, 0.16, u) * smooth(1, 0.84, u)
        let baseTone = lerp(0.75, 1.48, gutter) + stoneVar - (isSeam ? 0.3 : 0)
        if (isStepRiser) baseTone -= 0.42
        p.put(x, y, M.NEAR, clamp(baseTone, 0.25, 1.85), (u - 0.5) * 0.55)
      } else {
        p.put(x, y, M.MID, 0.55, 0)
      }
    }
  }

  // 4. Asymmetrically staggered machiya houses hugging the winding left & right curves!
  //    Left flank leans taller & closer; right flank steps lower & further back for organic street rhythm.
  drawMachiyaBlock(p, 46, 61, 56, 71, "left", 911, false)
  drawMachiyaBlock(p, 76, 90, 58, 72, "right", 912, true)

  drawMachiyaBlock(p, 28, 52, 52, 81, "left", 913, true)
  drawMachiyaBlock(p, 87, 108, 55, 80, "right", 914, true)

  drawMachiyaBlock(p, 8, 35, 49, 94, "left", 915, true)
  drawMachiyaBlock(p, 96, 122, 51, 92, "right", 916, true)

  // Immediate foreground corner eaves framing bottom-left & bottom-right tightly
  drawMachiyaBlock(p, 0, 17, 45, 106, "left", 917, true)
  drawMachiyaBlock(p, 114, 138, 48, 105, "right", 918, true)

  // 5. Overhead Kyoto utility poles & sagging wires
  drawUtilityPoles(p)

  // 6. Vermilion autumn maple foliage peeking over the left courtyard wall (4+1 spot ink!)
  const mx = 19 * K
  const my = 66 * K
  for (const [ox, oy, rx, ry] of [
    [0, 0, 10, 5],
    [11, -3, 8, 4],
    [-6, -5, 9, 4.5],
  ] as Array<[number, number, number, number]>) {
    for (let dy = -ry; dy <= ry; dy++) {
      for (let dx = -rx; dx <= rx; dx++) {
        if ((dx * dx) / (rx * rx) + (dy * dy) / (ry * ry) <= 1 && hash(mx + ox + dx, my + oy + dy) < 0.72) {
          p.put(mx + ox + dx, my + oy + dy, M.TREE, 0.95, -0.3)
          p.tint(mx + ox + dx, my + oy + dy, 0.92, 0.1)
        }
      }
    }
  }

  return { mat: p.mat, base: p.base, turn: p.turn, accent: p.accent, accentGlow: p.accentGlow }
}

function buildBank() {
  const b = createBankPainter()
  // Minimal corner foreground step silhouette leaving the curved flagstone lane completely open
  b.fillBottom((u) => 107.2 - smooth(18, -4, u) * 3.5 - smooth(122, 144, u) * 3.5)
  return b.bank
}

/**
 * Warm vermilion chōchin lantern pools shimmering across the curved wet flagstones at dusk, night, and rain!
 */
function drawWaterDynamic(ctx: DynamicDrawContext) {
  const { tone, spot, mat, lamp, rain } = ctx
  if (lamp < 0.2) return

  const pools: Array<[number, number, number]> = [
    [22, 92, 14],
    [38, 82, 11],
    [54, 73, 9],
    [88, 76, 10],
    [98, 88, 13],
    [112, 96, 14],
  ]
  const wetBoost = 1 + rain * 0.6
  for (const [ux, uy, rad] of pools) {
    const gx = Math.round(ux * K)
    const gy = Math.round(uy * K)
    for (let dy = -rad; dy <= rad; dy++) {
      for (let dx = -rad; dx <= rad; dx++) {
        const px = gx + dx
        const py = gy + dy
        if (px < 0 || px >= CW || py < 0 || py >= SH) continue
        if ((mat[py * CW + px] as number) !== M.NEAR) continue
        const d = Math.hypot(dx * 0.85, dy * 1.1)
        if (d > rad) continue
        const glow = Math.exp(-d / (rad * 0.45)) * 1.15 * lamp * wetBoost
        tone[py * CW + px] = clamp((tone[py * CW + px] as number) + glow, 0, 3.15)
        spot[py * CW + px] = Math.max(spot[py * CW + px] as number, glow * 0.95)
      }
    }
  }
}

export const kyotoScene: ScenePreset = {
  id: "kyoto",
  nameZh: "京都",
  nameEn: "Kyoto",
  taglineZh: "东山八坂通 · 蜿蜒石板斜街与八坂五重塔",
  taglineEn: "Yasaka-dori Winding Alley · Machiya & Pagoda",
  spot: { hex: "cf362d", nightHex: "ff6846", mode: "both" },
  shoreY: HORIZON,
  hasWater: false,
  buildLand,
  buildBank,
  drawWaterDynamic,
}
