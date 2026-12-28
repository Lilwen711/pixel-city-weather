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
 * Nanjing — Real Single Vantage Point (Jiangxinzhou Yangtze Isle grassland looking east toward
 * Hexi New Town CBD — ZERO temple pagodas, 100% unmistakable modern Jinling landmark!):
 * - Hero Left-Center (ux = 20..56): Nanjing Youth Olympic Centre Twin Towers (青奥双子塔, 314m & 255m)
 *   — Zaha Hadid's signature fluid sculpted sail-wing glass twin skyscrapers (Slot 1 ice-blue faceted
 *   glass & night contours, Slot 2 warm golden interior lights).
 * - Hero Right (ux = 56..136, uy = 42..73, cleanly clear of top-right temperature numeral!):
 *   Nanjing Eye Pedestrian Bridge (南京眼步行桥) — China's one-of-a-kind crossed twin tilted pure-white
 *   steel elliptical rings straddling the Yangtze Jiajiang channel with harp steel cable stays (Slot 3)!
 * - Photographic Foreground: Jiangxinzhou grassy river island & swaying Yangtze reeds on the left +
 *   modern riverside viewing deck & warm lamp post on the right!
 */
const SHORE = 73
const QINGAO_T1_U = 31

/**
 * Zaha Hadid's Nanjing Youth Olympic Centre Twin Towers (南京青奥双子塔, 314m & 255m) —
 * Fluid, gently bulging & diagonally sliced futuristic glass skyscrapers with signature diagonal pleats!
 */
function drawYouthOlympicTwins(p: ReturnType<typeof createPainter>, baseU: number) {
  const yBase = Math.round(baseU * K)
  const specs: Array<[number, number, number, number, number]> = [
    // [centerU, topU, baseHalfW, wingLeanDir, seed]
    [QINGAO_T1_U, 14.5, 9.5, -1, 1021],
    [47, 23.0, 8.0, 1, 1022],
  ]

  for (const [uC, topU, maxHW, leanDir, seed] of specs) {
    const cx = Math.round(uC * K)
    const yTop = Math.round(topU * K)
    const totalH = Math.max(1, yBase - yTop)

    for (let y = yTop; y < yBase; y++) {
      const t = (y - yTop) / totalH // 0 at sharp sculpted crown .. 1 at riverfront
      // Iconic Zaha fluid bulging waist & tapered folded sail silhouette!
      const bulge = Math.sin(Math.pow(t, 0.72) * Math.PI * 0.92)
      const hw = Math.max(2, Math.round(maxHW * (0.48 + 0.56 * bulge)))
      const sway = Math.round(Math.sin(t * Math.PI) * leanDir * 3.0)
      const rowCx = cx + sway

      for (let dx = -hw; dx <= hw; dx++) {
        // Sharp diagonal futuristic roof slice at crown
        if (y < yTop + 12) {
          const cutFrac = (y - yTop) / 12
          if (leanDir < 0 && dx > lerp(-hw + 2, hw, cutFrac)) continue
          if (leanDir > 0 && dx < lerp(hw - 2, -hw, cutFrac)) continue
        }

        const x = rowCx + dx
        // Diagonal pleated glass fold spine running smoothly down the tower
        const foldSpine = Math.round(Math.sin(t * Math.PI * 1.1) * leanDir * 2.5)
        const isEdge = Math.abs(dx) === hw || dx === foldSpine
        const isDiagRib = Math.abs((dx * 2 + Math.round(y * 0.55) * leanDir) % 16) === 0
        const isSunFacet = dx < foldSpine

        if (isEdge || isDiagRib) {
          p.put(x, y, M.METAL, isSunFacet ? 2.45 : 1.72, isSunFacet ? -0.55 : 0.65)
          p.tint(x, y, isSunFacet ? 0.62 : 0.38, isEdge ? 0.92 : 0.42, 1)
        } else if (y % 3 === 1 && hash(x * 7 + seed, y * 11) < 0.56) {
          p.put(x, y, M.GLASS, 0.45)
          p.tint(x, y, 0, 0.85, 2) // Warm golden office lights at night
        } else {
          p.put(x, y, isSunFacet ? M.WALL : M.SIDE, isSunFacet ? 2.12 : 1.24, isSunFacet ? -0.55 : 0.62)
          if (isSunFacet) p.tint(x, y, 0.42, 0, 1)
        }
      }
    }
  }

  // Fluid low-slung Poly Grand Theatre white wave podium linking the twin towers (保利大剧院裙楼)
  const px0 = Math.round(18 * K)
  const px1 = Math.round(58 * K)
  for (let x = px0; x <= px1; x++) {
    const f = (x - px0) / Math.max(1, px1 - px0)
    const waveH = Math.round(5 + Math.sin(f * Math.PI) * 7.5 + Math.sin(f * Math.PI * 2.5) * 2.0)
    const yt = yBase - waveH
    for (let y = yt; y < yBase; y++) {
      const isRim = y <= yt + 1
      const isWin = y > yt + 2 && y < yBase - 2 && x % 4 !== 0
      if (isWin) {
        p.put(x, y, M.GLASS, 0.48)
        p.tint(x, y, 0.1, 0.86, 2)
      } else {
        p.put(x, y, isRim ? M.ROOF : M.WALL, isRim ? 2.48 : 1.85, (f - 0.5) * 0.5)
        if (isRim) p.tint(x, y, 0.82, 0.68, 3)
      }
    }
  }
}

/**
 * Nanjing Eye Pedestrian Bridge (南京眼步行桥) — Authentic twin SEPARATE elliptical white steel ring
 * towers standing at opposite ends of the 270m main span (NEVER crossed!), each tilted gracefully
 * 35° outward toward the riverbanks with harp-like "wing" cable stays fanning across the channel!
 * Left ring centered ~ux = 75 (tilted 35° left), right ring centered ~ux = 117 (tilted 35° right);
 * ring apices at uy ≈ 43 (cleanly below top-right temperature digits!).
 */
function drawNanjingEyeBridge(p: ReturnType<typeof createPainter>, shoreU: number) {
  const xStart = Math.round(56 * K)
  const xEnd = CW - 1
  const midX = Math.round(96 * K)
  const deckBaseY = Math.round((shoreU - 3.8) * K)

  // 1. Sleek gracefully arched pure-white pedestrian bridge deck hugging the river channel cleanly
  const deckYAt = (x: number) => {
    const nf = (x - midX) / (40 * K)
    return Math.round(deckBaseY - clamp(1 - nf * nf, 0, 1) * 3.4)
  }

  // Two twin separate elliptical steel ring towers: left tilts 35° outward-left, right tilts 35° outward-right!
  // Positioned cleanly above the arched pedestrian deck so ZERO grey solid blob forms beneath the bridge!
  const rings: Array<{ cx: number; cy: number; tilt: number; dir: -1 | 1 }> = [
    { cx: Math.round(74.5 * K), cy: Math.round(54.8 * K), tilt: -0.61, dir: -1 }, // -35° outward left
    { cx: Math.round(117.5 * K), cy: Math.round(54.8 * K), tilt: 0.61, dir: 1 },  // +35° outward right
  ]
  const rx = 5.0 * K  // elliptical ring width (minor axis)
  const ry = 12.6 * K // elliptical ring tall axis (apex at uy ≈ 44, solidly clear of temp digits!)

  // 2. Harp-like "wing" steel stay cables fanning from both tilted rings to the central main span & side spans!
  for (const ring of rings) {
    const ct = Math.cos(ring.tilt)
    const st = Math.sin(ring.tilt)
    const inward = -ring.dir

    // 7 main-span harp cables fanning gracefully inward (crisp day contrast + delicate night star-glint!)
    for (let k = 0; k < 7; k++) {
      const a = -Math.PI * 0.5 + inward * (0.12 + k * 0.16)
      const lx = Math.cos(a) * rx
      const ly = Math.sin(a) * ry
      const ax = Math.round(ring.cx + lx * ct - ly * st)
      const ay = Math.round(ring.cy + lx * st + ly * ct)
      const deckX = Math.round(ring.cx + inward * (12 + k * 5.2))
      if (deckX >= xStart && deckX < CW) {
        p.line(ax, ay, deckX, deckYAt(deckX), M.SIDE, 0.92, 1, 0)
        p.line(ax + 1, ay, deckX + 1, deckYAt(deckX), M.METAL, 2.05, 1, 0)
        // Subtle luminous night cable pinpoint midway
        const mx = Math.round((ax + deckX) * 0.5)
        const my = Math.round((ay + deckYAt(deckX)) * 0.5)
        p.tint(mx, my, 0.25, 0.65, 3)
      }
    }
    // 4 back-stay harp cables anchoring outward toward the riverbank approaches
    for (let k = 0; k < 4; k++) {
      const a = -Math.PI * 0.5 + ring.dir * (0.2 + k * 0.18)
      const lx = Math.cos(a) * rx
      const ly = Math.sin(a) * ry
      const ax = Math.round(ring.cx + lx * ct - ly * st)
      const ay = Math.round(ring.cy + lx * st + ly * ct)
      const deckX = Math.round(ring.cx + ring.dir * (11 + k * 5.8))
      if (deckX >= xStart && deckX < CW) {
        p.line(ax, ay, deckX, deckYAt(deckX), M.SIDE, 0.88, 1, 0)
        p.line(ax + 1, ay, deckX + 1, deckYAt(deckX), M.METAL, 1.95, 1, 0)
      }
    }
  }

  // 3. Draw the two SEPARATE outward-tilted pure-white elliptical steel ring towers (truncated cleanly at deck level!)
  const steps = 160
  for (const ring of rings) {
    const ct = Math.cos(ring.tilt)
    const st = Math.sin(ring.tilt)
    for (let s = 0; s < steps; s++) {
      const a = (s / steps) * Math.PI * 2
      const lx = Math.cos(a) * rx
      const ly = Math.sin(a) * ry
      const px = Math.round(ring.cx + lx * ct - ly * st)
      const py = Math.round(ring.cy + lx * st + ly * ct)
      const deckHere = deckYAt(clamp(px, xStart, xEnd))
      if (py > deckHere + 2) continue // Keep open dark river channel completely clean below the arched bridge deck!
      for (const [ox, oy, shade] of [
        [0, 0, 2.52],
        [1, 0, 2.25],
        [0, 1, 1.95],
      ] as Array<[number, number, number]>) {
        const xx = px + ox
        const yy = py + oy
        if (xx >= 0 && xx < CW && yy >= 0 && yy <= deckHere + 2) {
          p.put(xx, yy, M.METAL, shade, Math.cos(a) * 0.45)
          p.tint(xx, yy, 0.9, 0.82, 3)
        }
      }
    }
  }

  // 4. Crisp sleek arched pedestrian bridge deck (NO bright grey under-deck wash!)
  for (let x = xStart; x <= xEnd; x++) {
    const dy = deckYAt(x)
    p.put(x, dy, M.WALL, 2.25, 0)
    p.tint(x, dy, 0.72, 0.45, 3)
    p.put(x, dy + 1, M.SIDE, 1.35, 0)
    p.put(x, dy + 2, M.SIDE, 0.72, 0)
    if (x % 7 === 3) {
      p.put(x, dy - 1, M.GLASS, 0.5)
      p.tint(x, dy - 1, 0.15, 0.88, 2)
    }
  }
}

function buildLand() {
  const p = createPainter()

  // 1. Hexi New Town modern riverfront skyline flanking Youth Olympic Twin Towers
  for (const [ux, uw, topY, seed] of [
    [1, 6.5, 49, 1031],
    [9, 7.0, 45, 1032],
    [17, 6.0, 48, 1033],
    [57, 6.0, 49, 1034],
    [65, 6.5, 53, 1035],
    [125, 6.5, 54, 1036],
    [133, 5.5, 57, 1037],
  ]) {
    p.tower({ ux, uw, topY, baseY: SHORE, seed, toneFront: 1.68, toneSide: 1.06, winDensity: 0.54 })
  }

  // 2. Hero Left-Center: Zaha Hadid's Nanjing Youth Olympic Centre Twin Towers!
  drawYouthOlympicTwins(p, SHORE)

  // 2.5. Authentic Hexi Riverside Park dark embankment & tree canopy behind Nanjing Eye Bridge
  // Grounds the river horizon cleanly behind the low arched deck (eliminates exposed bright night-sky pillow under bridge!)
  for (let ux = 56; ux < 138; ux += 3.0) {
    const h = 3.2 + hash(Math.round(ux * 3), 47) * 2.8
    p.disc(Math.round(ux * K), Math.round((SHORE - h * 0.55) * K), (1.7 + hash(ux, 9) * 1.1) * K, M.TREE, 0.28 + hash(ux, 5) * 0.2)
  }
  p.urect(54, SHORE - 2.0, 84, 2.0, M.SIDE, 0.85, 0)
  for (let ux = 60; ux < 135; ux += 9) {
    const lx = Math.round(ux * K)
    const ly = Math.round((SHORE - 2.4) * K)
    p.put(lx, ly, M.GLASS, 0.45)
    p.tint(lx, ly, 0, 0.72, 2)
  }

  // 3. Hero Right: Iconic Twin-Tilted-Ring Nanjing Eye Pedestrian Bridge!
  drawNanjingEyeBridge(p, SHORE)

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
  b.fillBottom((u) => 104.8 - smooth(48, -6, u) * 5.2 - smooth(98, 144, u) * 5.0, 2)
  return b.bank
}

/**
 * Authentic Jiangxinzhou Yangtze River Island photographic foreground:
 * - Left hero framing (ux = 0..48): Jiangxinzhou grassy river slope & tall billowing Yangtze
 *   silver-plumed reeds (网红江心洲草坪与芦苇滩) framing the Youth Olympic Twins naturally!
 * - Right balancing framing (ux = 96..138): modern Hexi riverside granite viewing terrace + sleek
 *   minimalist promenade railing & warm glowing riverside lamp post!
 */
function buildForeground() {
  const f = createForegroundPainter()

  const shoreU = (u: number) =>
    104.7 -
    smooth(50, -6, u) * 5.2 -
    smooth(96, 142, u) * 5.4 +
    (noise(u / 10, 21) - 0.5) * 0.4
  f.fillLedge(shoreU, FG.STONE, 0.84, 0.48, 2)

  // 1. Left Jiangxinzhou grassy riverbank turf & tall swaying plumed Yangtze reeds (ux = 0..44)
  const grassEnd = Math.round(44 * K)
  for (let x = 0; x < grassEnd; x++) {
    const yt = Math.round(shoreU(x / K) * K)
    for (let y = yt; y < Math.min(SH, yt + 7); y++) {
      f.put(x, y, FG.LEAF, clamp(0.68 - (y - yt) * 0.06, 0.34, 0.82), -0.3)
    }
  }
  for (const [ux, baseUy, hU, lean, plumed] of [
    [2.5, 99.5, 16, 3.6, true],
    [6.5, 100.2, 18, 4.2, true],
    [11.0, 101.0, 14, 3.2, false],
    [15.5, 101.6, 15, 3.6, true],
    [20.5, 102.2, 12, 2.8, false],
    [26.0, 102.8, 13, 3.2, true],
    [32.0, 103.5, 10, 2.4, false],
    [38.0, 104.2, 8.5, 2.0, true],
  ] as Array<[number, number, number, number, boolean]>) {
    const x0 = ux * K
    const y0 = baseUy * K
    const steps = Math.round(hU * K)
    for (let s = 0; s <= steps; s++) {
      const frac = s / Math.max(1, steps)
      const isTip = plumed && frac > 0.78
      f.put(
        x0 + lean * K * frac * frac,
        y0 - s,
        isTip ? FG.STONE : FG.LEAF,
        isTip ? 0.92 : 0.44 + frac * 0.38,
        -0.35,
      )
    }
  }

  // 2. Right modern riverfront granite viewing steps, minimalist railing & glowing lamp post (ux = 96..138)
  const rStart = Math.round(98 * K)
  for (let x = rStart; x < CW; x++) {
    const t = (x - rStart) / (CW - rStart)
    const yt = Math.round(shoreU(x / K) * K)
    const ry = yt - Math.round(lerp(5, 12, t))
    f.put(x, ry, FG.STONE, 0.92, 0.3)
    f.put(x, ry + 1, FG.WOOD, 0.56, -0.2)
    if ((x - rStart) % 12 === 5) {
      f.rect(x, ry + 2, 2, Math.max(2, yt - ry - 2), FG.WOOD, 0.56, 0.25)
    }
  }
  const lx = Math.round(126 * K)
  const ly = Math.round(92 * K)
  f.rect(lx - 5, ly, 11, 20, FG.STONE, 0.76, -0.35, 0.18)
  f.rect(lx - 6, ly - 2, 13, 2, FG.STONE, 0.94, -0.3, 0.22)
  f.rect(lx - 1, ly - 15, 3, 13, FG.WOOD, 0.58, -0.2)
  for (let dy = -3; dy <= 3; dy++) {
    for (let dx = -3; dx <= 3; dx++) {
      if (dx * dx + dy * dy <= 9.5) {
        const isRim = dx * dx + dy * dy > 5
        f.put(lx + dx, ly - 18 + dy, isRim ? FG.WOOD : FG.ACCENT, isRim ? 0.56 : 0.9, dx / 3, isRim ? 0.5 : 1.0)
      }
    }
  }

  return { mat: f.mat, shade: f.shade, turn: f.turn, glow: f.glow }
}

/** Pulsing aviation beacon atop Youth Olympic Tower 1 at night. */
function drawSkyDynamic(ctx: DynamicDrawContext) {
  const { tone, spot, spotSlot, H, t, night, mist } = ctx
  const glowGate = smooth(0.25, 0.85, Math.max(night, smooth(18.3, 19.3, H))) * (1 - mist * 0.4)
  if (glowGate < 0.08) return
  const pulse = 0.5 + 0.5 * Math.sin(t * 2.8)
  if (pulse > 0.35) {
    const cx = Math.round(QINGAO_T1_U * K)
    const cy = Math.round(14.5 * K)
    const i = cy * CW + cx
    tone[i] = Math.max(tone[i] as number, 2.7 + pulse * 0.5)
    spot[i] = Math.max(spot[i] as number, 1.6 * glowGate)
    spotSlot[i] = 1
  }
}

export const nanjingScene: ScenePreset = {
  id: "nanjing",
  nameZh: "南京",
  nameEn: "Nanjing",
  taglineZh: "江心洲畔 · 南京眼步行桥 · 青奥双子塔",
  taglineEn: "Jiangxinzhou · Nanjing Eye · Youth Olympic Twins",
  // Slot 1: Youth Olympic Twins cool silver-blue glass; Slot 2: Warm interior lights; Slot 3: Pure white Nanjing Eye twin rings!
  spotColors: [
    { hex: "98c5e5", nightHex: "72ddff", mode: "both" },
    { hex: "eeb95c", nightHex: "ffcc66", mode: "emissive" },
    { hex: "edf3f8", nightHex: "d8f2ff", mode: "both" },
  ],
  fgColors: {
    stone: "a8a49c",
    leaf: "4c7952",
    wood: "5a544e",
    accent: "dea654",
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
