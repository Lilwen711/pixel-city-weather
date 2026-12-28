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
 * Xi'an — Real Single Vantage Point (South Moat Promenade looking north straight at Yongningmen / 永宁门):
 * ZERO temple pagodas — China's one-of-a-kind monumental horizontal Imperial Fortress City Wall!
 * - Sweeping Full-Width Fortification (ux = 0..138, uy = 54..73): Xi'an Ming Dynasty Grey-Brick
 *   City Wall & projecting Barbican Bastion (永宁门瓮城) crowned with crisp crenelated battlements,
 *   glowing crimson palace lanterns along the parapet (Slot 2), and warm golden floodlights (Slot 1)!
 * - Hero Center-Left (ux = 26..72, uy = 27..54): Broad, stately Yongningmen Double-Eaved Archery
 *   Gatehouse (永宁门重檐歇山箭楼) — distinctly WIDE & horizontal (never a tall thin pagoda!) with
 *   authentic deep charcoal-grey clay-tile eaves, crimson timber gallery, two rows of archery embrasures,
 *   and a grand arched city gate portal!
 * - Front Water Crossing (ux = 34..64): White-stone 3-arch Moat Drawbridge (护城河三孔吊桥) reflected
 *   cleanly in the broad calm Xi'an City Moat!
 */
const SHORE = 73
const GATE_U = 49

/** Draws a broad, solemn Ming-dynasty double-eaved hip-and-gable dark-grey clay-tile gatehouse roof. */
function drawGateRoof(
  p: ReturnType<typeof createPainter>,
  cx: number,
  yTop: number,
  height: number,
  ridgeHW: number,
  eaveHW: number,
) {
  for (let j = 0; j < height; j++) {
    const t = j / Math.max(1, height - 1)
    const hw = Math.round(lerp(ridgeHW, eaveHW, Math.pow(t, 1.18)))
    for (let dx = -hw; dx <= hw; dx++) {
      const x = cx + dx
      const nx = dx / Math.max(1, hw)
      const lift = t > 0.65 && Math.abs(nx) > 0.8 ? Math.round(((Math.abs(nx) - 0.8) / 0.2) * 2.5 * t) : 0
      const py = yTop + j - lift
      const isRidge = j === 0 && Math.abs(dx) <= ridgeHW + 1
      const isEaveRim = j === height - 1
      const tileRib = Math.abs(dx) % 3 === 0 && !isRidge ? -0.18 : 0
      // Authentic deep slate-grey Ming clay tiles by day; warm golden architectural floodlight contour at night!
      const shade = isRidge ? 2.25 : isEaveRim ? 2.15 : lerp(1.52, 0.92, (nx + 1) * 0.5) + tileRib
      p.put(x, py, M.ROOF, clamp(shade, 0.55, 2.35), nx * 0.65)
      if (isRidge || isEaveRim) {
        p.tint(x, py, isRidge ? 0.55 : 0.42, 0.96, 1) // Warm golden cornice contour lighting at night
      } else {
        p.tint(x, py, 0.12, 0.38, 1) // Subtle warm night floodlight washing over the grey clay tiles
      }
    }
  }
  // Ornate gilded ridge beasts (正脊螭吻) at both ends of the wide horizontal main ridge!
  for (const dir of [-1, 1]) {
    const rx = cx + dir * ridgeHW
    p.put(rx, yTop - 1, M.METAL, 2.48, dir * 0.4)
    p.put(rx, yTop - 2, M.METAL, 2.52, dir * 0.4)
    p.tint(rx, yTop - 1, 0.88, 0.95, 1)
    p.tint(rx, yTop - 2, 0.88, 0.96, 1)
  }
}

/**
 * Yongningmen (西安永宁门 / 南门) — Monumental horizontal Ming Dynasty grey-brick city wall,
 * projecting barbican bastion, wide double-eaved archery gatehouse, and 3-arch moat drawbridge!
 */
function drawYongningmenWall(p: ReturnType<typeof createPainter>, centerU: number, shoreU: number) {
  const cx = Math.round(centerU * K)
  const yWater = Math.round(shoreU * K)
  const wallTop = Math.round((shoreU - 16.5) * K) // uy = 56.5 — stately horizontal fortress rampart!
  const bastionHW = Math.round(25 * K) // Wide projecting Yongningmen gate bastion (ux = 24..74)

  // 1. Full-width weathered grey-brick Ming City Wall with crenelated battlements (城垛)
  for (let x = 0; x < CW; x++) {
    const isBastion = Math.abs(x - cx) <= bastionHW
    const topY = isBastion ? wallTop - 4 : wallTop

    // Crisp crenelated Ming battlements (垛口) running the entire length of the city wall
    for (let y = topY - 4; y < topY; y++) {
      const merlon = Math.floor(x / 6) % 2 === 0
      if (!merlon && y < topY - 1) continue
      p.put(x, y, M.WALL, isBastion ? 1.84 : 1.56, -0.22)
      // Top-down warm golden cornice illumination along battlements at night (grounded wall, zero floating!)
      p.tint(x, y, 0.16, isBastion ? 0.62 : 0.44, 1)
    }

    // Authentic horizontal-course grey-brick Ming rampart masonry (ZERO diagonal wire-mesh pattern!)
    // Night illumination washes DOWN from the upper parapet & bastion wall so the gatehouse sits solidly
    // on a lit stone fortress while the moat waterline stays naturally dark and calm!
    for (let y = topY; y < yWater; y++) {
      const vt = (y - topY) / Math.max(1, yWater - topY)
      const isMortarRow = (y - topY) % 4 === 0
      const brickRow = Math.floor((y - topY) / 4)
      const isMortarCol = (x + (brickRow % 2) * 3) % 7 === 0
      const course = isMortarRow ? -0.18 : isMortarCol ? -0.1 : 0.04
      const baseTone = isBastion ? 1.52 : 1.26
      const shade = clamp(baseTone + course - vt * 0.24, 0.58, 1.88)
      p.put(x, y, isBastion && !isMortarRow ? M.WALL : M.SIDE, shade, isBastion ? -0.2 : -0.35)
      // Natural warm golden architectural wall-wash descending from the upper parapet (bright top -> dark base!)
      if (vt < 0.55) {
        const wallWash = (1 - vt / 0.55) * (isBastion ? 0.64 : 0.36)
        if (wallWash > 0.08) p.tint(x, y, 0.12, wallWash, 1)
      }
      // Subtle cool-stone daylight pigment so the Ming City Wall reads as solid grey-stone brick, not blue mesh
      else if (!isMortarRow) {
        p.tint(x, y, 0.24, 0, 3)
      }
    }

    // Signature Xi'an City Wall glowing CRIMSON palace lanterns spaced rhythmically along the parapet (Slot 2)!
    if (Math.abs(x - cx) > bastionHW + 2 && x % 14 === 7) {
      p.rect(x - 1, topY - 7, 3, 4, M.GLASS, 0.56)
      for (let ly = topY - 7; ly < topY - 3; ly++) {
        for (let lx = x - 1; lx <= x + 1; lx++) {
          p.tint(lx, ly, 0.94, 0.98, 2)
        }
      }
    }
  }

  // 2. Monumental Arched City Gate Portal (永宁门瓮城大拱门) centered at the foot of the bastion!
  const archW = 10
  const archH = 16
  for (let y = yWater - archH; y < yWater; y++) {
    for (let dx = -archW; dx <= archW; dx++) {
      const dy = y - (yWater - archH + 7)
      const inArch = dy >= 0 ? Math.abs(dx) <= archW - 2 : (dx * dx) / ((archW - 2) * (archW - 2)) + (dy * dy) / 49 <= 1
      const onRim =
        !inArch &&
        (dy >= 0 ? Math.abs(dx) <= archW : (dx * dx) / (archW * archW) + (dy * dy) / 64 <= 1)
      if (inArch) {
        // Warm imperial golden light glowing out from inside the arched Yongningmen tunnel at night!
        p.put(cx + dx, y, M.GLASS, 0.46)
        p.tint(cx + dx, y, 0.25, 0.96, 1)
      } else if (onRim) {
        p.put(cx + dx, y, M.WALL, 2.08, dx / archW)
        p.tint(cx + dx, y, 0.32, 0.58, 1)
      }
    }
  }

  // 3. Broad, Majestic Yongningmen Double-Eaved Archery Gatehouse (重檐歇山箭楼, ux = 28..70, uy = 28..53)
  // Notice how WIDE & grounded it is (width ~84px vs height ~48px) — pure imperial fortress, ZERO pagoda!
  const gateBaseY = wallTop - 4
  const lowerW = 36 // 73px wide broad fortress gatehouse body!
  const lowerH = 16
  // Lower grey-brick defensive archery wall with two neat rows of warm-lit embrasure windows & red colonnade
  for (let y = gateBaseY - lowerH; y < gateBaseY; y++) {
    for (let dx = -lowerW; dx <= lowerW; dx++) {
      const x = cx + dx
      const isCenterGallery = Math.abs(dx) <= 14
      const isEmbrasure =
        !isCenterGallery &&
        (y === gateBaseY - 12 || y === gateBaseY - 11 || y === gateBaseY - 6 || y === gateBaseY - 5) &&
        Math.abs(dx) % 6 >= 2 &&
        Math.abs(dx) % 6 <= 4
      const isPillar = isCenterGallery && Math.abs(dx) % 5 === 0
      const isCenterWin = isCenterGallery && !isPillar && y >= gateBaseY - lowerH + 3 && y <= gateBaseY - 3

      if (isEmbrasure || isCenterWin) {
        p.put(x, y, M.GLASS, 0.52)
        p.tint(x, y, 0.22, 0.96, 1)
      } else if (isCenterGallery) {
        p.put(x, y, dx < 0 ? M.WALL : M.SIDE, dx < 0 ? 1.54 : 1.08, dx < 0 ? -0.4 : 0.4)
        p.tint(x, y, 0.92, 0.32, 2) // Authentic crimson timber gatehouse colonnade (Slot 2)
      } else {
        // Solemn grey-brick fortress side wings
        p.put(x, y, dx < 0 ? M.WALL : M.SIDE, dx < 0 ? 1.66 : 1.18, dx < 0 ? -0.35 : 0.45)
      }
    }
  }
  // Lower broad sweeping hip-and-gable eave skirt
  const lowerRoofTop = gateBaseY - lowerH - 7
  drawGateRoof(p, cx, lowerRoofTop, 7, lowerW - 3, lowerW + 7)

  // Upper crimson timber storey & monumental wide main hip-and-gable roof!
  const upperW = 28
  const upperH = 10
  for (let y = lowerRoofTop - upperH; y < lowerRoofTop; y++) {
    for (let dx = -upperW; dx <= upperW; dx++) {
      const x = cx + dx
      const isPillar = Math.abs(dx) === upperW || Math.abs(dx) % 5 === 0
      const isWin = !isPillar && y >= lowerRoofTop - upperH + 2 && y <= lowerRoofTop - 2
      if (isWin) {
        p.put(x, y, M.GLASS, 0.52)
        p.tint(x, y, 0.28, 0.98, 1)
      } else {
        p.put(x, y, dx < 0 ? M.WALL : M.SIDE, dx < 0 ? 1.58 : 1.1, dx < 0 ? -0.45 : 0.45)
        p.tint(x, y, 0.94, 0.36, 2)
      }
    }
  }
  // Broad horizontal crowning Ming main roof (top at uy ≈ 28.5 — stately, balanced, wide!)
  drawGateRoof(p, cx, lowerRoofTop - upperH - 12, 12, 20, upperW + 8)

  // Two stately hanging crimson ceremonial lanterns flanking the upper gatehouse eaves (Slot 2)
  for (const dir of [-1, 1]) {
    const lx = cx + dir * (upperW + 2)
    p.rect(lx - 1, lowerRoofTop - 3, 3, 5, M.GLASS, 0.58)
    for (let ly = lowerRoofTop - 3; ly < lowerRoofTop + 2; ly++) {
      for (let ddx = -1; ddx <= 1; ddx++) p.tint(lx + ddx, ly, 0.96, 1.0, 2)
    }
  }

  // 4. White-stone 3-Arch Moat Drawbridge (永宁门护城河三孔石桥, ux = 32..66) crossing directly in front of the gate!
  const br0 = cx - 34
  const br1 = cx + 34
  const brDeckY = yWater - 8
  for (let x = br0; x <= br1; x++) {
    const f = (x - br0) / Math.max(1, br1 - br0)
    const archDeck = Math.round(brDeckY - Math.sin(f * Math.PI) * 2.5)
    for (let y = archDeck; y < yWater; y++) {
      let inArch = false
      for (const ac of [cx - 20, cx, cx + 20]) {
        const dx = (x - ac) / 7.5
        const dy = (yWater - y) / 6.5
        if (dx * dx + dy * dy < 0.88) {
          inArch = true
          break
        }
      }
      if (inArch) continue
      const isRail = y <= archDeck + 2
      p.put(x, y, isRail ? M.WALL : M.SIDE, isRail ? 2.34 : 1.66, 0)
      if (isRail) p.tint(x, y, 0.72, 0.25, 3) // Crisp pale marble bridge balustrade (Slot 3)
    }
  }
}

function buildLand() {
  const p = createPainter()

  // 1. Subtle distant Xi'an modern city skyline peeking gently behind the left & right flanks of the Ming Wall
  for (const [ux, uw, topY, seed] of [
    [2, 7.0, 44, 1521],
    [11, 6.5, 41, 1522],
    [19, 6.0, 46, 1523],
    [82, 6.5, 45, 1524],
    [92, 7.0, 43, 1525],
    [102, 6.5, 47, 1526],
    [113, 7.0, 49, 1527],
    [124, 7.0, 52, 1528],
  ]) {
    p.tower({ ux, uw, topY, baseY: SHORE - 14, seed, toneFront: 1.55, toneSide: 0.98, winDensity: 0.46 })
  }

  // 2. Hero: Monumental Full-Width Yongningmen Fortress City Wall, Double-Eaved Gatehouse & 3-Arch Moat Bridge!
  drawYongningmenWall(p, GATE_U, SHORE)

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
  b.fillBottom((u) => 104.8 - smooth(38, -6, u) * 4.4 - smooth(94, 142, u) * 5.6, 2)
  return b.bank
}

/**
 * Authentic Xi'an South Moat Park photographic foreground:
 * - Right hero framing (ux = 94..138): carved pale-granite moat terrace + stately Chang'an
 *   crimson-timber Palace Lantern Post (长安唐风朱红宫灯柱, ux = 122, glowing warm amber at night!)
 * - Left balancing framing (ux = 0..38): low carved moat bluestone railing + ancient gnarled
 *   Chang'an pagoda-tree / pine bough framing the upper-left corner!
 */
function buildForeground() {
  const f = createForegroundPainter()

  const moatU = (u: number) =>
    104.6 -
    smooth(38, -6, u) * 4.6 -
    smooth(92, 142, u) * 5.8 +
    (noise(u / 12, 18) - 0.5) * 0.25
  f.fillLedge(moatU, FG.STONE, 0.86, 0.48, 2)

  // Left carved bluestone moat railing (ux = 0..38) — clean solid foreground framing, ZERO floating branch!
  const lEnd = Math.round(38 * K)
  for (let x = 0; x <= lEnd; x++) {
    const t = x / lEnd
    const yt = Math.round(moatU(x / K) * K)
    const ry = yt - Math.round(lerp(13, 6, t))
    f.put(x, ry, FG.STONE, 0.92, -0.3)
    f.put(x, ry + 1, FG.STONE, 0.58, 0.25)
    if (ry + 5 < yt) f.put(x, ry + 5, FG.STONE, 0.72, -0.2)
    if (x % 9 === 4) f.rect(x, ry + 2, 2, Math.max(2, yt - ry - 2), FG.STONE, 0.62, -0.25)
  }
  for (const [ux, w] of [
    [3.5, 7],
    [19.0, 6],
    [35.0, 5],
  ]) {
    const px = Math.round(ux * K)
    const py = Math.round(lerp(87.0 * K, 96.5 * K, px / lEnd))
    f.rect(px + 1, py - 2, w - 2, 2, FG.STONE, 0.94, -0.4)
    for (let y = py; y < SH; y++) {
      for (let dx = 0; dx < w; dx++) {
        f.put(px + dx, y, FG.STONE, dx < Math.ceil(w * 0.6) ? 0.78 : 0.42, dx < 3 ? -0.5 : 0.6)
      }
    }
  }

  // Right Chang'an Tang-style crimson-timber palace lantern post & broad stone terrace (ux = 100..138)
  const rStart = Math.round(98 * K)
  for (let x = rStart; x < CW; x++) {
    const t = (x - rStart) / (CW - rStart)
    const yt = Math.round(moatU(x / K) * K)
    const ry = yt - Math.round(lerp(5, 11, t))
    f.put(x, ry, FG.STONE, 0.9, 0.3)
    f.put(x, ry + 1, FG.STONE, 0.56, -0.2)
    if ((x - rStart) % 9 === 4) f.rect(x, ry + 2, 2, Math.max(2, yt - ry - 2), FG.STONE, 0.6, 0.25)
  }
  const lx = Math.round(123 * K)
  const baseY = Math.round(moatU(123) * K)
  const topY = Math.round(67 * K)
  f.rect(lx - 8, baseY - 6, 17, 18, FG.STONE, 0.78, -0.35, 0.16)
  f.rect(lx - 10, baseY - 8, 21, 2, FG.STONE, 0.94, -0.3, 0.22)
  for (let y = topY; y <= baseY - 8; y++) {
    f.put(lx - 2, y, FG.WOOD, 0.78, -0.45)
    f.put(lx - 1, y, FG.WOOD, 0.68, -0.2)
    f.put(lx, y, FG.WOOD, 0.54, 0.1)
    f.put(lx + 1, y, FG.WOOD, 0.38, 0.45)
  }
  f.rect(lx - 11, topY + 2, 23, 2, FG.WOOD, 0.76, 0)
  f.put(lx - 12, topY + 1, FG.WOOD, 0.84, -0.4)
  f.put(lx + 12, topY + 1, FG.WOOD, 0.84, 0.4)
  // Left hanging glowing Chang'an imperial palace lantern
  const gx = lx - 8
  const gy = topY + 8
  f.line(gx, topY + 4, gx, gy - 3, FG.WOOD, 0.56, 1, 0)
  f.rect(gx - 3, gy - 3, 7, 1, FG.WOOD, 0.64, 0)
  f.rect(gx - 3, gy - 2, 7, 6, FG.ACCENT, 0.9, 0, 1.0)
  f.rect(gx - 2, gy + 4, 5, 1, FG.WOOD, 0.54, 0)
  f.line(gx, gy + 5, gx, gy + 8, FG.ACCENT, 0.78, 1, 0, 0.72)
  f.rect(lx - 3, topY - 2, 7, 2, FG.WOOD, 0.74, 0)
  f.put(lx, topY - 4, FG.ACCENT, 0.9, 0, 0.85)

  return { mat: f.mat, shade: f.shade, turn: f.turn, glow: f.glow }
}

/** Gentle breathing golden imperial floodlight shimmer across Yongningmen roof eaves at night. */
function drawSkyDynamic(ctx: DynamicDrawContext) {
  const { tone, spot, spotSlot, H, t, night, mist } = ctx
  const glowGate = smooth(0.24, 0.85, Math.max(night, smooth(18.2, 19.2, H))) * (1 - mist * 0.4)
  if (glowGate < 0.06) return
  const cx = Math.round(GATE_U * K)
  const shimmer = 0.88 + 0.12 * Math.sin(t * 2.2)
  for (const dx of [-18, 0, 18]) {
    const i = Math.round(35 * K) * CW + (cx + dx)
    tone[i] = Math.max(tone[i] as number, 2.55 * shimmer)
    spot[i] = Math.max(spot[i] as number, 1.45 * glowGate * shimmer)
    spotSlot[i] = 1
  }
}

export const xianScene: ScenePreset = {
  id: "xian",
  nameZh: "西安",
  nameEn: "Xi'an",
  taglineZh: "永宁门南门 · 明古城墙箭楼 · 护城河吊桥",
  taglineEn: "Yongningmen Gate · Ming City Wall · Moat Bridge",
  // Slot 1: Warm golden imperial wall floodlights; Slot 2: Crimson timber colonnade & parapet lanterns; Slot 3: White marble moat bridge!
  spotColors: [
    { hex: "d8ab54", nightHex: "ffcb60", mode: "both" },
    { hex: "be382e", nightHex: "ef4638", mode: "both" },
    { hex: "e6e2d8", nightHex: "d8d4c8", mode: "pigment" },
  ],
  fgColors: {
    stone: "a4a096",
    leaf: "487250",
    wood: "8a3c30", // Tang/Ming crimson palace lantern post!
    accent: "e09446",
    accentNight: "ffc85e",
    accentEmissive: true,
  },
  shoreY: SHORE,
  hasWater: true,
  buildLand,
  buildBank,
  buildForeground,
  drawSkyDynamic,
}
