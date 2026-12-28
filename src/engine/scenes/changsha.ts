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
 * Changsha — TRUE Real Single Vantage Point (Xiangjiang West Bank below Yuelu Mountain looking EAST
 * across Orange Isle toward Wuyi Square & Changsha IFS Twin Towers — 100% geographically faithful!):
 * - Foreground Left (West Bank / Foot of Yuelu Mountain): Organic, painterly dappled autumn crimson
 *   maple branches & granite embankment (ZERO round lollipop balls!).
 * - Mid-River (Orange Isle / 橘子洲长带 & 橘子洲大桥): Iconic multi-span concrete arch Orange Isle Bridge
 *   crossing cleanly onto the slender lush river island of Orange Isle Head (white stone Wentian
 *   Platform & organic dappled crimson-and-emerald maple woods + river navigation beacon).
 * - Opposite East Bank (Wuyi Square CBD): Changsha IFS Twin Towers (452m & 315m, ux = 28..44) and
 *   Xiangjiang East Bank skyline towering cleanly across the river, with gentle Orange Isle night
 *   fireworks blooming over the river island after dusk!
 */
const SHORE = 73
const IFS_T1_U = 31

/** Changsha IFS Twin Towers (452m & 315m) — crisp sculpted silver-blue twin skyscrapers on the east bank. */
function drawIFSTwinTowers(p: ReturnType<typeof createPainter>, baseU: number) {
  const yBase = Math.round(baseU * K)
  for (const [uCenter, topU, hw] of [
    [IFS_T1_U, 13.5, 9],
    [45, 24.5, 7],
  ]) {
    const cx = Math.round(uCenter * K)
    const yTop = Math.round(topU * K)
    for (let y = yTop; y < yBase; y++) {
      const t = (y - yTop) / Math.max(1, yBase - yTop)
      const w = t < 0.05 ? hw - 1 : hw
      for (let dx = -w; dx <= w; dx++) {
        const x = cx + dx
        const isLeft = dx < 1
        const isEdge = Math.abs(dx) === w || dx === 1
        const isCrown = y <= yTop + 4 && Math.abs(dx) % 3 === 0
        if (isEdge || isCrown) {
          p.put(x, y, M.METAL, isLeft ? 2.42 : 1.62, isLeft ? -0.55 : 0.65)
          p.tint(x, y, isLeft ? 0.58 : 0.34, y <= yTop + 8 ? 0.94 : 0.3, 1)
        } else if (y % 3 === 1 && hash(x * 7 + uCenter, y * 11) < 0.58) {
          p.put(x, y, M.GLASS, 0.45)
          p.tint(x, y, 0, 0.85, 2)
        } else {
          p.put(x, y, isLeft ? M.WALL : M.SIDE, isLeft ? 2.04 : 1.22, isLeft ? -0.55 : 0.62)
          if (isLeft) p.tint(x, y, 0.4, 0, 1)
        }
      }
    }
  }
}

/**
 * Orange Isle Bridge (橘子洲大桥 / 湘江一桥) — Iconic multi-span concrete arch bridge crossing
 * across the Xiangjiang River from the east bank right onto Orange Isle!
 */
function drawOrangeIsleBridge(p: ReturnType<typeof createPainter>, shoreU: number) {
  const yWater = Math.round(shoreU * K)
  const deckY = Math.round((shoreU - 7.4) * K)
  const xEnd = Math.round(88 * K)

  p.rect(0, deckY, xEnd, 3, M.WALL, 2.08, 0)
  p.rect(0, deckY + 3, xEnd, 1, M.SIDE, 0.95, 0)
  for (let x = 4; x < xEnd - 2; x += 9) {
    p.put(x, deckY - 1, M.GLASS, 0.52)
    p.tint(x, deckY - 1, 0, 0.9, 2)
  }

  const spanW = 32
  for (let s = 0; s < 5; s++) {
    const ax0 = s * spanW + 2
    const ax1 = Math.min(xEnd, ax0 + spanW)
    const ac = (ax0 + ax1) * 0.5
    const rx = (ax1 - ax0) * 0.5
    p.rect(ax0 - 2, deckY + 3, 5, yWater - deckY - 2, M.SIDE, 1.32, 0)
    for (let x = ax0 + 2; x < ax1 - 2; x++) {
      const nf = (x - ac) / Math.max(1, rx)
      const archY = Math.round(deckY + 4 + nf * nf * (yWater - deckY - 6))
      p.put(x, archY, M.WALL, 1.98, nf * 0.3)
      p.put(x, archY + 1, M.SIDE, 1.25, nf * 0.3)
      if ((x - ax0) % 6 === 0) {
        for (let y = deckY + 4; y < archY; y++) p.put(x, y, M.WALL, 1.65, 0)
      }
    }
  }
}

/**
 * Slender Mid-River Orange Isle Head (江心橘子洲头 · 问天台与层林尽染秋枫带):
 * True low-lying river-island sandbar (NO misplaced mountain behind the east bank!) with white-stone
 * ship-prow seawall, organic feathered crimson-and-emerald autumn woods (ZERO round red dots!),
 * and slender river navigation beacon!
 */
function drawOrangeIsleSandbar(p: ReturnType<typeof createPainter>, shoreU: number) {
  const yWater = Math.round(shoreU * K)
  const xStart = Math.round(78 * K)

  // 1. Sleek low-lying Orange Isle Head promontory & white-stone Wentian Platform seawall
  for (let x = xStart; x < CW; x++) {
    const f = (x - xStart) / Math.max(1, CW - xStart)
    const bankH = Math.round(lerp(4, 11, Math.pow(f, 0.72)))
    const yTop = yWater - bankH
    for (let y = yTop; y < yWater; y++) {
      const isRail = y <= yTop + 1 && x < Math.round(112 * K)
      const isWall = y >= yWater - 5
      if (isRail) {
        p.put(x, y, M.WALL, 2.3, -0.2)
      } else if (isWall) {
        p.put(x, y, M.WALL, y === yWater - 5 ? 2.05 : 1.6, -0.2)
      } else {
        p.put(x, y, M.MID, 0.95 + (y - yTop) * 0.02, -0.15)
      }
    }
    if ((x - xStart) % 10 === 5) {
      p.put(x, yWater - 6, M.GLASS, 0.52)
      p.tint(x, yWater - 6, 0.2, 0.94, 2)
    }
  }

  // 2. Organic, irregular windswept maple & citrus woodland silhouette along Orange Isle (NO round blobs!)
  // Uses continuous noise-modulated canopy skyline with mottled crimson + deep-green dappled leaves
  const woodStart = Math.round(86 * K)
  for (let x = woodStart; x < CW; x++) {
    const f = (x - woodStart) / Math.max(1, CW - woodStart)
    const n1 = noise(x * 0.08, 17.3)
    const n2 = noise(x * 0.22, 5.1)
    const canopyH = Math.round((4 + f * 9.5) * (0.65 + n1 * 0.65) + n2 * 3.5)
    const base = yWater - Math.round(lerp(5, 10, f))
    const top = base - canopyH
    for (let y = top; y < base; y++) {
      const vt = (y - top) / Math.max(1, canopyH)
      // Organic dappled jagged outer edge
      if (vt < 0.2 && hash(x * 7, y * 13) < 0.35) continue
      const patch = noise(x * 0.14 + 3.2, y * 0.18 + 7.1)
      const isAutumnRed = patch > 0.56 && hash(x * 3, y * 5) < 0.72
      const shade = clamp(0.32 + (1 - vt) * 0.36 + (noise(x * 0.3, y * 0.3) - 0.5) * 0.22, 0.18, 0.85)
      if (isAutumnRed) {
        p.put(x, y, M.TREE, 1.15 + (1 - vt) * 0.45, -0.2)
        // Restrained daylight autumn maple pigment only (never glows like red neon balloons at night!)
        p.tint(x, y, 0.72, 0, 3)
      } else {
        p.put(x, y, M.TREE, shade, 0.1)
      }
    }
  }

  // 3. Slender Xiangjiang Orange Isle Head River Beacon Spire (ux = 83)
  const bx = Math.round(83 * K)
  const byBase = yWater - 6
  const byTop = byBase - 14
  for (let y = byTop; y <= byBase; y++) {
    const isRed = Math.floor((y - byTop) / 4) % 2 === 0
    p.put(bx, y, M.WALL, isRed ? 1.88 : 2.42, 0)
    p.put(bx + 1, y, M.SIDE, isRed ? 1.32 : 1.85, 0.3)
    if (isRed) p.tint(bx, y, 0.82, 0.25, 3)
  }
  p.put(bx, byTop - 1, M.GLASS, 0.6)
  p.tint(bx, byTop - 1, 0.3, 1.0, 2)
}

function buildLand() {
  const p = createPainter()

  // 1. Continuous East Bank Xiangjiang Skyline (Wuyi Square + Wanda Plaza + Binjiang modern towers!)
  // Geographically accurate: all east-bank skyscrapers line the opposite shore behind Orange Isle!
  for (const [ux, uw, topY, seed] of [
    [1, 6.5, 47, 1101],
    [9, 7.0, 42, 1102],
    [17, 6.5, 37, 1103],
    [54, 6.5, 40, 1104],
    [62, 6.5, 44, 1105],
    [70, 6.0, 48, 1106],
    [82, 6.5, 51, 1107],
    [93, 7.0, 49, 1108],
    [104, 6.5, 53, 1109],
    [116, 7.0, 50, 1110],
    [126, 6.5, 54, 1111],
  ]) {
    p.tower({ ux, uw, topY, baseY: SHORE, seed, toneFront: 1.72, toneSide: 1.08, winDensity: 0.56 })
  }

  // 2. Hero Left-Center: Changsha IFS Twin Towers on the east bank
  drawIFSTwinTowers(p, SHORE)

  // 3. Mid-River Bridge: Orange Isle Multi-Arch Bridge
  drawOrangeIsleBridge(p, SHORE)

  // 4. Mid-River Right Promontory: Low-lying Orange Isle Head with dappled autumn maple woods!
  drawOrangeIsleSandbar(p, SHORE)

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
  b.fillBottom((u) => 104.8 - smooth(40, -6, u) * 5.0 - smooth(104, 144, u) * 4.4, 2)
  return b.bank
}

/**
 * Authentic Xiangjiang West Bank (Foot of Yuelu Mountain) photographic foreground:
 * - Left hero framing (ux = 0..34): graceful, painterly layered autumn maple branches with irregular
 *   horizontal feathered foliage sprays (deep green + muted rust-crimson maple leaves — ZERO round balls!)
 * - Right balancing framing (ux = 102..138): carved Xiangjiang granite promenade railing & pier lamp!
 */
function buildForeground() {
  const f = createForegroundPainter()

  const shoreU = (u: number) =>
    104.7 -
    smooth(44, -6, u) * 5.2 -
    smooth(100, 142, u) * 5.0 +
    (noise(u / 11, 14) - 0.5) * 0.3
  f.fillLedge(shoreU, FG.STONE, 0.86, 0.48, 2)

  // Left organic layered Yuelu Autumn Maple bough (wide flat feathery sprays, NEVER round circles!)
  f.line(-2, 92 * K, 7 * K, 68 * K, FG.WOOD, 0.52, 4, -0.35)
  f.line(5 * K, 74 * K, 22 * K, 66 * K, FG.WOOD, 0.48, 2, -0.25)
  f.line(7 * K, 68 * K, 18 * K, 55 * K, FG.WOOD, 0.46, 2, -0.2)
  f.line(3 * K, 81 * K, 16 * K, 79 * K, FG.WOOD, 0.44, 2, -0.2)

  // Flat, feathery, horizontally-layered Japanese/Chinese maple leaf sprays with jagged organic edges!
  for (const [ux, uy, rxU, ryU, redBias] of [
    [6, 55, 8.5, 2.8, 0.72],
    [16, 56, 7.2, 2.5, 0.65],
    [11, 64, 9.5, 3.0, 0.42],
    [22, 66, 7.0, 2.4, 0.68],
    [6, 72, 8.2, 2.8, 0.35],
    [16, 77, 6.8, 2.3, 0.58],
  ]) {
    const cx = Math.round(ux * K)
    const cy = Math.round(uy * K)
    const rx = rxU * K
    const ry = ryU * K
    for (let dy = -Math.ceil(ry) - 1; dy <= Math.ceil(ry) + 1; dy++) {
      for (let dx = -Math.ceil(rx) - 1; dx <= Math.ceil(rx) + 1; dx++) {
        const nx = dx / Math.max(1, rx)
        const ny = dy / Math.max(1, ry)
        const edge = (noise((cx + dx) * 0.25, (cy + dy) * 0.35) - 0.5) * 0.72
        if (nx * nx + ny * ny <= 0.92 + edge && hash(cx + dx * 3, cy + dy * 7) < 0.78) {
          const isMaple = noise((cx + dx) * 0.18 + 2, (cy + dy) * 0.22) + (redBias - 0.5) * 0.55 > 0.52
          f.put(
            cx + dx,
            cy + dy,
            isMaple ? FG.ACCENT : FG.LEAF,
            clamp(0.58 - ny * 0.25 - nx * 0.12, 0.22, 0.9),
            -0.35,
          )
        }
      }
    }
  }

  // Right Xiangjiang riverside stone promenade balustrade & warm pier lamp (ux = 102..138)
  const rStart = Math.round(102 * K)
  for (let x = rStart; x < CW; x++) {
    const t = (x - rStart) / (CW - rStart)
    const yt = Math.round(shoreU(x / K) * K)
    const ry = yt - Math.round(lerp(5, 11, t))
    f.put(x, ry, FG.STONE, 0.92, 0.3)
    f.put(x, ry + 1, FG.STONE, 0.58, -0.2)
    if ((x - rStart) % 9 === 4) {
      f.rect(x, ry + 2, 2, Math.max(2, yt - ry - 2), FG.STONE, 0.62, 0.3)
    }
  }
  const px = Math.round(128 * K)
  const py = Math.round(92 * K)
  f.rect(px - 1, py - 2, 12, 2, FG.STONE, 0.94, -0.3)
  for (let y = py; y < SH; y++) {
    for (let dx = 0; dx < 10; dx++) {
      f.put(px + dx, y, FG.STONE, dx < 6 ? 0.78 : 0.44, dx < 6 ? -0.5 : 0.6)
    }
  }

  return { mat: f.mat, shade: f.shade, turn: f.turn, glow: f.glow }
}

/**
 * Iconic Changsha Orange Isle Weekend Fireworks (橘子洲头烟花) & IFS aviation beacon strictly at night!
 */
function drawSkyDynamic(ctx: DynamicDrawContext) {
  const { tone, spot, spotSlot, H, t, night, mist, rain, snow } = ctx
  const glowGate = smooth(0.28, 0.88, Math.max(night, smooth(18.5, 19.5, H))) * (1 - mist * 0.45)
  if (glowGate < 0.08) return

  const pulse = 0.5 + 0.5 * Math.sin(t * 2.8)
  if (pulse > 0.35) {
    const i = Math.round(13.5 * K) * CW + Math.round(IFS_T1_U * K)
    tone[i] = Math.max(tone[i] as number, 2.75 + pulse * 0.5)
    spot[i] = Math.max(spot[i] as number, 1.6 * glowGate)
    spotSlot[i] = 1
  }

  if (rain > 0.35 || snow > 0.35) return
  const bursts: Array<[number, number, number, number, number]> = [
    [94, 46.0, 13, 0.0, 2],
    [117, 47.5, 11, 0.45, 3],
    [106, 51.0, 9, 0.78, 2],
  ]
  for (const [bu, byu, maxR, phaseOff, slot] of bursts) {
    const cyc = (t * 0.22 + phaseOff) % 1
    if (cyc > 0.94) continue
    const expand = Math.pow(clamp(cyc / 0.65, 0, 1), 0.55)
    const fade = cyc < 0.58 ? 1 : clamp(1 - (cyc - 0.58) / 0.36, 0, 1)
    const r = maxR * expand
    const bcx = Math.round(bu * K)
    const bcy = Math.round(byu * K)
    const rays = 12
    for (let k = 0; k < rays; k++) {
      const a = (k / rays) * Math.PI * 2 + phaseOff * 3.1
      for (const frac of [0.58, 1.0]) {
        const px = Math.round(bcx + Math.cos(a) * r * frac)
        const py = Math.round(bcy + Math.sin(a) * r * frac + expand * expand * 2.5)
        if (px < 0 || px >= CW || py < 0 || py >= Math.round(SHORE * K)) continue
        const i = py * CW + px
        const lum = fade * glowGate * (frac > 0.8 ? 1.0 : 0.7)
        tone[i] = Math.max(tone[i] as number, 2.2 + lum * 0.95)
        spot[i] = Math.max(spot[i] as number, 1.55 * lum)
        spotSlot[i] = slot
      }
    }
  }
}

export const changshaScene: ScenePreset = {
  id: "changsha",
  nameZh: "长沙",
  nameEn: "Changsha",
  taglineZh: "岳麓望湘江 · 橘子洲大桥 · 国金双子塔",
  taglineEn: "Xiangjiang · Orange Isle Bridge · IFS Towers",
  // Slot 1: IFS silver-blue glass; Slot 2: Warm tower lights & golden Orange Isle fireworks; Slot 3: Restrained crimson autumn maples (pigment day) & coral fireworks!
  spotColors: [
    { hex: "9bc5e3", nightHex: "72dbff", mode: "both" },
    { hex: "efb95c", nightHex: "ffd268", mode: "emissive" },
    { hex: "b84836", nightHex: "ff6654", mode: "both" },
  ],
  fgColors: {
    stone: "a4a199",
    leaf: "48724e",
    wood: "644e40",
    accent: "be503c", // Authentic muted Yuelu crimson maple leaves!
    accentNight: "5e2e28",
    accentEmissive: false,
  },
  shoreY: SHORE,
  hasWater: true,
  buildLand,
  buildBank,
  buildForeground,
  drawSkyDynamic,
}
