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
 * Hong Kong — Real Single Vantage Point (Upgraded to 3-slot real building colors + Avenue of Stars
 * photographic foreground!):
 * Tsim Sha Tsui Avenue of Stars (尖沙咀星光大道) looking south across Victoria Harbour:
 * East -> West (Left -> Right): Wan Chai HKCEC gull-wing roof -> Admiralty -> I.M. Pei's Bank of
 * China Tower (ux = 41) -> Two IFC (ux = 65) -> Western Central & Victoria Peak rising on the right.
 */
const SHORE = 73

const VICTORIA_PEAK = ridge([
  -10, 58, 14, 54, 34, 49, 52, 46, 72, 42, 92, 37, 110, 39, 128, 44, 150, 50,
])

/**
 * Bank of China Tower (中银大厦, 367m) — I.M. Pei's geometric triangular prisms:
 * Cool silver-blue reflective glass curtain wall by day (Slot 1 pigment), illuminated crisp white-cyan
 * geometric X-bracing lines at night (Slot 1 night glow).
 */
function drawBOCTower(p: ReturnType<typeof createPainter>, centerU: number, baseU: number) {
  const cx = Math.round(centerU * K)
  const yBase = Math.round(baseU * K)
  const yTop = Math.round(23.5 * K)
  const ySpire = Math.round(16.5 * K)

  p.line(cx - 2, ySpire, cx - 2, yTop + 3, M.METAL, 2.38, 1, 0)
  p.line(cx + 2, ySpire + 3, cx + 2, yTop + 10, M.METAL, 2.15, 1, 0)

  for (let y = yTop; y < yBase; y++) {
    const rel = (y - yTop) / Math.max(1, yBase - yTop)
    const leftEdge = rel < 0.22 ? -4 : rel < 0.52 ? -7 : -9
    const rightEdge = rel < 0.14 ? 1 + Math.round((rel / 0.14) * 3) : rel < 0.42 ? 5 : 9

    for (let dx = leftEdge; dx <= rightEdge; dx++) {
      if (rel < 0.22 && dx > -4 + Math.round((rel / 0.22) * 8)) continue
      if (rel >= 0.22 && rel < 0.42 && dx > 4 && y < yTop + 26 + (dx - 4) * 2) continue

      const x = cx + dx
      const isEdge = dx === leftEdge || dx === rightEdge
      const diagA = (((dx + y) % 10) + 10) % 10 === 0
      const diagB = (((dx - y) % 10) + 10) % 10 === 0
      const horiz = (y - yTop) % 14 === 0
      const isTruss = diagA || diagB || horiz || dx === 0
      const isLeft = dx < 0

      if (isEdge || isTruss) {
        p.put(x, y, M.METAL, isLeft ? 2.4 : 1.78, isLeft ? -0.5 : 0.6)
        // Slot 1: BOC Tower iconic crisp silver-cyan geometric X-bracing (subtle silver day, bright neon night)
        p.tint(x, y, 0.52, isEdge || diagA || diagB ? 1.0 : 0.72, 1)
      } else {
        const win = y % 3 === 1 && hash(x * 7 + 5, y * 11) < 0.52
        p.put(
          x,
          y,
          win ? M.GLASS : isLeft ? M.WALL : M.SIDE,
          win ? 0.42 : isLeft ? 1.98 : 1.2,
          isLeft ? -0.55 : 0.65,
        )
        if (!win && isLeft) p.tint(x, y, 0.34, 0, 1)
      }
    }
  }
}

/**
 * Two International Finance Centre (国际金融中心二期, 412m) — sleek tapered silver-grey tower
 * with iconic stepped vertical crown fins (Slot 3 silver glass + Slot 2 warm golden office windows at night).
 */
function drawTwoIFC(p: ReturnType<typeof createPainter>, centerU: number, baseU: number) {
  const cx = Math.round(centerU * K)
  const yTop = Math.round(14.5 * K)
  const yBase = Math.round(baseU * K)
  const totalH = yBase - yTop

  for (let y = yTop; y < yBase; y++) {
    const t = (y - yTop) / totalH
    const halfW = t < 0.08 ? 6 : t < 0.25 ? 7 : t < 0.55 ? 8 : 9
    if (t < 0.045) {
      for (let dx = -halfW; dx <= halfW; dx += 2) {
        p.put(cx + dx, y, M.METAL, 2.4, dx < 0 ? -0.4 : 0.4)
        p.tint(cx + dx, y, 0.55, 0.85, 3)
      }
      continue
    }

    for (let dx = -halfW; dx <= halfW; dx++) {
      const x = cx + dx
      const isEdge = Math.abs(dx) === halfW
      const isRib = Math.abs(dx) % 3 === 0
      const isLeft = dx <= 1
      if (isEdge || isRib) {
        p.put(x, y, M.METAL, isLeft ? 2.3 : 1.5, isLeft ? -0.5 : 0.6)
        p.tint(x, y, isLeft ? 0.56 : 0.28, t < 0.16 ? 0.8 : 0.22, 3)
      } else if (y % 3 === 1 && hash(x * 5 + 19, y * 13) < 0.64) {
        p.put(x, y, M.GLASS, 0.45)
        p.tint(x, y, 0, 0.82, 2) // Warm golden Central office lights at night!
      } else {
        p.put(x, y, isLeft ? M.WALL : M.SIDE, isLeft ? 1.94 : 1.18, isLeft ? -0.5 : 0.6)
      }
    }
  }
}

function buildLand() {
  const p = createPainter()

  // 1. Victoria Peak (太平山) towering behind Hong Kong Island
  for (let x = 0; x < CW; x++) {
    const ux = unit(x)
    const peak = VICTORIA_PEAK(ux) + (noise(ux / 3.6, 13) - 0.5) * 2.2
    const slope = (VICTORIA_PEAK(ux + 3) - VICTORIA_PEAK(ux - 3)) / 6
    for (let y = 0; y < SHORE * K; y++) {
      const uy = unit(y)
      if (uy >= peak) {
        const d = uy - peak
        const g = (fbm(ux / 5, uy / 8) - 0.5) * 0.55
        const isHillLight = d > 3 && d < 18 && hash(x * 3, y * 5) < 0.009
        if (isHillLight) {
          p.put(x, y, M.GLASS, 0.48)
          p.tint(x, y, 0, 0.85, 2)
        } else {
          p.put(x, y, M.FAR, 1.38 + d * 0.012 + g * 0.35, clamp(slope * 1.6 + g, -1, 1))
        }
      }
    }
  }
  p.urect(88.5, 36.2, 7, 2.2, M.WALL, 1.9, 0)
  p.urect(89.5, 37.4, 5, 0.8, M.GLASS, 0.45)

  // 2. Hong Kong Island dense waterfront skyline
  const bgTowers: Array<[number, number, number, number]> = [
    [1, 6, 52, 501],
    [26, 6.5, 48, 503],
    [33, 6, 50, 504],
    [49, 6.5, 46, 505],
    [57, 6, 48, 506],
    [74, 6.5, 47, 507],
    [83, 7, 45, 508],
    [93, 6.5, 49, 509],
    [102, 7, 47, 510],
    [112, 6.5, 51, 511],
    [121, 7, 54, 512],
    [130, 6.5, 57, 513],
  ]
  for (const [ux, uw, topY, seed] of bgTowers) {
    p.tower({
      ux,
      uw,
      topY,
      baseY: SHORE,
      seed,
      toneFront: 1.72,
      toneSide: 1.08,
      winStepX: 3,
      winStepY: 3,
      winDensity: 0.62,
      crown: seed % 3 === 0 ? "stepped" : seed % 3 === 1 ? "flat" : "slope-right",
    })
  }

  // Iconic Wan Chai HKCEC gull-wing roof (clean pale silver-white roof, Slot 3)
  for (let x = Math.round(8 * K); x <= Math.round(25 * K); x++) {
    const f = (x - 8 * K) / (17 * K)
    const arch = Math.sin(f * Math.PI) * 5.2 * K + Math.sin(f * Math.PI * 2) * 1.4 * K
    const yRoof = Math.round((SHORE - 3.5) * K - arch)
    p.put(x, yRoof, M.ROOF, 2.48, 0)
    p.put(x, yRoof + 1, M.ROOF, 2.2, 0)
    p.tint(x, yRoof, 0.68, 0.5, 3)
    p.tint(x, yRoof + 1, 0.55, 0.3, 3)
    for (let y = yRoof + 2; y < SHORE * K; y++) {
      const isWin = y > yRoof + 3 && x % 3 !== 0
      p.put(x, y, isWin ? M.GLASS : M.WALL, isWin ? 0.45 : 1.75, 0)
      if (isWin) p.tint(x, y, 0, 0.72, 2)
    }
  }

  // 3. Hero Central landmarks: BOC Tower (41) & Two IFC (65)
  drawBOCTower(p, 41, SHORE)
  drawTwoIFC(p, 65, SHORE)

  // Dense harbourfront neon-lit pier strip
  p.urect(0, SHORE - 1.4, 138, 1.4, M.WOOD, 0.68, 0)
  for (let ux = 2; ux < 137; ux += 4) {
    const x = Math.round(ux * K)
    const y = Math.round((SHORE - 2) * K)
    p.put(x, y, M.GLASS, 0.52)
    p.tint(x, y, 0, 0.85, ux % 8 === 2 ? 2 : 1)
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
  b.fillBottom((u) => 104.2 - smooth(16, -4, u) * 1.4 - smooth(122, 142, u) * 1.4, 2)
  return b.bank
}

/**
 * Authentic Tsim Sha Tsui Avenue of Stars (尖沙咀星光大道) photographic foreground:
 * - Right-dominant asymmetric harbour promenade deck: angled pale-grey granite seawall & warm timber
 *   handrail with airy horizontal steel cables (ux = 74..138), classic cast-iron mooring bollard,
 *   and a tall modern-classic harbourfront twin-globe warm lamp rising cleanly at ux = 122 (clear of
 *   Two IFC & top-right temperature digits!), glowing warm golden over Victoria Harbour at night!
 * - Left balancing warm-timber promenade corner & low seawall coping (ux = 0..22).
 */
function buildForeground() {
  const f = createForegroundPainter()

  // 1. Sloping granite harbourfront deck (low center -> solid rising right terrace & left corner)
  const deckTopU = (u: number) =>
    104.2 -
    smooth(72, 138, u) * 6.8 -
    smooth(24, -6, u) * 3.0 +
    (noise(u / 14, 7) - 0.5) * 0.2
  f.fillLedge(deckTopU, FG.STONE, 0.88, 0.5, 3)

  // Warm timber promenade decking inlay along the rising right terrace (Avenue of Stars signature wood!)
  for (let x = Math.round(80 * K); x < CW; x++) {
    const yt = Math.round(deckTopU(x / K) * K)
    for (let y = yt + 3; y < SH; y++) {
      const seam = y % 4 === 0 || (x + y * 2) % 21 === 0
      f.put(x, y, FG.WOOD, seam ? 0.34 : 0.66 - (y - yt) * 0.015, -0.2)
    }
  }

  // 2. Signature Avenue of Stars warm-timber top handrail & airy thin horizontal cables (ux = 76..138)
  const railStart = Math.round(76 * K)
  for (let x = railStart; x < CW; x++) {
    const t = (x - railStart) / (CW - railStart)
    const yt = Math.round(deckTopU(x / K) * K)
    const railH = Math.round(lerp(7, 13, t))
    const ry = yt - railH
    // Warm timber top bar (Avenue of Stars handprint rail!)
    f.put(x, ry, FG.WOOD, 0.88, -0.35)
    f.put(x, ry + 1, FG.WOOD, 0.52, 0.35)
    // Ultra-thin airy steel cable wires (letting Victoria Harbour sparkles shine right through!)
    if (x % 2 === 0) {
      f.put(x, ry + Math.round(railH * 0.38), FG.STONE, 0.72, 0)
      f.put(x, ry + Math.round(railH * 0.68), FG.STONE, 0.66, 0)
    }
    if ((x - railStart) % 16 === 6) {
      for (let y = ry + 2; y < yt; y++) {
        f.put(x, y, FG.STONE, 0.64, -0.3)
        f.put(x + 1, y, FG.STONE, 0.38, 0.4)
      }
    }
  }

  // Left balancing timber-rail corner & low harbour mooring bollard (ux = 0..22)
  for (let x = 0; x < Math.round(22 * K); x++) {
    const t = 1 - x / (22 * K)
    const yt = Math.round(deckTopU(x / K) * K)
    const ry = yt - Math.round(lerp(5, 11, t))
    f.put(x, ry, FG.WOOD, 0.86, -0.3)
    f.put(x, ry + 1, FG.WOOD, 0.48, 0.3)
    if (x % 2 === 0) f.put(x, ry + Math.round((yt - ry) * 0.52), FG.STONE, 0.68, 0)
    if (x % 16 === 4) {
      for (let y = ry + 2; y < yt; y++) f.put(x, y, FG.STONE, 0.58, -0.25)
    }
  }
  // Classic Victoria Harbour cast-bronze mooring bollard tucked on the left seawall (ux = 16)
  const bx = Math.round(16 * K)
  const by = Math.round(deckTopU(16) * K)
  f.rect(bx - 3, by - 5, 7, 2, FG.WOOD, 0.74, -0.3)
  f.rect(bx - 2, by - 3, 5, 4, FG.WOOD, 0.56, -0.2)

  // 3. Tall, slender Avenue of Stars harbourfront twin-globe promenade lamp (ux = 123, uy = 60..98)
  const lx = Math.round(123 * K)
  const postBot = Math.round(deckTopU(123) * K)
  const postTop = Math.round(61 * K)
  f.rect(lx - 4, postBot - 3, 9, 4, FG.STONE, 0.74, -0.3, 0.14)
  f.rect(lx - 2, postBot - 8, 5, 5, FG.STONE, 0.62, -0.25)
  for (let y = postTop; y <= postBot - 8; y++) {
    f.put(lx - 1, y, FG.STONE, 0.74, -0.45)
    f.put(lx, y, FG.STONE, 0.56, 0)
    f.put(lx + 1, y, FG.STONE, 0.36, 0.5)
  }
  // Sleek curved harbourfront light arms & warm glowing glass globes
  for (const dir of [-1, 1]) {
    f.line(lx, postTop + 6, lx + dir * 9, postTop + 1, FG.STONE, 0.65, 1, dir * 0.3)
    const gx = lx + dir * 9
    const gy = postTop - 1
    for (let dy = -3; dy <= 3; dy++) {
      for (let dx = -3; dx <= 3; dx++) {
        const d = Math.hypot(dx, dy)
        if (d <= 3.1) {
          const isRim = d > 2.2
          f.put(gx + dx, gy + dy, isRim ? FG.STONE : FG.ACCENT, isRim ? 0.62 : 0.88, dx / 3, isRim ? 0.55 : 1.0)
        }
      }
    }
  }

  return { mat: f.mat, shade: f.shade, turn: f.turn, glow: f.glow }
}

/** Iconic Star Ferry (天星小轮) crossing Victoria Harbour between Tsim Sha Tsui and Central. */
function drawWaterDynamic(ctx: DynamicDrawContext) {
  const { tone, t, night, lamp, rain, wind, sto, waterY } = ctx
  const bx = Math.round((((110 - ((t * 1.8) % 150)) + 150) % 150 - 14) * K)
  const bob = Math.max(rain, wind) > 0.4 && Math.sin(t * 5.235) > 0 ? 1 : 0
  const by = waterY + 12 * K + bob

  const upperWhite = lerp(2.85, 1.45, Math.max(night, sto * 0.5))
  const lowerDark = lerp(0.55, 0.22, night)
  const cabinLit = lerp(0.9, 3.2, lamp)

  const put = (x: number, y: number, v: number) => {
    if (x >= 0 && x < CW && y >= waterY && y < SH) tone[y * CW + x] = v
  }

  for (let x = 10; x <= 14; x++) put(bx + x, by - 2, lowerDark)
  for (let x = 4; x <= 20; x++) put(bx + x, by - 1, upperWhite)
  for (let x = 3; x <= 21; x++) put(bx + x, by, x % 3 === 0 ? cabinLit : upperWhite * 0.85)
  for (let x = 1; x <= 23; x++) put(bx + x, by + 1, x % 3 === 1 ? cabinLit : upperWhite)
  for (let x = 0; x <= 24; x++) put(bx + x, by + 2, lowerDark)
  for (let x = 2; x <= 22; x++) put(bx + x, by + 3, lowerDark * 0.65)

  for (let j = 0; j < 3; j++) {
    for (let x = 2 + j; x <= 22 - j; x++) {
      const sway = Math.round(Math.sin(t * 5.235 + x * 0.6 + j) * 1.2)
      const rx = bx + x + sway
      const ry = by + 4 + j
      if (rx >= 0 && rx < CW && ry >= waterY && ry < SH) {
        if (lamp > 0.4 && x % 3 === 1 && j < 2) {
          tone[ry * CW + rx] = Math.max(tone[ry * CW + rx] as number, 2.45 - j * 0.4)
        } else {
          tone[ry * CW + rx] = Math.min(tone[ry * CW + rx] as number, 0.55 + j * 0.25)
        }
      }
    }
  }
}

export const hongkongScene: ScenePreset = {
  id: "hongkong",
  nameZh: "香港",
  nameEn: "Hong Kong",
  taglineZh: "尖沙咀星光大道 · 维多利亚港 · 中银与IFC",
  taglineEn: "Avenue of Stars · Victoria Harbour · BOC & IFC",
  // Slot 1: BOC Tower cool silver-cyan X-bracing; Slot 2: Harbour warm gold night lights; Slot 3: IFC2 & HKCEC crisp silver-white
  spotColors: [
    { hex: "9ecae8", nightHex: "6ee8ff", mode: "both" },
    { hex: "f0be64", nightHex: "ffcf6e", mode: "emissive" },
    { hex: "dbe6f0", nightHex: "eef7ff", mode: "both" },
  ],
  fgColors: {
    stone: "aba8a0",
    wood: "8f6a4a",
    accent: "d4aa5c",
    accentNight: "ffd57a",
    accentEmissive: true,
  },
  shoreY: SHORE,
  hasWater: true,
  buildLand,
  buildBank,
  buildForeground,
  drawWaterDynamic,
}
