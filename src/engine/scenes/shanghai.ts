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
 * Shanghai — Real Single Vantage Point:
 * The Bund waterfront promenade (外滩亲水平台) looking east across the Huangpu River toward
 * Lujiazui: Oriental Pearl Tower (left), Jin Mao Tower, Shanghai Tower (center hero),
 * Shanghai World Financial Center with its true sky-piercing aperture, and Pudong south cluster.
 */
const SHORE = 73

/**
 * Oriental Pearl Radio & TV Tower (东方明珠塔, 468m) — authentic multi-material spheres:
 * NOT flat solid magenta balls! Real spheres combine silver-grey steel space-frame lattice,
 * muted metallic rose-pink cladding panels, silver top/bottom structural caps, sky-reflecting
 * glass curtain panes, and a dark/transparent mid-equator observation glass ring (illuminated at night).
 */
function drawOrientalPearl(p: ReturnType<typeof createPainter>, centerU: number, baseU: number) {
  const cx = Math.round(centerU * K)
  const yBase = Math.round(baseU * K)
  const yLowerSphere = Math.round(52 * K)
  const yUpperSphere = Math.round(34 * K)
  const ySpacePod = Math.round(25.2 * K)
  const yTip = Math.round(15.5 * K)

  // Three diagonal tripod concrete/steel legs anchoring the lower sphere
  p.line(cx - 11, yBase, cx - 4, yLowerSphere + 4, M.METAL, 1.92, 2, -0.5)
  p.line(cx + 11, yBase, cx + 4, yLowerSphere + 4, M.METAL, 1.38, 2, 0.6)
  // Three central vertical concrete shafts connecting base -> lower sphere -> upper sphere
  p.line(cx - 4, yBase, cx - 3, yUpperSphere, M.WALL, 1.98, 2, -0.5)
  p.line(cx, yBase, cx, ySpacePod, M.METAL, 1.68, 2, 0)
  p.line(cx + 4, yBase, cx + 3, yUpperSphere, M.SIDE, 1.25, 2, 0.6)

  // Pedestal base hall & minor exhibition spheres (silver-grey architectural concrete)
  p.disc(cx - 8, yBase - 4, 2.3, M.WALL, 1.78, -0.3)
  p.disc(cx + 8, yBase - 4, 2.3, M.SIDE, 1.22, 0.4)
  p.rect(cx - 10, yBase - 3, 21, 3, M.SIDE, 1.08, 0)

  // Helper rendering an authentic multi-material Pearl sphere (silver lattice + sky glass + muted rose panels)
  const drawPearlSphere = (cy: number, radius: number, equatorHalfH: number) => {
    const rInt = Math.ceil(radius)
    for (let dy = -rInt; dy <= rInt; dy++) {
      for (let dx = -rInt; dx <= rInt; dx++) {
        const d = Math.hypot(dx, dy)
        if (d > radius) continue
        const nx = dx / radius
        const ny = dy / radius
        const x = cx + dx
        const y = cy + dy

        // 1. Silver-grey structural cap rings at north & south poles (no pink!)
        const isPoleCap = Math.abs(ny) >= 0.72
        // 2. Transparent glass observation equator band wrapping the center of the sphere
        const isEquatorGlass = Math.abs(dy) <= equatorHalfH && Math.abs(dx) < radius - 0.6
        // 3. Diagonal silver steel space-frame mesh across the sphere surface
        const isLattice =
          ((dx + dy + 24) % 3 === 0 && (dx - dy + 24) % 2 === 0) ||
          Math.abs(d - (radius - 0.4)) < 0.55
        // 4. Specular sky-reflecting glass highlight pane on upper-left sunlit side (pure silver/sky!)
        const isSkyReflect = nx > -0.68 && nx < -0.08 && ny > -0.66 && ny < -0.16 && !isEquatorGlass

        if (isPoleCap) {
          p.put(x, y, M.METAL, lerp(2.35, 1.25, (nx + 1) * 0.5), nx * 0.8)
        } else if (isEquatorGlass) {
          // Dark sky-reflecting observation deck windows by day, glowing rose/warm ring at night
          const mullion = (dx + rInt) % 2 === 0
          if (mullion) {
            p.put(x, y, M.GLASS, 0.45)
            p.tint(x, y, 0, 0.96, 1) // Night-only glowing observation window ring!
          } else {
            p.put(x, y, M.METAL, lerp(2.1, 1.15, (nx + 1) * 0.5), nx * 0.6)
          }
        } else if (isSkyReflect) {
          // Pure bright sky-blue/silver mirror reflection on the glass curtain wall (breaks solid pink!)
          p.put(x, y, M.WALL, 2.48, -0.5)
          p.tint(x, y, 0.5, 0.25, 3) // Slot 3 cool silver-blue sky reflection
        } else if (isLattice) {
          // Crisp silver-grey steel mesh lines dividing the rose cladding panels
          p.put(x, y, M.METAL, lerp(2.25, 1.15, (nx + 1) * 0.5), nx * 0.75)
          // Only light up the lattice softly at night
          if (Math.abs(ny) < 0.45) p.tint(x, y, 0, 0.52, 1)
        } else {
          // Muted metallic rose-pink cladding panels (gentle daylight pigment + elegant night glow)
          const shade = lerp(2.25, 1.02, (nx + 1) * 0.5) - Math.abs(ny) * 0.18
          p.put(x, y, nx < 0.2 ? M.WALL : M.SIDE, shade, nx * 0.9)
          // Restrained daytime rose strength (0.58..0.72) so it harmonizes naturally with the print!
          const pig = nx < 0.35 ? 0.68 : 0.48
          const glow = Math.abs(ny) < 0.52 ? 0.72 : 0.42
          p.tint(x, y, pig, glow, 1)
        }
      }
    }
  }

  // Lower main sphere (r = 7.4) & Upper observation sphere (r = 5.4)
  drawPearlSphere(yLowerSphere, 7.4, 1)
  drawPearlSphere(yUpperSphere, 5.4, 0)

  // Top Space Capsule small sphere (mostly silver glass with subtle rose band) + slender broadcast mast
  p.disc(cx, ySpacePod, 2.2, M.METAL, 2.18, -0.2)
  p.put(cx, ySpacePod, M.GLASS, 0.5)
  p.tint(cx, ySpacePod, 0.45, 0.88, 1)
  p.line(cx, yTip, cx, ySpacePod - 2, M.METAL, 2.38, 1, 0)
}

/**
 * Jin Mao Tower (金茂大厦, 420.5m) — classic pagoda-inspired stepped setbacks & pinnacle spire,
 * situated between Oriental Pearl and Shanghai Tower from The Bund (ux = 45.5).
 */
function drawJinMao(p: ReturnType<typeof createPainter>, centerU: number, baseU: number) {
  const cx = Math.round(centerU * K)
  const tiers: Array<[number, number, number]> = [
    [60, baseU, 7],
    [49, 60, 6],
    [40, 49, 5],
    [33.5, 40, 4],
    [29, 33.5, 3],
    [26.5, 29, 2],
  ]

  for (const [tU, bU, hw] of tiers) {
    const y0 = Math.round(tU * K)
    const y1 = Math.round(bU * K)
    for (let y = y0; y < y1; y++) {
      for (let dx = -hw; dx <= hw; dx++) {
        const x = cx + dx
        const isEdge = Math.abs(dx) === hw
        const isCenterRib = dx === 0
        const isLeft = dx < 0
        if (y === y0) {
          p.put(x, y, M.ROOF, 1.65, 0)
        } else if (isEdge || isCenterRib) {
          p.put(x, y, M.METAL, isLeft ? 2.15 : 1.5, isLeft ? -0.45 : 0.55)
          // Jin Mao Tower warm champagne-gold illuminated pagoda crown at night (Slot 2)
          if (tU <= 40) p.tint(x, y, 0.15, 0.88, 2)
        } else if (y % 3 === 1 && hash(x * 5 + 3, y * 11) < 0.58) {
          p.put(x, y, M.GLASS, 0.42)
          if (tU <= 40) p.tint(x, y, 0, 0.75, 2)
        } else {
          p.put(x, y, isLeft ? M.WALL : M.SIDE, isLeft ? 1.88 : 1.18, isLeft ? -0.55 : 0.65)
        }
      }
    }
  }
  p.line(cx, Math.round(22.5 * K), cx, Math.round(26.5 * K), M.METAL, 2.3, 1, 0)
}

/**
 * Shanghai Tower (上海中心大厦, 632m) — China's tallest building in the golden central sky gap.
 * Signature tapering silhouette with a sweeping helical facade ridge & curved diagonal crown.
 */
function drawShanghaiTower(p: ReturnType<typeof createPainter>, centerU: number, baseU: number) {
  const cx = Math.round(centerU * K)
  const yTop = Math.round(12.5 * K)
  const yBase = Math.round(baseU * K)
  const totalH = yBase - yTop

  for (let y = yTop; y < yBase; y++) {
    const t = (y - yTop) / totalH
    const halfW = Math.round(lerp(5.2, 10.6, Math.pow(t, 0.68)))
    const crownSlope = t < 0.08 ? 1 - t / 0.08 : 0
    const spineFrac = Math.sin(t * Math.PI * 1.15 - 0.55) * 0.72
    const spineDx = Math.round(spineFrac * halfW)
    const isZoneBand = Math.abs((t * 8) % 1) < 0.032

    for (let dx = -halfW; dx <= halfW; dx++) {
      if (crownSlope > 0 && dx > halfW * (1 - crownSlope * 1.65)) continue

      const x = cx + dx
      const nx = dx / Math.max(1, halfW)
      const isEdge = Math.abs(dx) === halfW
      const isSpine = Math.abs(dx - spineDx) <= 0
      const onLitSide = dx < spineDx

      if (t < 0.015) {
        p.put(x, y, M.ROOF, 2.1, 0)
      } else if (isEdge || isSpine) {
        p.put(x, y, M.METAL, onLitSide ? 2.42 : 1.72, nx)
        p.tint(x, y, 0.55, t < 0.18 ? 0.78 : 0.25, 3)
      } else if (isZoneBand) {
        p.put(x, y, hash(x, y) < 0.35 ? M.GLASS : M.SIDE, 0.92, nx * 0.4)
        p.tint(x, y, 0.25, 0.65, 3)
      } else {
        const isWinRow = y % 3 === 1
        const winProb = lerp(0.32, 0.6, smooth(0.06, 0.9, t))
        if (isWinRow && hash(x * 7 + 41, y * 13 + 3) < winProb) {
          p.put(x, y, M.GLASS, 0.44)
          p.tint(x, y, 0, 0.55, 2)
        } else {
          const baseShade = onLitSide ? lerp(2.22, 1.72, (nx + 1) * 0.5) : lerp(1.42, 0.96, (nx + 1) * 0.5)
          p.put(x, y, onLitSide ? M.WALL : M.SIDE, baseShade, onLitSide ? -0.62 : 0.68)
          if (onLitSide) p.tint(x, y, 0.42, 0, 3)
        }
      }
    }
  }
}

/**
 * Shanghai World Financial Center (上海环球金融中心, 492m) — iconic chiselled trapezoid tower
 * with its true open-air sky aperture near the crown.
 */
function drawSWFC(p: ReturnType<typeof createPainter>, centerU: number, baseU: number) {
  const cx = Math.round(centerU * K)
  const yTop = Math.round(21.5 * K)
  const yBase = Math.round(baseU * K)
  const totalH = yBase - yTop

  const holeTop = Math.round(24.2 * K)
  const holeBot = Math.round(31.2 * K)

  for (let y = yTop; y < yBase; y++) {
    const t = (y - yTop) / totalH
    const halfW = Math.round(lerp(6.4, 8.6, t))
    const bevelX = Math.round(lerp(halfW * 0.55, -halfW * 0.25, t))

    const inHoleY = y >= holeTop && y <= holeBot
    const holeHalfW = inHoleY
      ? Math.round(lerp(3.6, 2.5, (y - holeTop) / Math.max(1, holeBot - holeTop)))
      : -1

    for (let dx = -halfW; dx <= halfW; dx++) {
      if (inHoleY && Math.abs(dx) <= holeHalfW) continue

      const x = cx + dx
      const isEdge = Math.abs(dx) === halfW
      const isHoleRim =
        (inHoleY && Math.abs(dx) === holeHalfW + 1) ||
        ((y === holeTop - 1 || y === holeBot + 1) && Math.abs(dx) <= 4)
      const isFront = dx < bevelX

      if (y <= yTop + 1) {
        p.put(x, y, M.ROOF, 1.85, 0)
      } else if (isEdge || isHoleRim) {
        p.put(x, y, M.METAL, isHoleRim ? 2.3 : isFront ? 2.1 : 1.35, isFront ? -0.45 : 0.6)
        if (isHoleRim) p.tint(x, y, 0.45, 0.96, 3)
      } else if (!inHoleY && y % 3 === 1 && hash(x * 11 + 17, y * 7) < 0.56) {
        p.put(x, y, M.GLASS, 0.42)
      } else {
        p.put(x, y, isFront ? M.WALL : M.SIDE, isFront ? 1.98 : 1.18, isFront ? -0.58 : 0.66)
      }
    }
  }
}

function buildLand() {
  const p = createPainter()

  // 1. Background Lujiazui mid-rise skyline (lower contrast depth layer)
  const bgTowers: Array<[number, number, number, number]> = [
    [2, 5.5, 49, 301],
    [9, 6.5, 45, 302],
    [17, 6, 48, 303],
    [35, 6, 46, 304],
    [43, 6.5, 47, 305],
    [76, 6.5, 48, 306],
    [85, 6, 51, 307],
    [95, 6.5, 49, 308],
    [106, 6.5, 53, 309],
    [117, 6, 56, 310],
    [127, 6.5, 59, 311],
  ]
  for (const [ux, uw, topY, seed] of bgTowers) {
    p.tower({
      ux,
      uw,
      topY,
      baseY: SHORE,
      seed,
      toneFront: 1.42,
      toneSide: 0.96,
      winStepX: 3,
      winStepY: 4,
      winDensity: 0.42,
    })
  }

  // 2. Foreground Lujiazui waterfront corporate buildings (Bank of China, Aurora, HSBC, Citigroup, IFC)
  p.tower({ ux: 0.5, uw: 6, topY: 47, baseY: SHORE, seed: 321, crown: "flat", winDensity: 0.52 })
  p.tower({ ux: 7.5, uw: 6.5, topY: 43, baseY: SHORE, seed: 322, crown: "slope-right", winDensity: 0.58 })
  p.tower({ ux: 15, uw: 6, topY: 46, baseY: SHORE, seed: 323, crown: "stepped", winDensity: 0.55 })
  p.tower({ ux: 38.5, uw: 6, topY: 50, baseY: SHORE, seed: 324, crown: "flat", winDensity: 0.6 })
  p.tower({ ux: 79, uw: 6.5, topY: 47, baseY: SHORE, seed: 325, crown: "flat", winDensity: 0.62 })
  p.tower({ ux: 87.5, uw: 6.5, topY: 45, baseY: SHORE, seed: 326, crown: "stepped", winDensity: 0.6 })
  p.tower({ ux: 96, uw: 6, topY: 52, baseY: SHORE, seed: 327, crown: "slope-left", winDensity: 0.52 })
  p.tower({ ux: 104, uw: 6.5, topY: 54, baseY: SHORE, seed: 328, crown: "flat", winDensity: 0.48 })
  p.tower({ ux: 112.5, uw: 6, topY: 57, baseY: SHORE, seed: 329, crown: "flat", winDensity: 0.44 })
  p.tower({ ux: 121, uw: 6.5, topY: 60, baseY: SHORE, seed: 330, crown: "flat", winDensity: 0.4 })
  p.tower({ ux: 129.5, uw: 6.5, topY: 63, baseY: SHORE, seed: 331, crown: "flat", winDensity: 0.36 })

  // 3. The iconic Lujiazui Quartet from The Bund (true north-to-south order, left-to-right!)
  drawOrientalPearl(p, 27, SHORE)
  drawJinMao(p, 52.5, SHORE)
  drawShanghaiTower(p, 60.5, SHORE)
  drawSWFC(p, 71.5, SHORE)

  // 4. Pudong Riverside Avenue (滨江大道) greenery & warm riverfront light strip
  for (let ux = 1; ux < 137; ux += 3.4) {
    const r = 1.2 + hash(Math.round(ux * 3), 71) * 1.0
    p.disc(Math.round(ux * K), Math.round((SHORE - 1.8) * K), r * K, M.TREE, 0.28 + hash(ux, 9) * 0.2)
  }
  p.urect(0, SHORE - 1.2, 138, 1.2, M.WOOD, 0.68, 0)
  for (let ux = 2; ux < 136; ux += 5) {
    p.put(Math.round(ux * K), Math.round((SHORE - 1.8) * K), M.GLASS, 0.46)
  }

  // 5. Broad Huangpu River water surface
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
    (u) => 104.8 - smooth(18, -6, u) * 0.8 - smooth(120, 144, u) * 0.8 + (noise(u / 14, 9) - 0.5) * 0.22,
    3,
  )
  return b.bank
}

/**
 * Authentic Bund Waterfront Promenade photographic foreground (Asymmetric L-frame depth!):
 * - Sweeping perspective-angled Bund warm-grey granite floodwall (low on the left, rising solidly
 *   into a grand terrace on the right) topped by airy openwork vintage wrought-iron balustrade
 *   sections (ux = 82..138 & far-left accent) that let the Huangpu River sparkle cleanly through!
 * - Stately bottom-right Art Deco carved granite pier (ux = 108..129, uy = 89..108) crowned by an
 *   iconic tall, slender Bund antique bronze twin-arm European streetlamp rising to uy ≈ 57 (well
 *   clear of Lujiazui trio & top-right temperature digits!), glowing warm amber at dusk & night!
 */
function buildForeground() {
  const f = createForegroundPainter()

  // 1. Perspective-sloping Bund warm-grey granite floodwall (low left -> substantial right terrace)
  const wallTopU = (u: number) =>
    104.2 -
    smooth(72, 138, u) * 7.8 -
    smooth(20, -6, u) * 2.2 +
    (noise(u / 16, 9) - 0.5) * 0.18
  f.fillLedge(wallTopU, FG.STONE, 0.9, 0.52, 3)

  // Crisp carved granite ashlar seams along the sweeping floodwall
  for (let x = 10; x < CW - 4; x += 20) {
    const yt = Math.round(wallTopU(x / K) * K)
    for (let dy = 3; dy < 12 && yt + dy < SH; dy++) {
      f.put(x, yt + dy, FG.STONE, 0.32, 0)
    }
    if (yt + 7 < SH) {
      for (let dx = 1; dx < 20 && x + dx < CW; dx++) {
        f.put(x + dx, yt + 7, FG.STONE, 0.36, 0)
      }
    }
  }

  // 2. Airy vintage Bund openwork bronze/iron balustrade on the rising right terrace (ux = 78..138)
  // Leaves >75% open air so the river ripples shine clearly through!
  const railStart = Math.round(78 * K)
  for (let x = railStart; x < CW; x++) {
    const yt = Math.round(wallTopU(x / K) * K)
    const railH = Math.round(lerp(5, 11, clamp((x - railStart) / (CW - railStart), 0, 1)))
    const ry = yt - railH
    // Slender bronze top rail & lower bar
    f.put(x, ry, FG.WOOD, 0.72, -0.3)
    f.put(x, ry + 1, FG.WOOD, 0.42, 0.4)
    f.put(x, yt - 2, FG.WOOD, 0.52, 0)
    // Open spaced balusters + subtle Art Deco diamond scroll at midpoint
    const rel = x - railStart
    if (rel % 7 === 0) {
      for (let y = ry + 2; y < yt - 2; y++) f.put(x, y, FG.WOOD, 0.54, -0.2)
    } else if (rel % 7 === 3 && railH >= 8) {
      const my = Math.round((ry + yt) * 0.5)
      f.put(x, my - 1, FG.WOOD, 0.62, 0)
      f.put(x, my + 1, FG.WOOD, 0.48, 0)
    }
  }
  // Small matching vintage iron rail lip on the extreme far-left corner (ux = 0..16)
  for (let x = 0; x < Math.round(16 * K); x++) {
    const yt = Math.round(wallTopU(x / K) * K)
    const ry = yt - Math.round(lerp(7, 3, x / (16 * K)))
    f.put(x, ry, FG.WOOD, 0.65, -0.3)
    if (x % 7 === 2) {
      for (let y = ry + 1; y < yt; y++) f.put(x, y, FG.WOOD, 0.46, -0.2)
    }
  }

  // 3. Stately Bund Art Deco carved granite pier (外滩花岗岩厚柱墩, ux = 109..128, uy = 89..108)
  const pierX0 = Math.round(109 * K)
  const pierW = Math.round(18 * K) // 36px monumental granite pier
  const pierTopY = Math.round(89.5 * K)
  const sideSplit = pierX0 + Math.round(pierW * 0.66)

  // Tiered overhanging granite cornice cap
  for (let x = pierX0 - 3; x <= pierX0 + pierW + 2; x++) {
    const isFront = x < sideSplit
    f.put(x, pierTopY - 3, FG.STONE, isFront ? 0.96 : 0.72, isFront ? -0.4 : 0.5, 0.25)
    f.put(x, pierTopY - 2, FG.STONE, isFront ? 0.9 : 0.62, isFront ? -0.35 : 0.55, 0.2)
    f.put(x, pierTopY - 1, FG.STONE, isFront ? 0.76 : 0.48, isFront ? -0.3 : 0.55, 0.14)
    f.put(x, pierTopY, FG.STONE, isFront ? 0.36 : 0.22, 0)
  }
  // Main granite pier shaft with Art Deco recessed framed panel & gentle warm lamplight spill
  for (let y = pierTopY + 1; y < SH; y++) {
    const nearTop = clamp(1 - (y - pierTopY) / 22, 0, 1)
    for (let x = pierX0; x < pierX0 + pierW; x++) {
      const isFront = x < sideSplit
      const isEdge = x === pierX0 || x === sideSplit || x === pierX0 + pierW - 1
      const inPanel = isFront && x >= pierX0 + 5 && x <= sideSplit - 5 && y >= pierTopY + 5 && y <= pierTopY + 24
      const panelBorder =
        isFront &&
        ((x === pierX0 + 4 || x === sideSplit - 4) && y >= pierTopY + 4 && y <= pierTopY + 25)
      const tex = (noise(x * 0.28, y * 0.28) - 0.5) * 0.1
      let s = isFront ? 0.76 : 0.42
      if (inPanel) s -= 0.18
      if (panelBorder) s += 0.1
      if (isEdge) s += isFront ? 0.14 : -0.1
      f.put(x, y, FG.STONE, s + tex, isFront ? -0.58 : 0.68, nearTop * (isFront ? 0.22 : 0.1))
    }
  }

  // 4. Iconic tall, slender Bund antique bronze TWIN-ARM European streetlamp (ux = 118, uy = 57..89)!
  // Stands cleanly in front of lower right Pudong buildings, well below the top-right temperature numeral!
  const lx = pierX0 + Math.round(pierW * 0.48)
  const postBot = pierTopY - 4
  const postTop = Math.round(58.5 * K)

  // Molded antique bronze pedestal base & tapered fluted lamp column
  f.rect(lx - 5, postBot - 2, 11, 3, FG.WOOD, 0.56, -0.3)
  f.rect(lx - 3, postBot - 6, 7, 4, FG.WOOD, 0.68, -0.35)
  f.rect(lx - 2, postBot - 11, 5, 5, FG.WOOD, 0.62, -0.3)
  for (let y = postTop; y <= postBot - 11; y++) {
    const isRing = (postBot - y) % 14 === 0
    const hw = isRing ? 2 : 1
    for (let dx = -hw; dx <= hw; dx++) {
      f.put(lx + dx, y, FG.WOOD, dx < 0 ? 0.72 : dx === 0 ? 0.58 : 0.38, dx * 0.5)
    }
  }
  // Ornate center finial spearhead at top of lamp post
  f.rect(lx - 2, postTop - 2, 5, 2, FG.WOOD, 0.7, -0.2)
  f.line(lx, postTop - 6, lx, postTop - 2, FG.WOOD, 0.78, 1, 0)

  // Twin graceful scrolling bronze arms branching left & right to twin glowing Bund lantern globes!
  const armBaseY = postTop + 9
  for (const dir of [-1, 1]) {
    // Graceful S-curve scroll arm
    for (let s = 1; s <= 11; s++) {
      const frac = s / 11
      const ax = lx + dir * s
      const ay = Math.round(armBaseY - Math.sin(frac * Math.PI * 0.85) * 4.5)
      f.put(ax, ay, FG.WOOD, 0.64, dir * 0.3)
      if (s < 7) f.put(ax, ay + 1, FG.WOOD, 0.42, dir * 0.3)
    }
    // Delicate lower scroll brace curl
    f.line(lx + dir * 2, armBaseY + 4, lx + dir * 7, armBaseY - 1, FG.WOOD, 0.48, 1, dir * 0.2)

    // Classic Bund warm amber glass lantern globe + antique bronze cap!
    const gx = lx + dir * 11
    const gy = armBaseY - 4
    f.rect(gx - 2, gy + 4, 5, 1, FG.WOOD, 0.56, 0)
    for (let dy = -3; dy <= 3; dy++) {
      for (let dx = -3; dx <= 3; dx++) {
        const d = Math.hypot(dx, dy)
        if (d <= 3.2) {
          const isRim = d > 2.3
          f.put(
            gx + dx,
            gy + dy,
            isRim ? FG.WOOD : FG.ACCENT,
            isRim ? 0.58 : 0.86,
            dx / 3,
            isRim ? 0.55 : 1.0,
          )
        }
      }
    }
    // Petite bronze lantern hood & finial
    f.rect(gx - 3, gy - 4, 7, 1, FG.WOOD, 0.54, 0)
    f.rect(gx - 1, gy - 6, 3, 2, FG.WOOD, 0.72, -0.2)
    f.put(gx, gy - 7, FG.WOOD, 0.8, 0)
  }

  return { mat: f.mat, shade: f.shade, turn: f.turn, glow: f.glow }
}

/** Pulsing aviation beacons on Oriental Pearl & Shanghai Tower + gentle sphere night shimmer. */
function drawSkyDynamic(ctx: DynamicDrawContext) {
  const { tone, spot, spotSlot, H, t, night, mist } = ctx
  const glowGate = smooth(0.28, 0.85, Math.max(night, smooth(18.2, 19.3, H))) * (1 - mist * 0.4)
  if (glowGate < 0.08) return

  const beacons: Array<[number, number, number, number]> = [
    [27, 15.5, 0, 1], // Oriental Pearl needle tip (soft rose)
    [60.5, 12.2, 1.4, 3], // Shanghai Tower apex (cool silver-blue)
    [71.5, 21.0, 2.3, 3], // SWFC rooftop (cool white)
  ]
  for (const [ux, uy, ph, slot] of beacons) {
    const pulse = 0.5 + 0.5 * Math.sin(t * 2.8 + ph)
    if (pulse > 0.35) {
      const cx = Math.round(ux * K)
      const cy = Math.round(uy * K)
      const g = 2.55 + pulse * 0.65
      tone[cy * CW + cx] = Math.max(tone[cy * CW + cx] as number, g)
      spot[cy * CW + cx] = Math.max(spot[cy * CW + cx] as number, 1.5 * glowGate)
      spotSlot[cy * CW + cx] = slot
      if (cx > 0) tone[cy * CW + cx - 1] = Math.max(tone[cy * CW + cx - 1] as number, g - 0.5)
      if (cx + 1 < CW) tone[cy * CW + cx + 1] = Math.max(tone[cy * CW + cx + 1] as number, g - 0.5)
    }
  }
}

/** Huangpu River night sightseeing cruise boat gliding across the water with warm cabin lights. */
function drawWaterDynamic(ctx: DynamicDrawContext) {
  const { tone, t, night, lamp, rain, wind, sto, waterY } = ctx
  const bx = Math.round(((18 + t * 2.3) % 156 - 18) * K)
  const bob = Math.max(rain, wind) > 0.4 && Math.sin(t * 5.235) > 0 ? 1 : 0
  const by = waterY + 11 * K + bob

  const deck = lerp(2.75, 1.4, Math.max(night, sto * 0.55))
  const hull = lerp(0.55, 0.22, night)
  const win = lerp(0.9, 3.2, lamp)

  const put = (x: number, y: number, v: number) => {
    if (x >= 0 && x < CW && y >= waterY && y < SH) tone[y * CW + x] = v
  }

  for (let x = 6; x < 24; x++) put(bx + x, by, deck)
  for (let x = 4; x < 26; x++) put(bx + x, by + 1, x % 3 === 0 ? win : deck * 0.85)
  for (let x = 2; x < 28; x++) put(bx + x, by + 2, x % 3 === 1 ? win : deck)
  for (let x = 1; x < 29; x++) put(bx + x, by + 3, hull)
  for (let x = 3; x < 27; x++) put(bx + x, by + 4, hull * 0.6)

  for (let j = 0; j < 3; j++) {
    for (let x = 3 + j; x < 27 - j; x++) {
      const sway = Math.round(Math.sin(t * 5.235 + x * 0.55 + j) * 1.2)
      const rx = bx + x + sway
      const ry = by + 5 + j
      if (rx >= 0 && rx < CW && ry >= waterY && ry < SH) {
        if (lamp > 0.4 && x % 3 === 1 && j < 2) {
          tone[ry * CW + rx] = Math.max(tone[ry * CW + rx] as number, 2.5 - j * 0.45)
        } else if (j < 2 || x % 3) {
          tone[ry * CW + rx] = Math.min(tone[ry * CW + rx] as number, 0.55 + j * 0.25)
        }
      }
    }
  }
}

export const shanghaiScene: ScenePreset = {
  id: "shanghai",
  nameZh: "上海",
  nameEn: "Shanghai",
  taglineZh: "外滩亲水平台 · 陆家嘴天际线 · 黄浦江",
  taglineEn: "The Bund · Lujiazui Skyline · Huangpu River",
  // 3 authentic architectural spot inks:
  // Slot 1: Muted metallic rose-pink panels by day (harmonized with silver lattice & sky glass), soft rose night glow
  // Slot 2: Jin Mao warm champagne-gold crown & tower office lights (night emissive)
  // Slot 3: Shanghai Tower / SWFC cool silver-blue sky-reflecting glass & crisp aperture frame
  spotColors: [
    { hex: "c87990", nightHex: "ec6f9b", mode: "both" },
    { hex: "e6b45a", nightHex: "ffc864", mode: "emissive" },
    { hex: "a8d0ea", nightHex: "e4f4ff", mode: "both" },
  ],
  fgColors: {
    stone: "b0a798",
    wood: "6b5644",
    accent: "c89c54",
    accentNight: "ffd278",
    accentEmissive: true,
  },
  shoreY: SHORE,
  hasWater: true,
  buildLand,
  buildBank,
  buildForeground,
  drawSkyDynamic,
  drawWaterDynamic,
}
