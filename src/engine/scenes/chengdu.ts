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
 * Chengdu — Real Single Vantage Point (Jinjiang River near Hejiang Pavilion looking east):
 * - Hero Foreground-Mid: Anshun Covered Bridge (安顺廊桥, ux = 42..126) spanning the Jinjiang River
 *   with 3 graceful pale-stone arches, vermilion Ming-Qing timber colonnades (Slot 2), sweeping grey
 *   eaves trimmed with golden ridge cresting, and dazzling warm-gold reflections at night (Slot 1)!
 * - Hero Left Sky Corridor: 339 Sichuan TV Tower / Tianfu Panda Tower (339天府熊猫塔, ux = 25, 339m)
 *   rising slenderly with its twin saucer observation decks (cool silver by day, cyan-pink glow at night, Slot 3).
 * - Photographic Foreground: Left Jinjiang bluestone river steps + tall airy Sichuan emerald bamboo
 *   stalks & slender bamboo leaves framing the upper-left corner + right corner hibiscus & stone curb!
 */
const SHORE = 73
const PANDA_TOWER_U = 24

/** 339 Tianfu Panda Tower (四川广播电视塔, 339m) in the open left sky corridor. */
function drawPandaTower(p: ReturnType<typeof createPainter>, centerU: number, baseU: number) {
  const cx = Math.round(centerU * K)
  const yBase = Math.round(baseU * K)
  const yDeck = Math.round(31 * K)
  const yTip = Math.round(14 * K)

  // Slender broadcast antenna mast
  p.line(cx, yTip, cx, yDeck - 5, M.METAL, 2.38, 1, 0)
  p.rect(cx - 1, Math.round(21 * K), 3, 2, M.METAL, 2.35, 0)

  // Flared tripod concrete base legs tapering smoothly into the slender cylindrical shaft
  for (let y = yDeck + 4; y < yBase; y++) {
    const t = (y - yDeck) / Math.max(1, yBase - yDeck)
    const hw = Math.round(lerp(2.0, 5.2, Math.pow(t, 2.2)))
    for (let dx = -hw; dx <= hw; dx++) {
      const isHollow = t > 0.65 && Math.abs(dx) < Math.round((t - 0.65) * 8)
      if (isHollow) continue
      const nx = dx / Math.max(1, hw)
      p.put(cx + dx, y, nx < 0.1 ? M.WALL : M.SIDE, lerp(2.15, 1.12, (nx + 1) * 0.5), nx * 0.7)
    }
  }

  // Iconic twin circular saucer observation pods (cool silver-blue by day, crisp cyan-white night glow, Slot 3)
  for (const [dy, rx, ry] of [
    [-2, 7, 2],
    [2, 5, 2],
  ]) {
    const cy = yDeck + dy
    for (let j = -ry; j <= ry; j++) {
      const hw = Math.round(rx * Math.sqrt(Math.max(0, 1 - (j * j) / ((ry + 0.6) * (ry + 0.6)))))
      for (let dx = -hw; dx <= hw; dx++) {
        const isWin = j === 0 && Math.abs(dx) < hw
        p.put(cx + dx, cy + j, isWin ? M.GLASS : M.METAL, isWin ? 0.5 : dx < 0 ? 2.35 : 1.55, dx / rx)
        p.tint(cx + dx, cy + j, isWin ? 0.3 : 0.48, isWin ? 0.98 : 0.65, 3)
      }
    }
  }
}

/** Draws a classic Sichuan-style upturned eave roof (青灰瓦顶 + 金黄屋脊与夜景金光轮廓). */
function drawBridgeRoof(
  p: ReturnType<typeof createPainter>,
  cx: number,
  yTop: number,
  height: number,
  topHW: number,
  botHW: number,
) {
  for (let j = 0; j < height; j++) {
    const t = j / Math.max(1, height - 1)
    const hw = Math.round(lerp(topHW, botHW, Math.pow(t, 1.35)))
    for (let dx = -hw; dx <= hw; dx++) {
      const x = cx + dx
      const nx = dx / Math.max(1, hw)
      const lift = t > 0.55 && Math.abs(nx) > 0.66 ? Math.round((Math.abs(nx) - 0.66) * 10 * t) : 0
      const py = yTop + j - lift
      const isRidge = j <= 1 && Math.abs(dx) <= topHW + 1
      const isEaveRim = j === height - 1
      const rib = Math.abs(dx) % 3 === 0 ? -0.2 : 0
      const shade = isRidge ? 2.45 : isEaveRim ? 1.9 : lerp(1.72, 0.95, (nx + 1) * 0.5) + rib
      p.put(x, py, M.ROOF, clamp(shade, 0.6, 2.5), nx * 0.7)
      // Golden ridge crest & warm golden night floodlight outline (Slot 1)
      if (isRidge || isEaveRim || Math.abs(dx) >= hw - 1) {
        p.tint(x, py, isRidge ? 0.9 : 0.52, 0.95, 1)
      } else {
        p.tint(x, py, 0, 0.52, 1)
      }
    }
  }
}

/**
 * Anshun Covered Bridge (安顺廊桥) spanning the Jinjiang River (ux = 42..126, roof cleanly below
 * uy = 45 so it stays well clear of the top-right temperature numeral!).
 */
function drawAnshunBridge(p: ReturnType<typeof createPainter>, shoreU: number) {
  const x0 = Math.round(42 * K)
  const x1 = Math.round(126 * K)
  const cx = Math.round((x0 + x1) * 0.5) // ux = 84
  const yWater = Math.round(shoreU * K)
  const deckY = Math.round((shoreU - 9.5) * K)

  // 1. Stone bridge body with 3 graceful semi-circular open water arches!
  const archCenters = [Math.round(58 * K), cx, Math.round(110 * K)]
  const archRx = Math.round(11.5 * K)
  const archRy = Math.round(7.8 * K)
  for (let x = x0; x <= x1; x++) {
    for (let y = deckY; y < yWater; y++) {
      let inArch = false
      let onArchRim = false
      for (const ac of archCenters) {
        const dx = (x - ac) / archRx
        const dy = (yWater - y) / archRy
        const d2 = dx * dx + dy * dy
        if (d2 < 0.88) {
          inArch = true
          break
        }
        if (d2 >= 0.88 && d2 <= 1.06) onArchRim = true
      }
      if (inArch) continue
      const isDeckRim = y <= deckY + 1
      const course = y % 4 === 0 ? -0.14 : 0
      p.put(
        x,
        y,
        isDeckRim || onArchRim ? M.WALL : M.SIDE,
        clamp((isDeckRim ? 2.15 : onArchRim ? 2.05 : 1.55) + course, 0.8, 2.3),
        0,
      )
      // Warm night golden lights lining the underside of the 3 stone arches!
      if (onArchRim) p.tint(x, y, 0.18, 0.88, 1)
    }
  }

  // 2. Vermilion timber covered gallery running across the entire bridge deck (Slot 2)
  const galTop = deckY - 12
  for (let x = x0 + 4; x <= x1 - 4; x++) {
    const isPillar = (x - x0) % 6 === 0
    for (let y = galTop; y < deckY; y++) {
      const isWin = !isPillar && y >= galTop + 2 && y <= deckY - 3
      if (isWin) {
        p.put(x, y, M.GLASS, 0.5)
        p.tint(x, y, 0.25, 0.94, 1) // Warm glowing restaurant & corridor windows at night!
      } else {
        p.put(x, y, M.WALL, isPillar ? 1.55 : 1.28, -0.3)
        p.tint(x, y, 0.92, 0.26, 2) // Classic Sichuan vermilion timber (Slot 2)
      }
    }
  }
  // Long continuous corridor roof spanning the bridge
  drawBridgeRoof(p, cx, galTop - 6, 7, Math.round((x1 - x0) * 0.44), Math.round((x1 - x0) * 0.49))

  // 3. Central double-eave grand bridge pavilion (中楼重檐) + flanking side pavilions (左右翼亭)
  const midTop = galTop - 14
  for (let x = cx - 18; x <= cx + 18; x++) {
    const isPillar = (x - cx) % 6 === 0
    for (let y = midTop; y < galTop - 4; y++) {
      const isWin = !isPillar && y >= midTop + 2 && y <= galTop - 6
      if (isWin) {
        p.put(x, y, M.GLASS, 0.52)
        p.tint(x, y, 0.28, 0.98, 1)
      } else {
        p.put(x, y, x < cx ? M.WALL : M.SIDE, x < cx ? 1.52 : 1.1, x < cx ? -0.45 : 0.45)
        p.tint(x, y, 0.92, 0.28, 2)
      }
    }
  }
  drawBridgeRoof(p, cx, midTop - 8, 9, 10, 24)
  // Left & right wing pavilions flanking the bridge ends
  for (const wx of [x0 + 18, x1 - 18]) {
    for (let x = wx - 8; x <= wx + 8; x++) {
      for (let y = galTop - 9; y < galTop - 4; y++) {
        p.put(x, y, M.WALL, 1.4, 0)
        p.tint(x, y, 0.88, 0.45, 2)
      }
    }
    drawBridgeRoof(p, wx, galTop - 15, 7, 4, 13)
  }
}

function buildLand() {
  const p = createPainter()

  // 1. Chengdu Jinjiang riverfront skyline (kept modest behind Anshun Bridge & 339 Panda Tower)
  const skyline: Array<[number, number, number, number]> = [
    [1, 6.5, 50, 601],
    [9, 7, 47, 602],
    [32, 6.5, 51, 603],
    [41, 6, 54, 604],
    [52, 6.5, 53, 605],
    [66, 6, 52, 606],
    [116, 6.5, 54, 607],
    [126, 7, 57, 608],
  ]
  for (const [ux, uw, topY, seed] of skyline) {
    p.tower({
      ux,
      uw,
      topY,
      baseY: SHORE,
      seed,
      toneFront: 1.62,
      toneSide: 1.05,
      winStepX: 3,
      winStepY: 4,
      winDensity: 0.52,
      crown: seed % 2 === 0 ? "stepped" : "flat",
    })
  }

  // 2. Hero Left: 339 Tianfu Panda Tower
  drawPandaTower(p, PANDA_TOWER_U, SHORE)

  // 3. Riverfront trees & warm Jinjiang bank lights
  for (let ux = 1; ux < 44; ux += 3.5) {
    p.disc(Math.round(ux * K), Math.round((SHORE - 2) * K), 1.6 * K, M.TREE, 0.3 + hash(ux, 5) * 0.2)
  }
  p.urect(0, SHORE - 1.2, 138, 1.2, M.WOOD, 0.64, 0)

  // 4. Hero Right-Center: Anshun Covered Bridge
  drawAnshunBridge(p, SHORE)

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
  b.fillBottom((u) => 104.8 - smooth(36, -6, u) * 4.2 - smooth(112, 144, u) * 2.8, 2)
  return b.bank
}

/**
 * Authentic Chengdu Jinjiang Riverbank photographic foreground (Left bamboo frame + Right stone curb):
 * - Left hero framing (ux = 0..42): 2 broad angled Jinjiang bluestone riverfront steps + a cluster of
 *   slender, jointed Sichuan emerald bamboo stalks (修长翠竹) rising cleanly to uy = 46..104 with airy,
 *   pointed bamboo leaf clusters (letting sky & 339 Panda Tower breathe cleanly!)
 * - Right balancing framing (ux = 108..138): low carved stone riverside terrace edge + lush low green
 *   Chengdu hibiscus (木芙蓉) bush dotted with 5–6 understated pale-pink hibiscus blossoms!
 */
function buildForeground() {
  const f = createForegroundPainter()

  // 1. Low Jinjiang bluestone promenade step across bottom
  f.fillLedge(
    (u) =>
      104.6 -
      smooth(44, -6, u) * 5.2 -
      smooth(108, 144, u) * 3.8 +
      (noise(u / 11, 19) - 0.5) * 0.25,
    FG.STONE,
    0.85,
    0.46,
    2,
  )

  // Two angled bluestone riverfront terrace steps on the bottom-left (ux = 0..42)
  for (const [endU, y0U, y1U] of [
    [42, 99.6, 104.6],
    [26, 95.8, 101.6],
  ]) {
    const xEnd = Math.round(endU * K)
    for (let x = 0; x < xEnd; x++) {
      const t = x / xEnd
      const yt = Math.round(lerp(y0U * K, y1U * K, t))
      for (let y = yt; y < SH; y++) {
        const d = y - yt
        f.put(x, y, FG.STONE, d < 2 ? 0.9 : d === 2 ? 0.36 : 0.52, d < 2 ? -0.3 : -0.45)
      }
    }
  }

  // 2. Iconic Sichuan Emerald Bamboo grove (成都翠竹, ux = 1..19, uy = 46..102 — left of 339 Panda Tower!)
  const stalks: Array<[number, number, number, number]> = [
    // [baseUx, topUy, leanU, thick]
    [2.5, 45, 3.2, 2],
    [6.2, 50, 4.4, 2],
    [9.8, 56, 3.6, 1],
    [13.4, 64, 4.8, 1],
    [16.8, 74, 3.2, 1],
  ]
  for (const [ux, topU, leanU, thick] of stalks) {
    const x0 = ux * K
    const y0 = 100 * K
    const y1 = topU * K
    const h = y0 - y1
    for (let j = 0; j <= h; j++) {
      const frac = j / Math.max(1, h)
      const cx = x0 + leanU * K * Math.pow(frac, 1.45)
      const cy = y0 - j
      const isNode = j % 13 === 0
      for (let dx = 0; dx < thick; dx++) {
        f.put(cx + dx, cy, FG.LEAF, isNode ? 0.92 : dx === 0 ? 0.72 : 0.44, dx === 0 ? -0.5 : 0.5)
      }
      // Airy pointed bamboo leaf sprays sprouting cleanly from upper nodes!
      if (isNode && frac > 0.32) {
        for (const dir of [-1, 1]) {
          for (let b = 0; b < 3; b++) {
            const bLen = (4 + (b % 2) * 3) * K
            const angY = 0.25 + b * 0.28
            for (let s = 1; s <= bLen; s++) {
              const lf = s / bLen
              const lx = cx + dir * s * 0.9
              const ly = cy - (1 - lf) * 2 + s * angY * lf
              f.put(lx, ly, FG.LEAF, lerp(0.8, 0.42, lf), dir * 0.4)
            }
          }
        }
      }
    }
  }

  // 3. Right balancing low stone curb & Chengdu Hibiscus (蓉城木芙蓉, ux = 112..138)
  for (const [ux, uy, r] of [
    [134, 97.5, 5.2],
    [126, 99.5, 4.6],
    [118, 101.8, 3.8],
    [131, 92.5, 3.8],
  ]) {
    const cx = Math.round(ux * K)
    const cy = Math.round(uy * K)
    const rr = r * K * 0.72
    for (let dy = -Math.ceil(rr); dy <= Math.ceil(rr); dy++) {
      for (let dx = -Math.ceil(rr); dx <= Math.ceil(rr); dx++) {
        if (dx * dx + dy * dy <= rr * rr + (noise(cx + dx, cy + dy) - 0.5) * 5 && hash(cx + dx * 3, cy + dy * 5) < 0.85) {
          f.put(cx + dx, cy + dy, FG.LEAF, clamp(0.56 - (dy / rr) * 0.25, 0.24, 0.9), dx / rr)
        }
      }
    }
  }
  for (const [ux, uy] of [
    [131.5, 92.0],
    [134.5, 96.5],
    [126.2, 98.5],
    [118.5, 101.0],
    [129.0, 96.0],
  ]) {
    const bx = Math.round(ux * K)
    const by = Math.round(uy * K)
    f.put(bx, by, FG.ACCENT, 0.9, -0.3)
    f.put(bx + 1, by, FG.ACCENT, 0.74, 0.2)
    f.put(bx, by + 1, FG.ACCENT, 0.68, 0)
  }

  return { mat: f.mat, shade: f.shade, turn: f.turn, glow: f.glow }
}

/** Gentle pulsing beacon atop 339 Tianfu Panda Tower at night. */
function drawSkyDynamic(ctx: DynamicDrawContext) {
  const { tone, spot, spotSlot, H, t, night, mist } = ctx
  const glowGate = smooth(0.25, 0.85, Math.max(night, smooth(18.3, 19.3, H))) * (1 - mist * 0.4)
  if (glowGate < 0.08) return
  const pulse = 0.5 + 0.5 * Math.sin(t * 2.8)
  if (pulse > 0.35) {
    const cx = Math.round(PANDA_TOWER_U * K)
    const cy = Math.round(14 * K)
    const i = cy * CW + cx
    tone[i] = Math.max(tone[i] as number, 2.7 + pulse * 0.5)
    spot[i] = Math.max(spot[i] as number, 1.6 * glowGate)
    spotSlot[i] = 3
  }
}

export const chengduScene: ScenePreset = {
  id: "chengdu",
  nameZh: "成都",
  nameEn: "Chengdu",
  taglineZh: "锦江合江亭 · 安顺廊桥 · 339熊猫塔",
  taglineEn: "Jinjiang River · Anshun Bridge · 339 Tower",
  // Slot 1: Anshun Bridge golden ridges & warm night glow; Slot 2: Vermilion bridge colonnade; Slot 3: 339 Tower silver-cyan pods
  spotColors: [
    { hex: "d8a23e", nightHex: "ffcb5e", mode: "both" },
    { hex: "be382e", nightHex: "d2483a", mode: "pigment" },
    { hex: "9ec6e0", nightHex: "6ee2ff", mode: "both" },
  ],
  fgColors: {
    stone: "9e9d96",
    leaf: "4c7d56",
    wood: "6b5542",
    accent: "de96ae",
    accentNight: "6e4c5a",
    accentEmissive: false,
  },
  shoreY: SHORE,
  hasWater: true,
  buildLand,
  buildBank,
  buildForeground,
  drawSkyDynamic,
}
