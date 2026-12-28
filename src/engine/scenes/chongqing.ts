import { CW, hash, K, lerp, noise, ridge, SH, smooth, unit } from "../core"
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
 * Chongqing — Real Single Vantage Point (Jiangbeizui Grand Theatre riverbank looking south toward
 * Chaotianmen confluence of the Yangtze & Jialing Rivers):
 * - Hero Left-Center (ux = 12..72): Raffles City Chongqing (重庆朝天门来福士广场) — Moshe Safdie's
 *   unmistakable 8 curved "Setting Sail" glass skyscrapers crowned by the iconic 300m-long curved
 *   horizontal Crystal Conservatory skybridge ("Horizontal Skyscraper" / 空中水晶连廊) spanning
 *   across the 4 central front towers at 250m! Zero faux-antique clichés — pure 8D cyberpunk!
 * - Hero Right (ux = 76..138, safely below top-right temp!): Dongshuimen Yangtze River Bridge
 *   (东水门长江大桥) — iconic CHINA-RED shuttle-shaped single-pylon cable-stayed bridge (Slot 3).
 * - Photographic Foreground: Jiangbeizui modern granite stepped river promenade + sleek stainless-glass
 *   waterfront railing + right Chongqing banyan (黄葛树) & glowing modern riverside lamp post!
 */
const SHORE = 73

const NANSHAN_RIDGE = ridge([
  -10, 62, 16, 58, 42, 57, 74, 59, 102, 56, 128, 53, 150, 56,
])

/**
 * Draws a single iconic curved "sail" tower of Raffles City Chongqing.
 * `bendPx` gives the authentic gentle wind-billowing forward curve of Safdie's sail facade.
 */
function drawRafflesSailTower(
  p: ReturnType<typeof createPainter>,
  cx: number,
  yTop: number,
  yBase: number,
  halfW: number,
  bendPx: number,
  seed: number,
  isHeroBack: boolean,
) {
  const h = Math.max(1, yBase - yTop)
  for (let y = yTop; y < yBase; y++) {
    const t = (y - yTop) / h // 0 at curved sail tip .. 1 at podium
    // Subtle graceful curved sail sway (widest swell near mid-lower body, slender curved crown)
    const curveShift = Math.round(Math.sin(t * Math.PI) * bendPx)
    const hw = Math.max(2, Math.round(halfW * lerp(0.72, 1.04, Math.pow(t, 0.55))))
    const rowCx = cx + curveShift

    for (let dx = -hw; dx <= hw; dx++) {
      // Gently sloped sail crown bevel at top 6 pixels
      if (y < yTop + 6 && ((bendPx >= 0 && dx < -hw + (yTop + 6 - y)) || (bendPx < 0 && dx > hw - (yTop + 6 - y)))) {
        continue
      }
      const x = rowCx + dx
      const nx = dx / Math.max(1, hw)
      const isOuterRib = Math.abs(dx) === hw
      const isSailSpine = dx === 0 || (Math.abs(dx) % 4 === 0 && hw >= 5)
      const isCrownBand = y <= yTop + 2

      if (isOuterRib || isCrownBand) {
        p.put(x, y, M.METAL, nx < 0 ? 2.42 : 1.72, nx * 0.78)
        p.tint(x, y, isHeroBack ? 0.62 : 0.48, isCrownBand ? 0.96 : 0.65, 1)
      } else if (!isSailSpine && y % 3 === 1 && hash(x * 7 + seed, y * 13) < 0.58) {
        p.put(x, y, M.GLASS, 0.46)
        p.tint(x, y, 0, 0.86, 2) // Warm golden interior office/residence lights at night
      } else {
        const shade = lerp(2.15, 1.12, (nx + 1) * 0.5) + (isSailSpine ? 0.16 : 0)
        p.put(x, y, nx < 0.2 ? M.WALL : M.SIDE, shade, nx * 0.82)
        if (nx < 0.3 || isSailSpine) p.tint(x, y, isHeroBack ? 0.42 : 0.32, 0, 1)
      }
    }
  }
}

/**
 * Raffles City Chongqing (朝天门来福士广场) — 8 curved sail towers + Chaotianmen prow podium +
 * the unmistakable 300m arched Crystal Skybridge ("The Crystal" / 空中水晶连廊) spanning across
 * the 4 central front towers!
 */
function drawRafflesCity(p: ReturnType<typeof createPainter>, shoreU: number) {
  const yWater = Math.round(shoreU * K)
  const yPodium = Math.round((shoreU - 6.8) * K)

  // 1. Back row: 2 soaring 354m tall sail towers rising proudly behind the Crystal Skybridge!
  drawRafflesSailTower(p, Math.round(35 * K), Math.round(14.5 * K), yPodium, 7.5, -2.5, 711, true)
  drawRafflesSailTower(p, Math.round(49 * K), Math.round(15.5 * K), yPodium, 7.5, 2.5, 712, true)

  // 2. Flanking outer wings: 2 shorter curved sail towers completing the 8-tower fleet
  drawRafflesSailTower(p, Math.round(11 * K), Math.round(36 * K), yPodium, 5.5, -2.0, 713, false)
  drawRafflesSailTower(p, Math.round(71 * K), Math.round(37 * K), yPodium, 5.5, 2.0, 714, false)

  // 3. Front row: 4 iconic 250m curved sail towers carrying the Crystal Skybridge across their tops!
  const frontTopY = Math.round(32.5 * K)
  const frontXs = [Math.round(21 * K), Math.round(33 * K), Math.round(47 * K), Math.round(59 * K)]
  for (let i = 0; i < frontXs.length; i++) {
    const bend = i < 2 ? -2.0 : 2.0
    drawRafflesSailTower(p, frontXs[i]!, frontTopY, yPodium, 6.2, bend, 720 + i, false)
  }

  // 4. SIGNATURE HERO: 300m Curved Horizontal Crystal Skybridge (空中水晶连廊, ux = 17.5..63.5, uy = 28..33)
  // Spans horizontally across the crowns of all 4 front sail towers with curved cantilever tips & diagrid glass!
  const bx0 = Math.round(17.5 * K)
  const bx1 = Math.round(63.5 * K)
  const bMid = (bx0 + bx1) * 0.5
  const bHalf = (bx1 - bx0) * 0.5
  for (let x = bx0; x <= bx1; x++) {
    const nf = (x - bMid) / bHalf // -1..1
    // Gentle graceful upward arch & rounded aerodynamic cantilever nose tips
    const arch = Math.round((1 - nf * nf) * 3.0)
    const tipTaper = Math.abs(nf) > 0.88 ? Math.round(((Math.abs(nf) - 0.88) / 0.12) * 3.0) : 0
    const yTop = frontTopY - 9 - arch + tipTaper
    const yBot = frontTopY + 1 - arch - Math.floor(tipTaper * 0.6)

    for (let y = yTop; y <= yBot; y++) {
      const vt = (y - yTop) / Math.max(1, yBot - yTop)
      const isShellRim = y === yTop || y === yTop + 1 || y === yBot
      const isDiagrid = (x + y) % 5 === 0 || (x - y + 400) % 5 === 0
      if (isShellRim) {
        p.put(x, y, M.METAL, y <= yTop + 1 ? 2.52 : 1.55, nf * 0.35)
        // Bright crisp white-cyan glass shell outline + luminous night skybridge strip (Slot 1)
        p.tint(x, y, 0.72, 0.98, 1)
      } else if (isDiagrid) {
        p.put(x, y, M.METAL, 2.25, 0)
        p.tint(x, y, 0.58, 0.76, 1)
      } else {
        // Warm golden interior sky-garden observatory & lounge glowing brightly inside The Crystal!
        p.put(x, y, M.GLASS, vt < 0.5 ? 0.56 : 0.48)
        p.tint(x, y, 0.32, 0.98, 2)
      }
    }
  }

  // 5. Chaotianmen Confluence Ship-Prow Stone Podium & Two-Rivers Waterfront Steps (朝天门广场船头)
  const pLeft = Math.round(4 * K)
  const pRight = Math.round(77 * K)
  for (let x = pLeft; x <= pRight; x++) {
    const f = (x - pLeft) / Math.max(1, pRight - pLeft)
    const prowLift = Math.round(Math.sin(f * Math.PI) * 3.0)
    for (let y = yPodium - prowLift; y < yWater; y++) {
      const isTerraceBand = (y - yPodium) % 4 === 0
      // Restrained rhythmic glass mall windows (avoid thick solid yellow picket-fence bars at night!)
      const isMallGlass = y === yPodium + 2 && x % 5 >= 1 && x % 5 <= 2 && hash(x * 3, y) < 0.75
      if (isMallGlass) {
        p.put(x, y, M.GLASS, 0.45)
        p.tint(x, y, 0.1, 0.72, 2)
      } else {
        p.put(x, y, isTerraceBand ? M.WALL : M.SIDE, isTerraceBand ? 1.88 : 1.18, (f - 0.5) * 0.5)
      }
    }
    if (x % 9 === 4) {
      p.put(x, yWater - 2, M.GLASS, 0.48)
      p.tint(x, yWater - 2, 0.12, 0.78, 2)
    }
  }
}

/**
 * Dongshuimen Yangtze River Bridge (东水门长江大桥) — Iconic CHINA-RED shuttle-shaped single-pylon
 * cable-stayed road + monorail bridge with bold solid truss deck, stout river pier, and crisp
 * high-contrast fanning stay cables clearly visible in BOTH bright daylight AND night!
 */
function drawDongshuimenBridge(p: ReturnType<typeof createPainter>, pylonU: number, shoreU: number) {
  const px = Math.round(pylonU * K)
  const deckY = Math.round((shoreU - 7.8) * K)
  const topY = Math.round(44.0 * K)
  const waterY = Math.round(shoreU * K)
  const startX = Math.round(74 * K)

  // 1. Dense, crisp fanning harp steel stay cables drawn FIRST (clear dark steel by day, cool-white glint at night!)
  for (let i = 1; i <= 8; i++) {
    const attachY = topY + 3 + i * 4
    const deckOff = i * 8 + 7
    const lx = px - deckOff
    const rx = px + deckOff
    if (lx >= startX) {
      p.line(px - 2, attachY, lx, deckY, M.SIDE, 0.92, 1, 0)
      p.line(px - 2, attachY + 1, lx, deckY + 1, M.METAL, 1.95, 1, 0)
    }
    if (rx < CW) {
      p.line(px + 2, attachY, rx, deckY, M.SIDE, 0.88, 1, 0)
      p.line(px + 2, attachY + 1, rx, deckY + 1, M.METAL, 1.88, 1, 0)
    }
  }
  // Subtle luminous night cable-stay highlight nodes near pylon
  for (let i = 1; i <= 7; i++) {
    const ay = topY + 4 + i * 4
    for (let s = 1; s <= 4; s++) {
      const f = s / 5
      const xl = Math.round(lerp(px - 2, px - (i * 8 + 7), f))
      const xr = Math.round(lerp(px + 2, px + (i * 8 + 7), f))
      const yy = Math.round(lerp(ay, deckY, f))
      if (xl >= startX) p.tint(xl, yy, 0.15, 0.58, 1)
      if (xr < CW) p.tint(xr, yy, 0.15, 0.58, 1)
    }
  }

  // 2. Bold double-deck road & Line-6 monorail steel Warren truss spanning across the river!
  p.rect(startX, deckY, CW - startX, 2, M.WALL, 1.85, 0)
  p.rect(startX, deckY + 2, CW - startX, 3, M.SIDE, 0.72, 0)
  p.rect(startX, deckY + 5, CW - startX, 2, M.METAL, 1.45, 0)
  for (let x = startX + 1; x < CW - 1; x++) {
    // Open truss diagonal bracing struts & warm bridge highway lamps
    if ((x - startX) % 6 === 0) p.rect(x, deckY + 2, 1, 3, M.METAL, 1.68, 0)
    if ((x - startX) % 6 === 3) {
      p.put(x, deckY - 1, M.GLASS, 0.52)
      p.tint(x, deckY - 1, 0.12, 0.94, 2)
    }
  }

  // 3. Solid concrete river piers grounding the bridge firmly into the Yangtze River!
  for (const pierX of [px, Math.round(80 * K), Math.round(128 * K)]) {
    const pw = pierX === px ? 11 : 6
    const half = Math.floor(pw / 2)
    for (let y = deckY + 5; y < waterY; y++) {
      for (let dx = -half; dx <= half; dx++) {
        const isL = dx < 1
        p.put(pierX + dx, y, isL ? M.WALL : M.SIDE, isL ? 1.55 : 0.96, isL ? -0.4 : 0.45)
      }
    }
  }

  // 4. Signature CHINA-RED curved shuttle-shaped pylon seated solidly ON the pier & truss deck (Slot 3)!
  for (let y = topY; y <= deckY + 6; y++) {
    const t = (y - topY) / Math.max(1, deckY + 5 - topY)
    const spread = Math.round(Math.sin(t * Math.PI * 0.94) * 6.8 + 1.5)
    for (const side of [-1, 1]) {
      const rx = px + side * spread
      p.put(rx, y, M.METAL, side < 0 ? 2.15 : 1.52, side * 0.5)
      p.put(rx - side, y, M.WALL, side < 0 ? 1.85 : 1.24, side * 0.4)
      p.tint(rx, y, 0.95, 0.78, 3)
      p.tint(rx - side, y, 0.9, 0.65, 3)
    }
    if (y === topY + 2 || y === Math.round(lerp(topY, deckY, 0.45)) || y === deckY + 1) {
      for (let dx = -spread; dx <= spread; dx++) {
        p.put(px + dx, y, M.METAL, 1.98, 0)
        p.tint(px + dx, y, 0.94, 0.76, 3)
      }
    }
  }
}

function buildLand() {
  const p = createPainter()

  // 1. Distant Nanshan Mountain misty ridge across the Yangtze River
  for (let x = 0; x < CW; x++) {
    const ux = unit(x)
    const ridgeY = NANSHAN_RIDGE(ux) + (noise(ux / 3.8, 9) - 0.5) * 1.6
    for (let y = 0; y < SHORE * K; y++) {
      if (unit(y) >= ridgeY) {
        p.put(x, y, M.FAR, 1.32 + (unit(y) - ridgeY) * 0.015, 0)
      }
    }
  }

  // 2. Supporting Yuzhong Peninsula & Nanbin Road skyline towers flanking Raffles City
  for (const [ux, uw, topY, seed] of [
    [0, 6.5, 45, 731],
    [77, 6.5, 49, 732],
    [85, 6.5, 52, 733],
    [118, 6.5, 51, 734],
    [126, 7.0, 54, 735],
    [134, 5.5, 57, 736],
  ]) {
    p.tower({ ux, uw, topY, baseY: SHORE, seed, toneFront: 1.66, toneSide: 1.05, winDensity: 0.54 })
  }

  // 3. Hero Left-Center: Raffles City Chongqing 8 curved sail towers + 300m Crystal Skybridge!
  drawRafflesCity(p, SHORE)

  // 4. Hero Right: China-red Dongshuimen Yangtze River Bridge!
  drawDongshuimenBridge(p, 104, SHORE)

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
  b.fillBottom((u) => 104.8 - smooth(38, -6, u) * 4.4 - smooth(92, 142, u) * 6.0, 2)
  return b.bank
}

/**
 * Authentic Jiangbeizui Confluence Promenade photographic foreground:
 * - Right hero framing (ux = 92..138): broad Chongqing grey-stone river terrace steps + sleek dark
 *   architectural riverside lamp post (glowing warm gold at night!) + gnarled mountain-city yellow
 *   banyan (黄葛树) boughs reaching gracefully from the right edge!
 * - Left balancing framing (ux = 0..42): Jiangbeizui modern granite waterfront promenade with
 *   clean stainless-steel cable handrail framing Raffles City cleanly!
 */
function buildForeground() {
  const f = createForegroundPainter()

  const quayU = (u: number) =>
    104.6 -
    smooth(40, -6, u) * 4.6 -
    smooth(92, 142, u) * 6.0 +
    (noise(u / 11, 21) - 0.5) * 0.28
  f.fillLedge(quayU, FG.STONE, 0.86, 0.48, 2)

  // 1. Left modern Jiangbeizui granite promenade & sleek horizontal railing (ux = 0..38)
  const leftEnd = Math.round(38 * K)
  for (let x = 0; x <= leftEnd; x++) {
    const t = x / leftEnd
    const yt = Math.round(quayU(x / K) * K)
    const railY = yt - Math.round(lerp(12, 6, t))
    f.put(x, railY, FG.STONE, 0.94, -0.35)
    f.put(x, railY + 1, FG.WOOD, 0.62, 0.25)
    if (railY + 5 < yt) f.put(x, railY + 5, FG.STONE, 0.72, -0.2)
    if (x % 14 === 5) {
      f.rect(x, railY + 2, 2, Math.max(2, yt - railY - 2), FG.WOOD, 0.56, -0.25)
    }
  }

  // 2. Right broad Chongqing sandstone river steps (山城梯坎) + sleek observation balustrade (ZERO lollipop tree!)
  for (const [startU, y0U, y1U] of [
    [92, 103.8, 98.4],
    [106, 100.4, 94.4],
    [120, 97.0, 90.6],
  ]) {
    const x0 = Math.round(startU * K)
    for (let x = x0; x < CW; x++) {
      const yt = Math.round(lerp(y0U * K, y1U * K, (x - x0) / Math.max(1, CW - x0)))
      for (let y = yt; y < SH; y++) {
        const d = y - yt
        f.put(x, y, FG.STONE, d < 2 ? 0.88 : d === 2 ? 0.34 : 0.54, d < 2 ? -0.35 : 0.45)
      }
    }
  }
  // Right stepped stone & steel observation railing framing Dongshuimen Bridge cleanly (unobstructed!)
  const rRailStart = Math.round(98 * K)
  for (let x = rRailStart; x < CW; x++) {
    const t = (x - rRailStart) / Math.max(1, CW - rRailStart)
    const yt = Math.round(lerp(100.4 * K, 90.6 * K, t))
    const ry = yt - Math.round(lerp(6, 11, t))
    f.put(x, ry, FG.STONE, 0.92, 0.3)
    f.put(x, ry + 1, FG.WOOD, 0.54, -0.2)
    if ((x - rRailStart) % 12 === 5) f.rect(x, ry + 2, 2, Math.max(2, yt - ry - 2), FG.WOOD, 0.56, 0.25)
  }

  // Sleek modern Jiangbeizui riverfront architectural light pier glowing warm amber at night (ux = 126)
  const lx = Math.round(126 * K)
  const ly = Math.round(92 * K)
  f.rect(lx - 5, ly - 1, 11, 20, FG.STONE, 0.74, -0.35)
  f.rect(lx - 6, ly - 3, 13, 2, FG.STONE, 0.92, -0.3)
  f.rect(lx - 2, ly - 17, 5, 14, FG.WOOD, 0.52, -0.3)
  f.rect(lx - 2, ly - 15, 5, 5, FG.ACCENT, 0.92, 0, 1.0)
  f.rect(lx - 3, ly - 18, 7, 2, FG.STONE, 0.92, -0.25)

  return { mat: f.mat, shade: f.shade, turn: f.turn, glow: f.glow }
}

/** Gentle pulsing river-confluence beacon & shimmering Crystal Skybridge lights at night! */
function drawSkyDynamic(ctx: DynamicDrawContext) {
  const { tone, spot, spotSlot, H, t, night, mist } = ctx
  const glowGate = smooth(0.24, 0.85, Math.max(night, smooth(18.2, 19.2, H))) * (1 - mist * 0.35)
  if (glowGate < 0.06) return

  // Flowing cyan-gold shimmer travelling across the 300m Crystal Skybridge at night
  const x0 = Math.round(19 * K)
  const x1 = Math.round(62 * K)
  const yMid = Math.round(29 * K)
  const waveX = x0 + Math.round(((t * 14) % (x1 - x0)))
  for (let dx = -6; dx <= 6; dx++) {
    const x = waveX + dx
    if (x < x0 || x > x1) continue
    const boost = 1 - Math.abs(dx) / 7
    const i = yMid * CW + x
    tone[i] = Math.max(tone[i] as number, 2.35 + boost * 0.65)
    spot[i] = Math.max(spot[i] as number, (1.1 + boost * 0.65) * glowGate)
    spotSlot[i] = 1
  }
}

/** Yangtze & Jialing Two-Rivers sightseeing cruise gliding past Chaotianmen! */
function drawWaterDynamic(ctx: DynamicDrawContext) {
  const { tone, t, night, lamp, rain, wind, sto, waterY } = ctx
  const bx = Math.round(((15 + t * 1.45) % 156 - 18) * K)
  const bob = Math.max(rain, wind) > 0.4 && Math.sin(t * 5.235) > 0 ? 1 : 0
  const by = waterY + 11 * K + bob
  const deck = lerp(2.45, 1.35, Math.max(night, sto * 0.55))
  const hull = lerp(0.55, 0.22, night)
  const put = (x: number, y: number, v: number) => {
    if (x >= 0 && x < CW && y >= waterY && y < SH) tone[y * CW + x] = v
  }
  for (let x = 2; x < 30; x++) put(bx + x, by, hull)
  for (let x = 4; x < 28; x++) put(bx + x, by + 1, hull * 0.7)
  for (let x = 6; x < 25; x++) put(bx + x, by - 1, lamp > 0.35 ? 3.1 : deck)
  for (let x = 9; x < 21; x++) put(bx + x, by - 2, deck)
}

export const chongqingScene: ScenePreset = {
  id: "chongqing",
  nameZh: "重庆",
  nameEn: "Chongqing",
  taglineZh: "朝天门来福士 · 空中水晶连廊 · 两江交汇",
  taglineEn: "Raffles City · Crystal Skybridge · Two Rivers",
  // Slot 1: Raffles City ice-blue sail glass & Crystal Skybridge; Slot 2: Warm golden interior lights; Slot 3: China-red Dongshuimen Bridge!
  spotColors: [
    { hex: "9ecae8", nightHex: "6ee0ff", mode: "both" },
    { hex: "f0b858", nightHex: "ffce68", mode: "emissive" },
    { hex: "c8382e", nightHex: "ef4a3e", mode: "both" },
  ],
  fgColors: {
    stone: "9d9b95",
    leaf: "48724e",
    wood: "5a524c",
    accent: "dfa450",
    accentNight: "ffd06e",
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
