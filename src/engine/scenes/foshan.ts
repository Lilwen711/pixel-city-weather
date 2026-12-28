import { clamp, CW, hash, K, lerp, noise, SH, smooth } from "../core"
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
 * Foshan — Real Single Vantage Point (Foshan New Town Dongping River north bank looking south):
 * Zero antique pagoda clichés — 100% unmistakable avant-garde Foshan New Town landmarks!
 * - Hero Left-Center (ux = 34..56, uy = 14..73): Fangta Tower (坊塔, 153m) — world-famous sculptural
 *   stack of 6 offset cantilevered white geometric cubes wrapped in traditional Lingnan paper-cut
 *   lattice screens! Crisp sunlit white cubes & deep overhangs by day (Slot 3); glowing warm golden
 *   & ice-cyan lanterns shining through the geometric lattice boxes at night (Slot 1 & Slot 2)!
 * - Hero Right Waterfront (ux = 70..134, uy = 49..73, completely clear of top-right temp!):
 *   Foshan Century Lotus Stadium (佛山世纪莲体育中心) — GMP's iconic giant blooming white lotus
 *   cable-membrane stadium crowning Dongping River!
 * - Photographic Foreground: Dongping River waterfront granite & warm-timber viewing terrace +
 *   lush Lingnan bougainvillea & riverside lamp post!
 */
const SHORE = 73
const FANGTA_U = 44

/**
 * Foshan Fangta Tower (佛山新城坊塔, 153m) — Iconic cantilevered stack of 6 offset white cubic
 * "building blocks" clad in perforated Lingnan wood-lattice / paper-cut geometric screens!
 */
function drawFangtaCubeTower(p: ReturnType<typeof createPainter>, centerU: number, shoreU: number) {
  const cx = Math.round(centerU * K)
  const yBase = Math.round(shoreU * K)

  // 6 dramatic offset cantilevered cubes from bottom to top: [dxCenterPx, halfW, heightPx]
  // Intentionally staggered left/right so the unmistakable "Jenga / Rubik's Cube" silhouette reads at 10px!
  const cubes: Array<[number, number, number]> = [
    [-2, 16, 20], // Ground grand lobby block
    [5, 14, 18],  // Cantilevered right
    [-6, 15, 19], // Dramatic cantilever left
    [4, 13, 18],  // Cantilevered right
    [-4, 12, 17], // Cantilevered left
    [2, 10, 16],  // Crown cube reaching uy ≈ 19!
  ]

  let curBot = yBase
  for (let b = 0; b < cubes.length; b++) {
    const [dxOff, hw, h] = cubes[b]!
    const bx = cx + dxOff
    const yTop = curBot - h

    // Crisp recessed dark shadow gap between cantilevered blocks to separate every cube cleanly!
    for (let x = bx - hw + 1; x <= bx + hw - 1; x++) {
      p.put(x, curBot - 1, M.SIDE, 0.52, 0)
    }

    for (let y = yTop; y < curBot - 1; y++) {
      for (let dx = -hw; dx <= hw; dx++) {
        const x = bx + dx
        // Left face = sunlit crisp white; right 30% = shaded 3D isometric side facet for cubic depth!
        const split = Math.round(hw * 0.42)
        const isFront = dx <= split
        const isBorder = Math.abs(dx) === hw || dx === split || y === yTop || y === curBot - 2
        // Authentic Lingnan perforated paper-cut / carved-window lattice grid on each white cube!
        const isLatticeBar = (dx + hw) % 4 === 0 || (y - yTop) % 4 === 0

        if (isBorder) {
          p.put(x, y, M.METAL, isFront ? 2.52 : 1.78, isFront ? -0.45 : 0.65)
          p.tint(x, y, isFront ? 0.88 : 0.62, y === yTop ? 0.72 : 0.35, 3) // Crisp architectural white edge
        } else if (isLatticeBar) {
          p.put(x, y, isFront ? M.WALL : M.SIDE, isFront ? 2.42 : 1.56, isFront ? -0.4 : 0.55)
          p.tint(x, y, isFront ? 0.82 : 0.55, 0.25, 3) // White perforated grid frame
        } else {
          // Perforated glowing window aperture inside the white cube lattice!
          p.put(x, y, M.GLASS, isFront ? 0.52 : 0.38)
          // Alternating warm golden & subtle cyan cube interior lantern glow at night!
          p.tint(x, y, 0.18, b % 2 === 0 ? 0.96 : 0.84, b % 2 === 0 ? 2 : 1)
        }
      }
    }

    curBot = yTop
  }

  // Slender architectural crown mast
  p.line(cx + 2, curBot - 7, cx + 2, curBot, M.METAL, 2.48, 1, 0)
  p.tint(cx + 2, curBot - 7, 0.85, 0.92, 3)
}

/**
 * Foshan Century Lotus Stadium (佛山世纪莲体育中心) — GMP's monumental blooming white lotus
 * membrane stadium along Dongping River (ux = 70..134, uy = 50..73, cleanly below top-right temp!).
 */
function drawCenturyLotusStadium(p: ReturnType<typeof createPainter>, shoreU: number) {
  const x0 = Math.round(70 * K)
  const x1 = Math.round(134 * K)
  const cx = Math.round((x0 + x1) * 0.5)
  const halfSpan = (x1 - x0) * 0.5
  const yBase = Math.round(shoreU * K)
  const yBowlRim = Math.round((shoreU - 9.5) * K)

  // 1. Dark sculpted concrete stadium concourse base hugging Dongping River
  for (let x = x0 + 6; x <= x1 - 6; x++) {
    const nf = (x - cx) / Math.max(1, halfSpan - 6)
    const archY = yBowlRim + Math.round(nf * nf * 4)
    for (let y = archY; y < yBase; y++) {
      const isCol = (x - x0) % 5 === 0
      const isGlowGap = !isCol && y >= archY + 2 && y <= yBase - 3
      if (isGlowGap) {
        p.put(x, y, M.GLASS, 0.48)
        p.tint(x, y, 0.15, 0.9, 1) // Soft ice-blue stadium bowl interior glow at night
      } else {
        p.put(x, y, M.SIDE, isCol ? 1.55 : 0.92, nf * 0.4)
      }
    }
  }

  // 2. Signature 11 dramatic upturned white tensioned "Lotus Petals" fanning symmetrically outward!
  const petalCount = 11
  for (let k = 0; k < petalCount; k++) {
    const pf = (k / (petalCount - 1)) * 2 - 1 // -1 (leftmost petal) .. +1 (rightmost petal)
    const petalCx = Math.round(cx + pf * (halfSpan - 7))
    const petalHW = Math.round(lerp(9.5, 7.2, Math.abs(pf)))
    const petalH = Math.round(lerp(22, 16, Math.abs(pf) * 0.75))
    const leanPx = Math.round(pf * 8.5) // Outer petals flare outward like an open lotus blossom!

    for (let j = 0; j < petalH; j++) {
      const vt = j / Math.max(1, petalH - 1) // 0 at pointed white lotus petal tip .. 1 at bowl base
      const y = yBowlRim + 2 - (petalH - j)
      // Pointed lotus petal silhouette: narrow pointed apex -> wide curved petal belly -> tapered root
      const wFactor = Math.sin(Math.pow(vt, 0.62) * Math.PI * 0.86)
      const hw = Math.max(1, Math.round(petalHW * wFactor))
      const rowX = petalCx + Math.round((1 - vt) * leanPx)

      for (let dx = -hw; dx <= hw; dx++) {
        const x = rowX + dx
        if (x < x0 || x > x1) continue
        const isEdge = Math.abs(dx) === hw || j <= 1
        const isRib = dx === 0
        const shade = isEdge ? 2.54 : isRib ? 2.45 : lerp(2.36, 1.64, (dx / Math.max(1, hw) + 1) * 0.5)
        p.put(x, y, M.ROOF, shade, dx / Math.max(1, hw))
        // Crisp sunlit pure white lotus petals by day; glowing softly luminous white-cyan-gold at night!
        if (isEdge || isRib) {
          p.tint(x, y, 0.92, 0.85, 3)
        } else {
          p.tint(x, y, 0.76, vt > 0.5 ? 0.65 : 0.42, vt > 0.65 ? 1 : 3)
        }
      }
    }
  }
}

function buildLand() {
  const p = createPainter()

  // 1. Modern Foshan New Town (佛山新城) restrained background skyline framing Fangta & Century Lotus
  for (const [ux, uw, topY, seed] of [
    [2, 6.5, 48, 1821],
    [10, 7.0, 44, 1822],
    [19, 6.5, 47, 1823],
    [60, 6.0, 49, 1824],
    [129, 6.5, 55, 1825],
  ]) {
    p.tower({ ux, uw, topY, baseY: SHORE, seed, toneFront: 1.7, toneSide: 1.08, winDensity: 0.56 })
  }

  // 2. Hero Left-Center: Sculptural Cantilevered Cube Tower — Fangta (坊塔)!
  drawFangtaCubeTower(p, FANGTA_U, SHORE)

  // 3. Hero Right: Blooming White Membrane Stadium — Century Lotus (世纪莲体育中心)!
  drawCenturyLotusStadium(p, SHORE)

  // Dongping River north bank lush green belt & warm riverside promenade lights
  for (let ux = 1; ux < 70; ux += 3.6) {
    p.disc(Math.round(ux * K), Math.round((SHORE - 1.8) * K), 1.4 * K, M.TREE, 0.3 + hash(ux, 7) * 0.2)
  }
  p.urect(0, SHORE - 1.2, 138, 1.2, M.WOOD, 0.65, 0)
  for (let ux = 4; ux < 135; ux += 7) {
    const x = Math.round(ux * K)
    const y = Math.round((SHORE - 1.8) * K)
    p.put(x, y, M.GLASS, 0.5)
    p.tint(x, y, 0, 0.88, 2)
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
  b.fillBottom((u) => 104.8 - smooth(46, -6, u) * 5.2 - smooth(96, 142, u) * 5.0, 2)
  return b.bank
}

/**
 * Authentic Foshan Dongping River Binjiang Park photographic foreground:
 * - Left hero framing (ux = 0..48): angled warm-timber & pale-granite waterfront viewing platform
 *   with minimalist architectural handrail + swaying riverside reeds!
 * - Right balancing framing (ux = 98..138): sculpted riverside boulders, lush Lingnan greenery
 *   dotted with restrained bougainvillea blossoms & sleek modern park bollard lamp!
 */
function buildForeground() {
  const f = createForegroundPainter()

  const shoreU = (u: number) =>
    104.7 -
    smooth(48, -6, u) * 4.8 -
    smooth(96, 142, u) * 5.2 +
    (noise(u / 11, 17) - 0.5) * 0.3
  f.fillLedge(shoreU, FG.STONE, 0.86, 0.48, 2)

  // Left angled Dongping River warm-timber waterfront deck (ux = 0..44)
  const deckEnd = Math.round(44 * K)
  for (let x = 0; x < deckEnd; x++) {
    const t = x / deckEnd
    const yt = Math.round(lerp(94.6 * K, 105.0 * K, Math.pow(t, 0.92)))
    for (let y = yt; y < SH; y++) {
      const d = y - yt
      const seam = d > 2 && (y % 4 === 0 || (x + y * 2) % 21 === 0)
      f.put(x, y, FG.WOOD, d <= 1 ? 0.9 : seam ? 0.34 : 0.66 - d * 0.015, d <= 1 ? -0.35 : -0.15)
    }
  }
  // Minimalist modern cable railing along the left timber deck
  const railEnd = Math.round(32 * K)
  for (let x = 0; x <= railEnd; x++) {
    const t = x / railEnd
    const yt = Math.round(lerp(94.6 * K, 102.2 * K, t))
    const ry = yt - Math.round(lerp(11, 6, t))
    f.put(x, ry, FG.STONE, 0.94, -0.3)
    f.put(x, ry + 1, FG.STONE, 0.58, 0.2)
    if (x % 14 === 6) f.rect(x, ry + 2, 2, Math.max(2, yt - ry - 2), FG.STONE, 0.62, -0.25)
  }

  // Right sculpted Lingnan riverside greenery & modern illuminated park bollard (ux = 104..138)
  for (const [ux, uy, r] of [
    [134, 95.5, 6.2],
    [125, 98.2, 5.4],
    [116, 101.0, 4.5],
    [131, 89.2, 4.4],
  ]) {
    const cx = Math.round(ux * K)
    const cy = Math.round(uy * K)
    const rr = r * K * 0.72
    for (let dy = -Math.ceil(rr); dy <= Math.ceil(rr); dy++) {
      for (let dx = -Math.ceil(rr); dx <= Math.ceil(rr); dx++) {
        if (dx * dx + dy * dy <= rr * rr + (noise(cx + dx, cy + dy) - 0.5) * 5 && hash(cx + dx * 3, cy + dy * 5) < 0.85) {
          f.put(cx + dx, cy + dy, FG.LEAF, clamp(0.56 - (dy / rr) * 0.26, 0.24, 0.9), dx / rr)
        }
      }
    }
  }
  // Sleek modern glowing riverfront light column at ux = 110
  const lx = Math.round(110 * K)
  const ly = Math.round(99 * K)
  f.rect(lx - 2, ly - 15, 5, 19, FG.STONE, 0.72, -0.3)
  f.rect(lx - 2, ly - 13, 5, 5, FG.ACCENT, 0.92, 0, 1.0)
  f.rect(lx - 3, ly - 16, 7, 2, FG.STONE, 0.94, -0.25)

  return { mat: f.mat, shade: f.shade, turn: f.turn, glow: f.glow }
}

/** Gentle pulsing architectural beacon atop Fangta & soft breathing lotus petals at night. */
function drawSkyDynamic(ctx: DynamicDrawContext) {
  const { tone, spot, spotSlot, H, t, night, mist } = ctx
  const glowGate = smooth(0.24, 0.85, Math.max(night, smooth(18.2, 19.2, H))) * (1 - mist * 0.35)
  if (glowGate < 0.06) return
  const pulse = 0.5 + 0.5 * Math.sin(t * 2.4)
  if (pulse > 0.35) {
    const i = Math.round(15 * K) * CW + Math.round(FANGTA_U * K) + 2
    tone[i] = Math.max(tone[i] as number, 2.7 + pulse * 0.5)
    spot[i] = Math.max(spot[i] as number, 1.55 * glowGate)
    spotSlot[i] = 3
  }
}

export const foshanScene: ScenePreset = {
  id: "foshan",
  nameZh: "佛山",
  nameEn: "Foshan",
  taglineZh: "东平河新城 · 魔方坊塔 · 世纪莲体育中心",
  taglineEn: "Dongping River · Fangta Cubes · Century Lotus",
  // Slot 1: Ice-cyan lotus & cube interior night glow; Slot 2: Warm golden Fangta lattice; Slot 3: Pure architectural white cubes & lotus petals!
  spotColors: [
    { hex: "94c8ea", nightHex: "72ddff", mode: "both" },
    { hex: "eeb95c", nightHex: "ffcf68", mode: "emissive" },
    { hex: "edf2f6", nightHex: "f4f9ff", mode: "both" },
  ],
  fgColors: {
    stone: "a8a49c",
    leaf: "4c7b54",
    wood: "966f4c",
    accent: "dfa856",
    accentNight: "ffd274",
    accentEmissive: true,
  },
  shoreY: SHORE,
  hasWater: true,
  buildLand,
  buildBank,
  buildForeground,
  drawSkyDynamic,
}
