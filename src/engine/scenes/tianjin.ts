import { clamp, CW, K, lerp, noise, SH, smooth } from "../core"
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
 * Tianjin — Real Single Vantage Point (Haihe River Sanchahekou looking northwest):
 * - Hero Center-Left (ux = 48): "Tianjin Eye" (天津之眼, 120m) — the world's iconic giant Ferris
 *   wheel built directly astride Yongle Bridge across the Haihe River! Pure clean white steel lattice
 *   wheel & A-frame bridge legs by day (ZERO daytime neon!), transforming at night into a slowly
 *   rotating multi-color neon ring reflected magnificently across the Haihe River (Slot 1/2/3)!
 * - Flanking Haihe Waterfront: Tianjin's signature European-style red-roofed concessions villas
 *   & modern Jin Tower skyline.
 * - Photographic Foreground: Right-dominant Haihe River European classical carved granite promenade
 *   balustrade & antique double-globe bronze streetlamp + left riverside willow!
 */
const SHORE = 73
const WHEEL_U = 48
const WHEEL_CY_U = 36.5
const WHEEL_R_U = 21.5

/**
 * Tianjin Eye (永乐桥天津之眼, 120m) — Giant Ferris wheel straddling Yongle Bridge directly over
 * the Haihe River! Pure crisp silver-white steel by day; multi-color rotating neon at night!
 */
function drawTianjinEye(p: ReturnType<typeof createPainter>, centerU: number, shoreU: number) {
  const cx = Math.round(centerU * K)
  const cy = Math.round(WHEEL_CY_U * K)
  const rOut = WHEEL_R_U * K
  const rIn = rOut - 3.5
  const deckY = Math.round((shoreU - 6.8) * K)
  const waterY = Math.round(shoreU * K)

  // 1. Yongle Bridge spanning gracefully beneath the giant wheel
  p.rect(Math.round(8 * K), deckY, Math.round(84 * K), 3, M.WALL, 2.05, 0)
  p.rect(Math.round(8 * K), deckY + 3, Math.round(84 * K), 1, M.SIDE, 0.9, 0)
  for (const pierU of [20, 48, 76]) {
    p.rect(Math.round(pierU * K) - 2, deckY + 4, 5, waterY - deckY - 3, M.SIDE, 1.1, 0)
  }
  for (let x = Math.round(12 * K); x < Math.round(90 * K); x += 8) {
    p.put(x, deckY - 1, M.GLASS, 0.48)
  }

  // 2. Iconic twin A-frame inclined white steel support legs rising from Yongle Bridge to wheel hub!
  p.line(cx - 17 * K, deckY, cx - 2, cy, M.METAL, 2.38, 2, -0.5)
  p.line(cx + 17 * K, deckY, cx + 2, cy, M.METAL, 1.85, 2, 0.5)
  p.line(cx - 12 * K, deckY, cx - 1, cy, M.METAL, 2.15, 1, -0.4)
  p.line(cx + 12 * K, deckY, cx + 1, cy, M.METAL, 1.65, 1, 0.4)

  // 3. 20 crisp radial tension spokes with subtle dark steel contrast so the upper half reads clearly by day!
  for (let k = 0; k < 20; k++) {
    const a = (k / 20) * Math.PI * 2
    p.line(cx, cy, cx + Math.cos(a) * rIn, cy + Math.sin(a) * rIn, M.SIDE, 0.95, 1, 0)
  }

  // 4. Crisp double concentric steel wheel rims with backlit steel shadow + 24 passenger gondolas!
  const steps = 160
  for (let s = 0; s < steps; s++) {
    const a = (s / steps) * Math.PI * 2
    const ox = Math.round(cx + Math.cos(a) * rOut)
    const oy = Math.round(cy + Math.sin(a) * rOut)
    const ix = Math.round(cx + Math.cos(a) * rIn)
    const iy = Math.round(cy + Math.sin(a) * rIn)
    p.put(ox, oy + 1, M.SIDE, 0.85, 0)
    p.put(ox, oy, M.METAL, 2.48, Math.cos(a) * 0.5)
    p.put(ix, iy, M.METAL, 2.25, Math.cos(a) * 0.5)
    if (s % 7 === 0) {
      p.rect(ox - 1, oy, 3, 2, M.GLASS, 0.52)
    }
  }
  // Central hub axle
  p.disc(cx, cy, 3.2, M.METAL, 2.45, 0)
}

function buildLand() {
  const p = createPainter()

  // 1. Haihe Riverfront European-roofed buildings (五大道/意式风情区风格) & modern Tianjin skyline
  for (const [ux, uw, topY, seed] of [
    [1, 7, 53, 1301],
    [10, 7, 50, 1302],
    [19, 6.5, 54, 1303],
    [76, 7, 52, 1304],
    [85, 7.5, 48, 1305],
    [95, 7, 46, 1306],
    [104, 7.5, 51, 1307],
    [114, 7, 54, 1308],
    [124, 7.5, 57, 1309],
  ]) {
    p.tower({
      ux,
      uw,
      topY,
      baseY: SHORE,
      seed,
      toneFront: 1.76,
      toneSide: 1.12,
      winDensity: 0.56,
      crown: seed % 3 === 0 ? "stepped" : "flat",
    })
    // Subtle European mansard / terracotta-pitched roofline accent on selected Haihe riverfront buildings
    if (seed % 2 === 1 && topY >= 50) {
      const rx0 = Math.round(ux * K)
      const rw = Math.round(uw * K)
      for (let j = 0; j < 4; j++) {
        p.rect(rx0 + j, Math.round(topY * K) - 4 + j, Math.max(2, rw - j * 2), 1, M.ROOF, 1.45, 0)
      }
    }
  }

  // 2. Hero Center-Left: Tianjin Eye Ferris Wheel astride Yongle Bridge!
  drawTianjinEye(p, WHEEL_U, SHORE)

  // Riverfront stone quay & warm Haihe promenade lights
  p.urect(0, SHORE - 1.5, 138, 1.5, M.WALL, 1.65, 0)
  for (let ux = 4; ux < 135; ux += 7) {
    p.put(Math.round(ux * K), Math.round((SHORE - 2) * K), M.GLASS, 0.5)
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
  b.fillBottom((u) => 104.8 - smooth(28, -6, u) * 3.2 - smooth(82, 142, u) * 6.0, 2)
  return b.bank
}

/**
 * Authentic Haihe River European-Style Promenade photographic foreground:
 * - Right hero framing (ux = 82..138): classic Tianjin Haihe carved European stone balustrade
 *   terrace rising cleanly to a grand stone pier crowned by an ornate bronze European riverside
 *   lantern (glowing warm amber at night!)
 * - Left balancing framing (ux = 0..28): low Haihe granite quay corner + airy weeping willow wisps!
 */
function buildForeground() {
  const f = createForegroundPainter()

  const quayU = (u: number) =>
    104.5 -
    smooth(78, 140, u) * 6.8 -
    smooth(26, -6, u) * 3.0 +
    (noise(u / 14, 15) - 0.5) * 0.2
  f.fillLedge(quayU, FG.STONE, 0.9, 0.52, 2)

  // Right Haihe Italian-Style Concession brick-and-iron arched railing + stepped boat-landing pier
  // (Distinct from Shanghai Bund's twin-globe granite pier — warm red-brick piers + wrought-iron arch scrollwork + single hexagonal lantern!)
  const rStart = Math.round(80 * K)
  for (let x = rStart; x < CW; x++) {
    const t = (x - rStart) / (CW - rStart)
    const yt = Math.round(quayU(x / K) * K)
    const railH = Math.round(lerp(7, 13, t))
    const ry = yt - railH
    f.put(x, ry, FG.WOOD, 0.72, -0.3)
    f.put(x, ry + 1, FG.WOOD, 0.42, 0.3)
    // Decorative wrought-iron scalloped arches between brick piers!
    const rel = (x - rStart) % 12
    const archY = ry + 3 + Math.round(Math.sin((rel / 12) * Math.PI) * 3.5)
    if (archY < yt) f.put(x, archY, FG.WOOD, 0.58, 0)
    if (rel === 0) f.rect(x, ry + 2, 2, Math.max(2, yt - ry - 2), FG.WOOD, 0.52, -0.25)
  }

  // Distinct Haihe terracotta-brick stepped quay pier + single vintage hexagonal wrought-iron lantern (ux = 124)
  const px = Math.round(120 * K)
  const pw = Math.round(12 * K)
  const pTop = Math.round(92.0 * K)
  f.rect(px - 2, pTop - 2, pw + 4, 2, FG.STONE, 0.94, -0.3)
  for (let y = pTop; y < SH; y++) {
    for (let dx = 0; dx < pw; dx++) {
      const brickCourse = (y - pTop) % 4 === 0 ? -0.14 : 0
      const front = dx < Math.round(pw * 0.65)
      f.put(px + dx, y, FG.WOOD, clamp((front ? 0.74 : 0.44) + brickCourse, 0.24, 0.88), front ? -0.5 : 0.55)
    }
  }
  const lx = px + Math.round(pw * 0.45)
  const postTop = Math.round(69 * K)
  f.rect(lx - 2, pTop - 6, 5, 4, FG.STONE, 0.76, -0.3)
  for (let y = postTop; y <= pTop - 6; y++) {
    f.put(lx - 1, y, FG.WOOD, 0.66, -0.4)
    f.put(lx, y, FG.WOOD, 0.46, 0.4)
  }
  // Classic single pointed European hexagonal coach lantern (completely different silhouette from Shanghai!)
  f.rect(lx - 4, postTop - 8, 9, 8, FG.ACCENT, 0.92, 0, 1.0)
  f.rect(lx - 4, postTop - 8, 1, 8, FG.WOOD, 0.52, -0.3, 0.4)
  f.rect(lx + 4, postTop - 8, 1, 8, FG.WOOD, 0.52, 0.3, 0.4)
  f.rect(lx - 5, postTop - 10, 11, 2, FG.WOOD, 0.62, 0)
  f.rect(lx - 3, postTop - 12, 7, 2, FG.WOOD, 0.7, 0)
  f.put(lx, postTop - 14, FG.WOOD, 0.82, 0)

  // Left balancing low Haihe stone balustrade corner with stone end-post (ux = 0..24, clean open view of Tianjin Eye!)
  for (let x = 0; x < Math.round(24 * K); x++) {
    const yt = Math.round(quayU(x / K) * K)
    const ry = yt - Math.round(lerp(9, 4, x / (24 * K)))
    f.put(x, ry, FG.STONE, 0.9, -0.3)
    f.put(x, ry + 1, FG.STONE, 0.58, 0.25)
    if (x % 7 === 3) {
      for (let y = ry + 2; y < yt; y++) f.put(x, y, FG.STONE, 0.62, -0.2)
    }
  }
  const lpX = Math.round(4 * K)
  const lpY = Math.round(93 * K)
  f.rect(lpX - 1, lpY - 2, 10, 2, FG.STONE, 0.94, -0.3)
  for (let y = lpY; y < SH; y++) {
    for (let dx = 0; dx < 8; dx++) {
      f.put(lpX + dx, y, FG.STONE, dx < 5 ? 0.78 : 0.44, dx < 5 ? -0.5 : 0.6)
    }
  }

  return { mat: f.mat, shade: f.shade, turn: f.turn, glow: f.glow }
}

/**
 * Strictly night-only rotating multi-color neon ring show on Tianjin Eye Ferris Wheel!
 * Zero daytime glow (pure white steel wheel by day); after dusk, 3 cycling neon colors rotate
 * smoothly around the 120m rim & gondolas and reflect automatically in the Haihe River!
 */
function drawSkyDynamic(ctx: DynamicDrawContext) {
  const { tone, spot, spotSlot, mat, H, t, night, mist } = ctx
  const neonGate = smooth(0.24, 0.85, Math.max(night, smooth(18.3, 19.3, H))) * (1 - mist * 0.35)
  if (neonGate < 0.04) return

  const cx = Math.round(WHEEL_U * K)
  const cy = Math.round(WHEEL_CY_U * K)
  const rMax = Math.ceil(WHEEL_R_U * K) + 4
  const y0 = Math.max(0, cy - rMax)
  const y1 = Math.min(Math.round(SHORE * K) - 1, cy + rMax)
  const x0 = Math.max(0, cx - rMax)
  const x1 = Math.min(CW - 1, cx + rMax)

  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      const i = y * CW + x
      const m = mat[i] as number
      if (m !== M.METAL && m !== M.GLASS) continue
      const dx = x - cx
      const dy = y - cy
      const d = Math.hypot(dx, dy)
      if (d > rMax || d < 12) continue
      // Rotating angular 3-band neon sweep around the wheel rim & spokes!
      const ang = Math.atan2(dy, dx) / (Math.PI * 2) + 0.5
      const phase = (((ang * 3 - t * 0.18) % 3) + 3) % 3
      const slot = Math.floor(phase) + 1
      const isRim = d >= (WHEEL_R_U * K - 5)
      const intensity = (isRim ? 1.58 : 1.05) * neonGate
      spot[i] = Math.max(spot[i] as number, intensity)
      spotSlot[i] = slot
      tone[i] = clamp(Math.max(tone[i] as number, isRim ? 2.45 : 1.65), 0, 3.2)
    }
  }
}

const WHEEL_NEON = ["ff4da6", "36d8ff", "ffc84d", "a864ff"]

export const tianjinScene: ScenePreset = {
  id: "tianjin",
  nameZh: "天津",
  nameEn: "Tianjin",
  taglineZh: "海河三岔河口 · 天津之眼 · 永乐桥",
  taglineEn: "Haihe River · Tianjin Eye · Yongle Bridge",
  // 3 phase-offset emissive neon slots for Tianjin Eye at night (0 glow in daylight -> pure clean white wheel!)
  spotColors: [
    { hex: "ff4da6", nightHex: "ff58b0", mode: "emissive", nightCycle: WHEEL_NEON, cycleSpeed: 0.05, cycleOffset: 0.0 },
    { hex: "36d8ff", nightHex: "4ce0ff", mode: "emissive", nightCycle: WHEEL_NEON, cycleSpeed: 0.05, cycleOffset: 0.33 },
    { hex: "ffc84d", nightHex: "ffd264", mode: "emissive", nightCycle: WHEEL_NEON, cycleSpeed: 0.05, cycleOffset: 0.66 },
  ],
  fgColors: {
    stone: "b2aba0",
    leaf: "4e7854",
    wood: "8a5646", // Distinct Haihe concession red-brick & bronze patina (unlike Shanghai's grey stone!)
    accent: "d8aa58",
    accentNight: "ffd478",
    accentEmissive: true,
  },
  shoreY: SHORE,
  hasWater: true,
  buildLand,
  buildBank,
  buildForeground,
  drawSkyDynamic,
}
