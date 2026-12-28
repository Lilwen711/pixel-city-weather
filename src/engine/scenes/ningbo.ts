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
 * Ningbo — Real Single Vantage Point (Sanjiangkou / Three-River Confluence looking toward Old Bund):
 * - Hero Left-Center (ux = 36): Ningbo Old Bund Century-Old Gothic Catholic Church (江北天主教堂,
 *   1872) — slender grey-white Gothic bell-tower spire & warm brick arches (Slot 3 pale Gothic stone +
 *   Slot 2 terracotta-red roof accents), flanked by Ningbo Wealth Centre (宁波财富中心, ux = 56, Slot 1)!
 * - Hero Right Spanning Sanjiangkou (ux = 74..138, safely below top-right temp!): Ningbo Bund Bridge
 *   (外滩大桥) — unmistakable leaning white triangular cable-stayed arch bridge (Slot 3)!
 * - Photographic Foreground: Historic Sanjiangkou granite wharf steps, vintage cast-bronze maritime
 *   mooring bollard with heavy harbour chain corner, and overarching evergreen Ningbo camphor boughs!
 */
const SHORE = 73

/**
 * Ningbo Old Bund Gothic Catholic Church (宁波老外滩天主教堂, 1872, ux = 35, uy = 24..73):
 * Authentic broad grey-stone Neo-Gothic basilica facade with twin flanking buttress gables,
 * pointed lancet windows, rose window oculus, dark slate roof, and tall central bell-tower spire!
 * (ZERO "rocket with red fins" silhouette!)
 */
function drawOldBundChurch(p: ReturnType<typeof createPainter>, centerU: number, baseU: number) {
  const cx = Math.round(centerU * K)
  const yBase = Math.round(baseU * K)

  // 1. Broad weathered grey-brick Neo-Gothic basilica nave & twin flanking buttress bays (34px wide)
  const naveHW = 16
  const naveH = 22
  for (let y = yBase - naveH; y < yBase; y++) {
    for (let dx = -naveHW; dx <= naveHW; dx++) {
      const x = cx + dx
      const absDx = Math.abs(dx)
      const isButtress = absDx === naveHW || absDx === 8
      const isLancet = (absDx === 12 || absDx === 11) && y >= yBase - 14 && y <= yBase - 5
      const isDoor = absDx <= 2 && y >= yBase - 10
      const course = y % 4 === 0 ? -0.1 : 0
      if (isLancet || isDoor) {
        p.put(x, y, M.GLASS, 0.46)
        p.tint(x, y, 0.2, 0.94, 2)
      } else {
        const lit = dx < 2 ? 1.88 : 1.32
        p.put(x, y, dx < 2 ? M.WALL : M.SIDE, clamp(lit + (isButtress ? 0.16 : 0) + course, 0.85, 2.2), dx < 2 ? -0.35 : 0.45)
        p.tint(x, y, dx < 2 ? 0.48 : 0.3, 0.16, 3)
      }
    }
  }
  // Steep dark slate Gothic nave gable roofs (restrained charcoal-grey — NOT bright red rocket fins!)
  for (let j = 0; j < 7; j++) {
    for (let dx = -naveHW + j; dx <= naveHW - j; dx++) {
      p.put(cx + dx, yBase - naveH - 7 + j, M.SIDE, dx < 0 ? 1.25 : 0.78, dx < 0 ? -0.4 : 0.4)
    }
  }

  // 2. Stately central Gothic bell tower with pointed archway, rose window & louvered belfry
  const twHW = 6
  const twTop = yBase - 46
  for (let y = twTop; y < yBase; y++) {
    for (let dx = -twHW; dx <= twHW; dx++) {
      const x = cx + dx
      const isLeft = dx < 1
      const isEdge = Math.abs(dx) === twHW
      const isRose = Math.hypot(dx, y - (yBase - 24)) <= 2.3
      const isBelfry = Math.abs(dx) <= 1 && y >= twTop + 5 && y <= twTop + 14
      const isDoor = Math.abs(dx) <= 2 && y >= yBase - 11
      if (isRose || isBelfry || isDoor) {
        p.put(x, y, M.GLASS, 0.48)
        p.tint(x, y, 0.22, 0.96, 2)
      } else {
        p.put(x, y, isLeft ? M.WALL : M.SIDE, (isLeft ? 2.02 : 1.34) + (isEdge ? 0.14 : 0), isLeft ? -0.45 : 0.5)
        p.tint(x, y, isLeft ? 0.58 : 0.35, 0.22, 3)
      }
    }
  }
  // Pointed Gothic corner pinnacles flanking the belfry crown
  for (const dir of [-1, 1]) {
    p.line(cx + dir * twHW, twTop - 5, cx + dir * twHW, twTop, M.WALL, 2.05, 1, dir * 0.4)
  }
  // Steep dark-slate & stone Gothic needle spire with crisp sunlit/shaded split
  for (let j = 0; j < 19; j++) {
    const hw = Math.round(lerp(0, twHW, j / 18))
    for (let dx = -hw; dx <= hw; dx++) {
      p.put(cx + dx, twTop - 19 + j, dx < 0 ? M.ROOF : M.SIDE, dx < 0 ? 1.85 : 0.92, dx < 0 ? -0.55 : 0.55)
      if (dx < 0) p.tint(cx + dx, twTop - 19 + j, 0.45, 0.35, 3)
    }
  }
  // Crisp Gothic rooftop cross
  p.line(cx, twTop - 24, cx, twTop - 19, M.METAL, 2.48, 1, 0)
  p.line(cx - 2, twTop - 22, cx + 2, twTop - 22, M.METAL, 2.48, 1, 0)
}

/** Ningbo Wealth Centre (宁波财富中心) sculpted silver-blue modern tower beside Sanjiangkou (ux = 58). */
function drawWealthCentre(p: ReturnType<typeof createPainter>, centerU: number, baseU: number) {
  const cx = Math.round(centerU * K)
  const yTop = Math.round(23 * K)
  const yBase = Math.round(baseU * K)
  const totalH = yBase - yTop
  for (let y = yTop; y < yBase; y++) {
    const t = (y - yTop) / totalH
    const hw = Math.round(lerp(6.5, 9.2, Math.pow(t, 0.75)))
    for (let dx = -hw; dx <= hw; dx++) {
      if (t < 0.08 && dx > hw - Math.round((1 - t / 0.08) * 6)) continue
      const x = cx + dx
      const isLeft = dx < 1
      if (Math.abs(dx) === hw || dx === 1) {
        p.put(x, y, M.METAL, isLeft ? 2.38 : 1.55, isLeft ? -0.5 : 0.6)
        p.tint(x, y, 0.56, t < 0.2 ? 0.88 : 0.25, 1)
      } else if (y % 3 === 1 && hash(x * 7 + 9, y * 11) < 0.58) {
        p.put(x, y, M.GLASS, 0.45)
        p.tint(x, y, 0, 0.85, 2)
      } else {
        p.put(x, y, isLeft ? M.WALL : M.SIDE, isLeft ? 2.02 : 1.2, isLeft ? -0.55 : 0.62)
        if (isLeft) p.tint(x, y, 0.4, 0, 1)
      }
    }
  }
}

/**
 * Ningbo Bund Bridge (宁波外滩大桥) — Iconic leaning white triangular single-pylon cable-stayed
 * bridge with bold backlit steel contrast so BOTH the tilted A-pylon AND fanning harp stay cables
 * read crisply against bright daytime clouds as well as glowing brightly at night!
 */
function drawNingboBundBridge(p: ReturnType<typeof createPainter>, pylonU: number, shoreU: number) {
  const px = Math.round(pylonU * K)
  const deckY = Math.round((shoreU - 6.4) * K)
  const topY = Math.round(43.5 * K)
  const waterY = Math.round(shoreU * K)
  const startX = Math.round(71 * K)
  const apexX = px + 8

  // 1. High-contrast fanning steel stay cables (dark backlit side + sunlit white strand for daytime pop!)
  for (let i = 1; i <= 7; i++) {
    const t = i / 8
    const ax = Math.round(lerp(apexX, px - 6, t * 0.72))
    const ay = Math.round(lerp(topY + 2, deckY - 6, t * 0.72))
    const lx = px - 12 - i * 6
    const rx = px + 14 + i * 6
    if (lx >= startX) {
      p.line(ax, ay, lx, deckY, M.SIDE, 0.85, 1, 0)
      p.line(ax + 1, ay, lx + 1, deckY, M.METAL, 2.15, 1, 0)
    }
    if (rx < CW) {
      p.line(ax + 3, ay, rx, deckY, M.SIDE, 0.82, 1, 0)
      p.line(ax + 4, ay, rx + 1, deckY, M.METAL, 2.05, 1, 0)
    }
  }

  // 2. Bold leaning triangular white steel arch pylon (with crisp shadow edge so it NEVER vanishes in clouds!)
  p.line(px - 11, deckY, apexX - 1, topY, M.SIDE, 0.88, 2, -0.5)
  p.line(px - 9, deckY, apexX, topY, M.METAL, 2.48, 2, -0.5)
  p.line(px + 13, deckY, apexX + 1, topY, M.SIDE, 0.82, 2, 0.5)
  p.line(px + 11, deckY, apexX, topY, M.METAL, 2.28, 2, 0.5)
  // Upper cross-strut bracing inside the leaning triangular pylon
  p.line(apexX - 3, topY + 12, apexX + 4, topY + 12, M.METAL, 2.2, 2, 0)
  for (let y = topY; y <= deckY; y++) {
    const f = (y - topY) / Math.max(1, deckY - topY)
    const lx = Math.round(lerp(apexX, px - 9, f))
    const rx = Math.round(lerp(apexX, px + 11, f))
    p.tint(lx, y, 0.78, 0.92, 3)
    p.tint(rx, y, 0.68, 0.82, 3)
  }

  // 3. Solid bridge deck & river piers
  p.rect(startX, deckY, CW - startX, 3, M.WALL, 2.15, 0)
  p.rect(startX, deckY + 3, CW - startX, 2, M.SIDE, 0.78, 0)
  for (const pierU of [84, 108]) {
    p.rect(Math.round(pierU * K) - 2, deckY + 4, 5, waterY - deckY - 3, M.SIDE, 0.95, 0)
  }
  for (let x = startX + 2; x < CW - 2; x += 8) {
    p.put(x, deckY - 1, M.GLASS, 0.5)
    p.tint(x, deckY - 1, 0, 0.88, 2)
  }
}

function buildLand() {
  const p = createPainter()

  // 1. Sanjiangkou modern skyline & Old Bund historic brick warehouses
  for (const [ux, uw, topY, seed] of [
    [1, 6.5, 51, 1701],
    [9, 7, 47, 1702],
    [18, 7, 50, 1703],
    [45, 6.5, 48, 1704],
    [68, 6.5, 51, 1705],
    [112, 6.5, 53, 1706],
    [122, 7, 56, 1707],
    [131, 6, 59, 1708],
  ]) {
    p.tower({ ux, uw, topY, baseY: SHORE, seed, toneFront: 1.72, toneSide: 1.08, winDensity: 0.56 })
  }

  drawOldBundChurch(p, 36, SHORE)
  drawWealthCentre(p, 58, SHORE)
  drawNingboBundBridge(p, 96, SHORE)

  p.urect(0, SHORE - 1.3, 138, 1.3, M.WALL, 1.68, 0)
  for (let ux = 4; ux < 135; ux += 6.5) {
    const x = Math.round(ux * K)
    const y = Math.round((SHORE - 1.8) * K)
    p.put(x, y, M.GLASS, 0.5)
    p.tint(x, y, 0, 0.86, 2)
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
  b.fillBottom((u) => 104.8 - smooth(42, -6, u) * 5.2 - smooth(98, 144, u) * 4.4, 2)
  return b.bank
}

/**
 * Authentic Ningbo Sanjiangkou Old Wharf photographic foreground:
 * - Left hero framing (ux = 0..44): historic carved granite maritime quay steps + heavy antique
 *   bronze mooring bollard & catenary harbour chain + vintage wharf bronze lantern (glowing warmly at night!)
 * - Right balancing framing (ux = 104..138): granite river edge + overarching evergreen Ningbo
 *   Camphor Tree (香樟树) boughs framing the right margin!
 */
function buildForeground() {
  const f = createForegroundPainter()

  const quayU = (u: number) =>
    104.6 -
    smooth(46, -6, u) * 6.0 -
    smooth(102, 144, u) * 4.2 +
    (noise(u / 13, 19) - 0.5) * 0.25
  f.fillLedge(quayU, FG.STONE, 0.88, 0.5, 2)

  // Left historic Sanjiangkou maritime granite pier & vintage bronze mooring bollard + hanging chain (ux = 0..40)
  const bollardA = Math.round(8 * K)
  const bollardB = Math.round(30 * K)
  const yA = Math.round(quayU(8) * K)
  const yB = Math.round(quayU(30) * K)
  // Graceful sagging catenary maritime iron chain slung between the two harbour bollards!
  for (let x = 0; x <= bollardB; x++) {
    const seg = x < bollardA ? x / bollardA : (x - bollardA) / (bollardB - bollardA)
    const sag = Math.sin(seg * Math.PI) * 5.5
    const cy = Math.round(lerp(x < bollardA ? yA - 7 : yA - 6, yB - 5, seg) + sag)
    if (x % 2 === 0) f.put(x, cy, FG.WOOD, 0.62, 0)
    f.put(x, cy + 1, FG.WOOD, 0.36, 0)
  }
  for (const [bx, by, sc] of [
    [bollardA, yA, 1.0],
    [bollardB, yB, 0.78],
  ]) {
    const rw = Math.round(8 * sc)
    const rh = Math.round(9 * sc)
    f.rect(bx - Math.floor(rw / 2) - 1, by - rh - 2, rw + 2, 3, FG.WOOD, 0.76, -0.3)
    f.rect(bx - Math.floor(rw / 2), by - rh + 1, rw, rh + 2, FG.WOOD, 0.54, -0.25)
  }
  // Vintage Old Bund wharf lamp post standing on the far-left granite quay corner (ux = 14, uy = 64..98)
  const lx = Math.round(14 * K)
  const postTop = Math.round(66 * K)
  const postBot = Math.round(quayU(14) * K)
  f.rect(lx - 3, postBot - 4, 7, 5, FG.WOOD, 0.6, -0.3)
  for (let y = postTop; y <= postBot - 4; y++) {
    f.put(lx - 1, y, FG.WOOD, 0.7, -0.45)
    f.put(lx, y, FG.WOOD, 0.52, 0)
    f.put(lx + 1, y, FG.WOOD, 0.36, 0.45)
  }
  for (let dy = -3; dy <= 3; dy++) {
    for (let dx = -3; dx <= 3; dx++) {
      if (dx * dx + dy * dy <= 9.5) {
        const isRim = dx * dx + dy * dy > 5
        f.put(lx + dx, postTop - 3 + dy, isRim ? FG.WOOD : FG.ACCENT, isRim ? 0.58 : 0.9, dx / 3, isRim ? 0.55 : 1.0)
      }
    }
  }
  f.rect(lx - 3, postTop - 7, 7, 1, FG.WOOD, 0.62, 0)

  // Right balancing historic Sanjiangkou stepped stone wharf pier & iron mooring cleat (ZERO lollipop tree blocking Bund Bridge!)
  for (const [startU, y0U, y1U] of [
    [98, 103.6, 98.6],
    [114, 100.2, 94.8],
  ]) {
    const x0 = Math.round(startU * K)
    for (let x = x0; x < CW; x++) {
      const yt = Math.round(lerp(y0U * K, y1U * K, (x - x0) / Math.max(1, CW - x0)))
      for (let y = yt; y < SH; y++) {
        const d = y - yt
        f.put(x, y, FG.STONE, d < 2 ? 0.9 : d === 2 ? 0.36 : 0.56, d < 2 ? -0.3 : 0.4)
      }
    }
  }
  // Matching right maritime bronze mooring bollard & short catenary harbour chain corner (ux = 126..138)
  const rbx = Math.round(126 * K)
  const rby = Math.round(97 * K)
  for (let x = rbx; x < CW; x++) {
    const seg = (x - rbx) / Math.max(1, CW - rbx)
    const cy = Math.round(rby - 6 + Math.sin(seg * Math.PI) * 4.5)
    if (x % 2 === 0) f.put(x, cy, FG.WOOD, 0.62, 0)
    f.put(x, cy + 1, FG.WOOD, 0.36, 0)
  }
  f.rect(rbx - 4, rby - 9, 9, 3, FG.WOOD, 0.76, -0.3)
  f.rect(rbx - 3, rby - 6, 7, 9, FG.WOOD, 0.54, -0.25)

  return { mat: f.mat, shade: f.shade, turn: f.turn, glow: f.glow }
}

/** Freight & harbour excursion boat cruising through Sanjiangkou confluence. */
function drawWaterDynamic(ctx: DynamicDrawContext) {
  const { tone, t, night, lamp, rain, wind, sto, waterY } = ctx
  const bx = Math.round(((46 + t * 1.6) % 154 - 16) * K)
  const bob = Math.max(rain, wind) > 0.4 && Math.sin(t * 5.235) > 0 ? 1 : 0
  const by = waterY + 11 * K + bob
  const deck = lerp(2.6, 1.3, Math.max(night, sto * 0.55))
  const hull = lerp(0.55, 0.22, night)
  const win = lerp(0.85, 3.2, lamp)
  const put = (x: number, y: number, v: number) => {
    if (x >= 0 && x < CW && y >= waterY && y < SH) tone[y * CW + x] = v
  }
  for (let x = 5; x < 23; x++) put(bx + x, by, deck)
  for (let x = 3; x < 25; x++) put(bx + x, by + 1, x % 3 === 0 ? win : deck * 0.82)
  for (let x = 1; x < 27; x++) put(bx + x, by + 2, hull)
}

export const ningboScene: ScenePreset = {
  id: "ningbo",
  nameZh: "宁波",
  nameEn: "Ningbo",
  taglineZh: "三江口 · 老外滩天主堂 · 外滩大桥",
  taglineEn: "Sanjiangkou · Old Bund Church · Bund Bridge",
  // Slot 1: Modern Wealth Centre cool silver-blue; Slot 2: Old Bund brick roofs & warm night lights; Slot 3: Gothic pale stone & white Bund Bridge
  spotColors: [
    { hex: "9bc4e2", nightHex: "74daff", mode: "both" },
    { hex: "c4523c", nightHex: "ffbe58", mode: "both" },
    { hex: "e4e2da", nightHex: "eef6ff", mode: "both" },
  ],
  fgColors: {
    stone: "a8a49a",
    leaf: "45704e",
    wood: "625042",
    accent: "d8aa56",
    accentNight: "ffd478",
    accentEmissive: true,
  },
  shoreY: SHORE,
  hasWater: true,
  buildLand,
  buildBank,
  buildForeground,
  drawWaterDynamic,
}
