import { clamp, CW, hash, K, lerp, noise, SH, smooth } from "../core"
import { createBankPainter, createPainter, type DynamicDrawContext, M, type ScenePreset } from "./types"

/**
 * Paris — Real Single Vantage Point (Right-of-center Eiffel Tower):
 * Seine Right Bank looking southwest toward Champ de Mars: Eiffel Tower rises cleanly at ux = 67
 * (just left of the temperature numeral), opening the left half to the multi-arch Seine stone
 * bridge and continuous Haussmann boulevards.
 */
const SHORE = 73
const EIFFEL_U = 67

/**
 * Eiffel Tower (埃菲尔铁塔, 330m) — signature exponential sweeping iron lattice curve,
 * open semicircular base arch, 1st & 2nd viewing decks, and top beacon spire (ux = 53).
 */
function drawEiffelTower(p: ReturnType<typeof createPainter>, centerU: number, baseU: number) {
  const cx = Math.round(centerU * K)
  const yBase = Math.round(baseU * K)
  const yDeck1 = Math.round(54.5 * K)
  const yDeck2 = Math.round(42 * K)
  const yTopDeck = Math.round(16 * K)
  const yTip = Math.round(11.5 * K)
  const totalH = yBase - yTopDeck

  // Top broadcast mast & observation cupola
  p.line(cx, yTip, cx, yTopDeck, M.METAL, 2.35, 1, 0)
  p.rect(cx - 3, yTopDeck - 1, 7, 4, M.METAL, 2.2, 0)

  // Exponential iron lattice tower body
  for (let y = yTopDeck + 3; y < yBase; y++) {
    const t = (y - yTopDeck) / totalH // 0 at top .. 1 at base
    const halfW = Math.max(2, Math.round(2.0 + Math.pow(t, 2.2) * 20.5))
    // Semicircular ornamental arch opening below Deck 1
    let innerGap = 0
    if (y > yDeck1 + 3) {
      const af = (y - (yDeck1 + 3)) / Math.max(1, yBase - (yDeck1 + 3))
      innerGap = Math.round(Math.pow(af, 0.65) * 12.5)
    } else if (y > yDeck2 + 3) {
      const midF = (y - (yDeck2 + 3)) / Math.max(1, yDeck1 - (yDeck2 + 3))
      innerGap = Math.round(midF * 3.5)
    }

    for (let dx = -halfW; dx <= halfW; dx++) {
      if (Math.abs(dx) < innerGap) continue
      const x = cx + dx
      const isOuterLeg = Math.abs(dx) >= halfW - 1
      const isInnerArchRim = innerGap > 0 && Math.abs(Math.abs(dx) - innerGap) <= 1
      const isLattice =
        (y - yTopDeck) % 6 === 0 ||
        ((dx + y) % 4 + 4) % 4 === 0 ||
        ((dx - y) % 4 + 4) % 4 === 0

      if (isOuterLeg || isInnerArchRim || isLattice) {
        const nx = dx / Math.max(1, halfW)
        const shade = lerp(2.15, 1.15, (nx + 1) * 0.5)
        // Warm golden tower illumination dots at night
        const isSparkle = (y - yTopDeck) % 5 === 0 && (isOuterLeg || isInnerArchRim)
        p.put(x, y, isSparkle ? M.GLASS : M.METAL, shade, nx * 0.7)
        // Signature Eiffel Tower warm champagne-gold illumination at dusk & night!
        p.tint(x, y, 0.25, isSparkle ? 1.0 : 0.72)
      }
    }
  }

  // First & second horizontal viewing platforms
  p.rect(cx - 17, yDeck1 - 2, 35, 5, M.METAL, 1.95, 0)
  for (let dx = -15; dx <= 15; dx += 3) {
    p.put(cx + dx, yDeck1, M.GLASS, 0.55)
    p.tint(cx + dx, yDeck1, 0.25, 1.0)
  }
  p.rect(cx - 10, yDeck2 - 2, 21, 4, M.METAL, 2.05, 0)
  for (let dx = -8; dx <= 8; dx += 3) {
    p.put(cx + dx, yDeck2, M.GLASS, 0.55)
    p.tint(cx + dx, yDeck2, 0.25, 1.0)
  }
}

/** Classic Parisian Haussmann 6-story limestone facade with mansard roof & terracotta chimneys. */
function drawHaussmannBlock(
  p: ReturnType<typeof createPainter>,
  ux: number,
  uw: number,
  topY: number,
  baseY: number,
  seed: number,
) {
  const x0 = Math.round(ux * K)
  const w = Math.round(uw * K)
  const y0 = Math.round(topY * K)
  const y1 = Math.round(baseY * K)
  const roofH = 7

  // Mansard zinc sloped roof with tiny dormer windows
  for (let j = 0; j < roofH; j++) {
    const inset = Math.round((1 - j / roofH) * 3)
    for (let x = x0 + inset; x < x0 + w - inset; x++) {
      const isDormer = j >= 3 && j <= 5 && (x - x0) % 7 === 3
      p.put(x, y0 + j, isDormer ? M.GLASS : M.ROOF, isDormer ? 0.45 : 0.72, 0)
    }
  }
  // Tiny Paris chimney pots along the roofline
  for (let x = x0 + 5; x < x0 + w - 4; x += 9) {
    p.rect(x, y0 - 3, 2, 3, M.SIDE, 1.15, 0)
  }

  // Warm cream limestone facade + tall French shuttered windows
  for (let y = y0 + roofH; y < y1; y++) {
    for (let x = x0; x < x0 + w; x++) {
      const isCornice = y === y0 + roofH || y === y0 + roofH + 8
      const isWin =
        !isCornice &&
        (y - y0 - roofH) % 5 >= 2 &&
        (y - y0 - roofH) % 5 <= 3 &&
        (x - x0) % 4 === 2 &&
        hash(x * 3 + seed, y * 5) < 0.68
      if (isWin) {
        p.put(x, y, M.GLASS, 0.44)
      } else {
        const isEdge = x === x0 || x === x0 + w - 1
        p.put(x, y, isEdge ? M.SIDE : M.WALL, isCornice ? 2.25 : isEdge ? 1.35 : 1.98, -0.25)
      }
    }
  }
}

/** Multi-arch stone bridge spanning the Seine (Pont d'Iéna / Pont Alexandre III character). */
function drawSeineBridge(p: ReturnType<typeof createPainter>, shoreU: number) {
  const deckY = Math.round((shoreU - 6.2) * K)
  const waterY = Math.round(shoreU * K)
  const arches = [14, 42, 70, 98, 126] // Arch centers in units

  for (let x = 0; x < CW; x++) {
    const ux = x / K
    // Find nearest arch opening
    let cutY = waterY + 10
    for (const ac of arches) {
      const d = Math.abs(ux - ac)
      if (d < 11.5) {
        const h = Math.sqrt(Math.max(0, 1 - (d / 11.5) ** 2)) * 4.4 * K
        cutY = Math.round(waterY - h)
        break
      }
    }
    for (let y = deckY; y < waterY; y++) {
      if (y >= cutY) continue
      const isParapet = y <= deckY + 1
      p.put(x, y, isParapet ? M.WALL : M.SIDE, isParapet ? 2.15 : 1.48, 0)
    }
  }
  // Ornate vintage bridge globe lamps on each stone pier
  for (const pierU of [28, 56, 84, 112]) {
    const px = Math.round(pierU * K)
    p.rect(px, deckY - 5, 1, 5, M.METAL, 1.3, 0)
    p.put(px, deckY - 6, M.GLASS, 0.55)
  }
}

function buildLand() {
  const p = createPainter()

  // 1. Uniform Parisian Haussmann boulevard skyline spanning the left quay & flanking right
  drawHaussmannBlock(p, 0, 18, 53, SHORE, 801)
  drawHaussmannBlock(p, 19, 18, 54.5, SHORE, 802)
  drawHaussmannBlock(p, 38, 17, 53.5, SHORE, 803)
  drawHaussmannBlock(p, 86, 19, 53, SHORE, 804)
  drawHaussmannBlock(p, 106, 17, 54.5, SHORE, 805)
  drawHaussmannBlock(p, 124, 14, 55.5, SHORE, 806)

  // Lush Champ de Mars & Seine embankment tree canopy
  for (let ux = 2; ux < 136; ux += 3.6) {
    const r = 1.9 + hash(Math.round(ux * 3), 55) * 1.4
    p.disc(Math.round(ux * K), Math.round((SHORE - 6.5) * K), r * K, M.TREE, 0.34 + hash(ux, 4) * 0.22)
  }

  // 2. Hero: Eiffel Tower soaring cleanly on the mid-right (ux = 67)
  drawEiffelTower(p, EIFFEL_U, SHORE)

  // 3. Stone arched Seine bridge in front of the quay
  drawSeineBridge(p, SHORE)

  // 4. River Seine
  p.fillWater(SHORE)

  return { mat: p.mat, base: p.base, turn: p.turn, accent: p.accent, accentGlow: p.accentGlow }
}

/** Parisian plane tree (Platanus) framing branches along the Seine stone quay. */
function drawPlaneTreeFrame(b: ReturnType<typeof createBankPainter>, side: "left" | "right") {
  const dir = side === "left" ? 1 : -1
  const tx = (side === "left" ? 5 : 133) * K
  const y0 = 104 * K
  b.line(tx, y0, tx + dir * 10, y0 - 34, 4)
  for (const [ox, oy, r] of [
    [10, -37, 11],
    [22, -33, 9],
    [3, -44, 10],
    [17, -45, 8],
  ] as Array<[number, number, number]>) {
    const cx = tx + dir * ox
    const cy = y0 + oy
    for (let dy = -r; dy <= r; dy++) {
      for (let dx = -r; dx <= r; dx++) {
        if (dx * dx + dy * dy <= r * r + (noise(cx + dx, cy + dy) - 0.5) * 14) {
          b.set(cx + dx, cy + dy)
        }
      }
    }
  }
}

function buildBank() {
  const b = createBankPainter()
  // Classic Parisian stone embankment wall along the Seine
  b.fillBottom((u) => 104.2 - smooth(24, -4, u) * 2.4 - smooth(114, 142, u) * 2.4)
  b.rect(0, Math.round(101.2 * K), CW, 3)
  drawPlaneTreeFrame(b, "left")
  drawPlaneTreeFrame(b, "right")
  return b.bank
}

/**
 * Iconic Eiffel Tower rotating lighthouse searchlight beam sweeping across the Paris night sky!
 */
function drawSkyDynamic(ctx: DynamicDrawContext) {
  const { tone, mat, lamp, t, waterY } = ctx
  if (lamp < 0.35) return

  const cx = Math.round(EIFFEL_U * K)
  const cy = Math.round(14.5 * K)
  // Top lighthouse beacon
  tone[cy * CW + cx] = 3.2
  tone[cy * CW + cx - 1] = 2.8
  tone[cy * CW + cx + 1] = 2.8

  // Gently sweeping dual opposite light beams across the night sky
  const angle = Math.sin(t * 0.55) * 0.42
  for (const dir of [-1, 1]) {
    const vx = Math.cos(angle) * dir
    const vy = Math.sin(angle) * dir * 0.35 - 0.08
    for (let dist = 4; dist < 56; dist++) {
      const bx = cx + vx * dist
      const by = cy + vy * dist
      const halfSpread = 0.6 + dist * 0.06
      for (let s = -Math.ceil(halfSpread); s <= Math.ceil(halfSpread); s++) {
        const px = Math.round(bx)
        const py = Math.round(by + s)
        if (px < 0 || px >= CW || py < 0 || py >= waterY) continue
        if ((mat[py * CW + px] as number) !== M.SKY) continue
        const falloff = (1 - dist / 58) * (1 - Math.abs(s) / (halfSpread + 0.8))
        tone[py * CW + px] = clamp((tone[py * CW + px] as number) + falloff * 0.85 * lamp, 0, 3.1)
        ctx.spot[py * CW + px] = Math.max(ctx.spot[py * CW + px] as number, falloff * 1.35 * lamp)
      }
    }
  }
}

/** Classic glass-roofed Bateaux Mouches sightseeing boat cruising the Seine. */
function drawWaterDynamic(ctx: DynamicDrawContext) {
  const { tone, t, night, lamp, rain, wind, sto, waterY } = ctx
  const bx = Math.round(((92 - ((t * 1.6) % 156)) + 156) % 156 - 18) * K
  const bob = Math.max(rain, wind) > 0.4 && Math.sin(t * 5.2) > 0 ? 1 : 0
  const by = waterY + 12 * K + bob

  const deck = lerp(2.6, 1.3, Math.max(night, sto * 0.5))
  const hull = lerp(0.55, 0.22, night)
  const glass = lerp(1.1, 3.2, lamp)

  const put = (x: number, y: number, v: number) => {
    if (x >= 0 && x < CW && y >= waterY && y < SH) tone[y * CW + x] = v
  }
  // Sleek long low-profile glass sightseeing boat
  for (let x = 4; x < 30; x++) put(bx + x, by, deck)
  for (let x = 2; x < 32; x++) put(bx + x, by + 1, x % 2 === 0 ? glass : deck * 0.8)
  for (let x = 1; x < 33; x++) put(bx + x, by + 2, hull)

  for (let j = 0; j < 3; j++) {
    for (let x = 3 + j; x < 31 - j; x++) {
      const sway = Math.round(Math.sin(t * 5.2 + x * 0.55 + j) * 1.2)
      const rx = bx + x + sway
      const ry = by + 3 + j
      if (rx >= 0 && rx < CW && ry >= waterY && ry < SH) {
        if (lamp > 0.4 && x % 2 === 0 && j < 2) {
          tone[ry * CW + rx] = Math.max(tone[ry * CW + rx] as number, 2.5 - j * 0.45)
        } else {
          tone[ry * CW + rx] = Math.min(tone[ry * CW + rx] as number, 0.55 + j * 0.25)
        }
      }
    }
  }
}

export const parisScene: ScenePreset = {
  id: "paris",
  nameZh: "巴黎",
  nameEn: "Paris",
  taglineZh: "塞纳河畔 · 埃菲尔铁塔 · 奥斯曼街区",
  taglineEn: "River Seine · Eiffel Tower · Haussmann Quays",
  spot: { hex: "d89f3c", nightHex: "ffd06b", mode: "emissive" },
  shoreY: SHORE,
  hasWater: true,
  buildLand,
  buildBank,
  drawSkyDynamic,
  drawWaterDynamic,
}
