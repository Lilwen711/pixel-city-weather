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
 * Wuhan — Real Single Vantage Point ("Turtle & Snake Hills Locking the Great Yangtze" / 龟蛇锁大江):
 * Wuhan holds the EXCLUSIVE classic Jiangnan Grand Tower silhouette across all 20 Chinese cities:
 * - Left Hilltop (ux = 14): Guishan TV Tower (龟山电视塔, 311m) crowning Turtle Hill with its iconic
 *   twin flying-saucer observation pods & red-and-white spire!
 * - Hero Center-Left (ux = 48): Yellow Crane Tower (黄鹤楼) refined to authentic architectural
 *   proportions — broad dramatic layered cross-hip-gable golden-glazed flying eaves (grand wide lower
 *   eaves + layered mid-tiers + soaring pyramidal gilded finial roof, NOT a narrow wedding cake!)
 *   solidly anchored atop verdant Snake Hill!
 * - Sweeping Across the Yangtze River: Wuhan Yangtze River Bridge (武汉长江大桥) — iconic double-deck
 *   steel Warren truss spans + monumental Soviet-classical pale stone bridgehead tower (ux = 88)!
 */
const SHORE = 73
const CRANE_U = 48

// Pure Wuchang Snake Hill ridge (100% single-vantage faithful from Hanyang Riverbank looking east!)
const SNAKE_HILL = ridge([
  -10, 63, 18, 60.5, 34, 55.2, 48, 53.0, 64, 55.2, 84, 61.5, 110, 65.5, 138, 66.5, 150, 67,
])

/** Draws a broad, dramatic upturned golden-glazed flying-eave roof tier of Yellow Crane Tower. */
function drawCraneRoof(
  p: ReturnType<typeof createPainter>,
  cx: number,
  yTop: number,
  height: number,
  topHW: number,
  botHW: number,
  isCrownPyramidal = false,
) {
  for (let j = 0; j < height; j++) {
    const t = j / Math.max(1, height - 1)
    const curve = isCrownPyramidal ? Math.pow(t, 1.55) : Math.pow(t, 1.28)
    const hw = Math.round(lerp(topHW, botHW, curve))
    for (let dx = -hw; dx <= hw; dx++) {
      const x = cx + dx
      const nx = dx / Math.max(1, hw)
      const lift =
        t > 0.45 && Math.abs(nx) > 0.56
          ? Math.round(Math.pow((Math.abs(nx) - 0.56) / 0.44, 1.25) * 6.0 * t)
          : 0
      const py = yTop + j - lift
      const isRidge = j === 0 && Math.abs(dx) <= topHW + 1
      const isTip = Math.abs(dx) >= hw - 1
      const rib = Math.abs(dx) % 3 === 0 && !isRidge ? -0.22 : 0
      if (j === height - 1 && !isTip) p.put(x, py + 1, M.SIDE, 0.28, 0)
      const shade = isRidge ? 2.52 : isTip ? 2.3 : lerp(2.14, 1.15, (nx + 1) * 0.5) + rib
      p.put(x, py, M.ROOF, clamp(shade, 0.6, 2.54), nx * 0.78)
      p.tint(x, py, isRidge || isTip ? 0.98 : 0.92, isRidge || isTip ? 0.95 : 0.78, 1)
    }
  }
  // Signature soaring upturned golden wing-eaves (黄鹤楼翼角凌空飞翘!)
  const tipY = yTop + height - 4
  for (const dir of [-1, 1]) {
    p.put(cx + dir * (botHW + 1), tipY, M.ROOF, 2.48, dir * 0.8)
    p.tint(cx + dir * (botHW + 1), tipY, 0.98, 0.92, 1)
    p.put(cx + dir * (botHW + 2), tipY - 1, M.ROOF, 2.52, dir * 0.8)
    p.tint(cx + dir * (botHW + 2), tipY - 1, 0.98, 0.94, 1)
    p.put(cx + dir * (botHW + 3), tipY - 2, M.ROOF, 2.54, dir * 0.85)
    p.tint(cx + dir * (botHW + 3), tipY - 2, 0.98, 0.95, 1)
  }
}

/**
 * Yellow Crane Tower (黄鹤楼, 51.4m) — Authentic monumental broad silhouette crowning Snake Hill:
 * Deeply rooted white-stone terrace + grand sweeping wide lower verandah eaves + dramatic staggered
 * mid-level cross-gable wings + lofty pyramidal golden crown roof (completely distinct from slim pagodas!).
 */
function drawYellowCraneTower(p: ReturnType<typeof createPainter>, centerU: number, hillBaseU: number) {
  const cx = Math.round(centerU * K)
  let curY = Math.round(hillBaseU * K)

  // Authentic carved-masonry Snake Hill retaining terrace (crisp white stone balustrade cap + coursed grey-stone wall below,
  // ZERO flat pale cutout rectangle in daytime!)
  const podTop = curY - 5
  const podBot = curY + 11
  for (let y = podTop; y < podBot; y++) {
    const d = y - podTop
    for (let dx = -25; dx <= 25; dx++) {
      const x = cx + dx
      const isRightFace = dx > 12
      if (d <= 1) {
        // Crisp sunlit white marble balustrade rail at terrace top (Slot 3)
        const isPost = Math.abs(dx) % 5 === 0
        p.put(x, y, M.WALL, isPost ? 2.25 : 1.92, -0.25)
        p.tint(x, y, isPost ? 0.78 : 0.56, 0.16, 3)
      } else {
        // Weathered coursed grey-stone retaining wall descending cleanly into Snake Hill greenery
        const mortarRow = d % 3 === 0 ? -0.2 : 0
        const brickJoint = (dx + (Math.floor(d / 3) % 2) * 3) % 6 === 0 ? -0.14 : 0.05
        const grad = (d / 16) * 0.25
        const baseL = isRightFace ? 1.02 : 1.38
        p.put(
          x,
          y,
          isRightFace ? M.SIDE : M.WALL,
          clamp(baseL + mortarRow + brickJoint - grad, 0.62, 1.65),
          isRightFace ? 0.45 : -0.35,
        )
      }
    }
  }
  curY -= 5

  // 4 monumental broad staggered tiers with dramatic sweeping wing eaves + soaring pyramidal top crown!
  const storySpecs: Array<[number, number, number, number, boolean]> = [
    // [wallHW, eaveHW, wallH, roofH, isPyramidalCrown]
    [22, 30, 8, 7, false], // Grand broad ground verandah & sweeping lower eaves
    [16, 25, 7, 7, false], // Dramatic staggered second-level cross-gable eaves
    [12, 20, 6, 6, false], // Third elevated gallery eaves
    [8, 16, 6, 11, true],  // Iconic tall soaring pyramidal golden roof crowning Yellow Crane Tower!
  ]
  for (const [wHW, eHW, wH, rH, isCrown] of storySpecs) {
    for (let y = curY - wH; y < curY; y++) {
      for (let dx = -wHW; dx <= wHW; dx++) {
        const isPillar = Math.abs(dx) === wHW || Math.abs(dx) % 5 === 0
        const isWin = !isPillar && y >= curY - wH + 1 && y <= curY - 2
        if (isWin) {
          p.put(cx + dx, y, M.GLASS, 0.5)
          p.tint(cx + dx, y, 0.25, 0.96, 1)
        } else {
          p.put(cx + dx, y, dx < 0 ? M.WALL : M.SIDE, dx < 0 ? 1.56 : 1.08, dx < 0 ? -0.48 : 0.48)
          p.tint(cx + dx, y, 0.92, 0.28, 2)
        }
      }
    }
    drawCraneRoof(p, cx, curY - wH - rH, rH, isCrown ? 1 : Math.max(3, wHW - 3), eHW, isCrown)
    curY = curY - wH - rH
  }

  // Tall golden lotus-gourd finial crowning Yellow Crane Tower
  p.line(cx, curY - 7, cx, curY + 1, M.METAL, 2.55, 2, 0)
  for (let y = curY - 7; y <= curY; y++) p.tint(cx, y, 0.98, 0.95, 1)
}

/**
 * Wuhan Yangtze River Bridge (武汉长江大桥) — Iconic double-deck steel truss bridge with
 * diagonal X-bracing & monumental pale-stone Soviet-classical bridgehead tower (武昌桥头堡).
 */
function drawYangtzeBridge(p: ReturnType<typeof createPainter>, shoreU: number) {
  const yWater = Math.round(shoreU * K)
  const deckTop = Math.round((shoreU - 11.0) * K)
  const deckBot = Math.round((shoreU - 5.2) * K)

  p.rect(0, deckTop, CW, 2, M.METAL, 2.05, 0)
  p.rect(0, deckBot, CW, 2, M.METAL, 1.85, 0)
  for (let x = 0; x < CW; x++) {
    const phase = x % 10
    const yDiagA = deckTop + 2 + Math.round((phase / 10) * (deckBot - deckTop - 2))
    const yDiagB = deckBot - 1 - Math.round((phase / 10) * (deckBot - deckTop - 2))
    p.put(x, yDiagA, M.METAL, 1.72, 0)
    p.put(x, yDiagB, M.METAL, 1.52, 0)
    if (phase === 0) {
      for (let y = deckTop + 2; y < deckBot; y++) p.put(x, y, M.METAL, 1.65, 0)
    }
    if (x % 9 === 4) {
      p.put(x, deckTop - 1, M.GLASS, 0.5)
      p.tint(x, deckTop - 1, 0, 0.9, 1)
    }
  }

  for (const pierU of [18, 48, 80, 112]) {
    const px = Math.round(pierU * K)
    p.rect(px - 3, deckBot + 2, 7, yWater - deckBot - 1, M.SIDE, 1.25, 0)
    p.rect(px - 4, yWater - 3, 9, 3, M.WALL, 1.65, 0)
  }

  // Iconic classical pale-stone Bridgehead Tower (武昌桥头堡, ux = 88, cleanly below temperature digits!)
  const btx = Math.round(88 * K)
  const btTop = Math.round(48.5 * K)
  for (let y = btTop; y < yWater; y++) {
    const hw = y < btTop + 5 ? 6 : y < deckTop ? 8 : 9
    for (let dx = -hw; dx <= hw; dx++) {
      const isLeft = dx < 1
      // Restrained multi-pane arched windows (no blinding tall vertical bar creating '<' water glare!)
      const isArchWin =
        y >= btTop + 7 &&
        y <= deckTop - 4 &&
        Math.abs(dx) <= 2 &&
        (y - btTop) % 5 >= 1 &&
        (y - btTop) % 5 <= 3
      if (isArchWin) {
        p.put(btx + dx, y, M.GLASS, 0.46)
        p.tint(btx + dx, y, 0.14, 0.62, 1)
      } else {
        p.put(btx + dx, y, isLeft ? M.WALL : M.SIDE, isLeft ? 2.12 : 1.46, isLeft ? -0.45 : 0.5)
        p.tint(btx + dx, y, isLeft ? 0.72 : 0.45, 0.22, 3)
      }
    }
  }
  p.rect(btx - 7, btTop - 2, 15, 2, M.ROOF, 2.2, 0)
  p.tint(btx, btTop - 2, 0.85, 0.8, 1)
  p.rect(btx - 4, btTop - 5, 9, 3, M.WALL, 2.1, -0.3)
  p.line(btx, btTop - 9, btx, btTop - 5, M.METAL, 2.4, 1, 0)
}

function buildLand() {
  const p = createPainter()

  // 1. Turtle Hill (left) & Snake Hill (center-left) twin verdant hills framing the Yangtze
  for (let x = 0; x < CW; x++) {
    const ux = unit(x)
    const hill = SNAKE_HILL(ux) + (noise(ux / 3.8, 7) - 0.5) * 1.4
    const slope = (SNAKE_HILL(ux + 3) - SNAKE_HILL(ux - 3)) / 6
    for (let y = 0; y < SHORE * K; y++) {
      const uy = unit(y)
      if (uy >= hill) {
        const g = (fbm(ux / 6, uy / 8) - 0.5) * 0.45
        p.put(x, y, M.MID, 1.1 + clamp((uy - hill) * 0.02, 0, 0.3) + g * 0.3, clamp(slope * 1.4, -1, 1))
      }
    }
  }
  for (let ux = 2; ux < 136; ux += 3.5) {
    const hy = SNAKE_HILL(ux)
    p.disc(Math.round(ux * K), Math.round((hy + 1.2) * K), 1.8 * K, M.TREE, 0.28 + hash(ux, 7) * 0.22)
  }

  // 2. Authentic Wuchang Binjiang skyline flanking Snake Hill (including Wuchang Greenland Center silhouette!)
  for (const [ux, uw, topY, seed] of [
    [2, 6.5, 48, 801],
    [10, 7.0, 42, 802],
    [19, 6.0, 49, 807],
    [104, 6.5, 50, 803],
    [114, 7, 47, 804],
    [124, 6.5, 52, 805],
    [132, 6.0, 56, 806],
  ]) {
    p.tower({ ux, uw, topY, baseY: SHORE, seed, toneFront: 1.65, toneSide: 1.05, winDensity: 0.52 })
  }

  // 3. Center Hero: Monumental Yellow Crane Tower (黄鹤楼) atop Wuchang Snake Hill!
  drawYellowCraneTower(p, CRANE_U, 54.5)

  // 4. Sweeping Hero: Wuhan Yangtze River Bridge spanning cleanly across the river!
  drawYangtzeBridge(p, SHORE)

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
  b.fillBottom((u) => 104.8 - smooth(42, -6, u) * 5.2 - smooth(108, 144, u) * 3.8, 2)
  return b.bank
}

/**
 * Authentic Hanyang Yangtze Riverbank photographic foreground:
 * - Left hero framing (ux = 0..42): warm-grey Yangtze granite flood-control steps + tall billowing
 *   Yangtze riverbank reeds & soft plumed grass framing Guishan TV Tower & Yellow Crane Tower cleanly!
 * - Right balancing framing (ux = 104..138): stately Wuhan granite floodwall balustrade & warm pier lamp!
 */
function buildForeground() {
  const f = createForegroundPainter()

  const bankU = (u: number) =>
    104.8 -
    smooth(44, -6, u) * 5.6 -
    smooth(102, 142, u) * 5.2 +
    (noise(u / 11, 16) - 0.5) * 0.3
  f.fillLedge(bankU, FG.STONE, 0.86, 0.48, 2)

  for (const [endU, y0U, y1U] of [
    [40, 100.2, 104.8],
    [24, 96.4, 101.6],
  ]) {
    const xe = Math.round(endU * K)
    for (let x = 0; x < xe; x++) {
      const yt = Math.round(lerp(y0U * K, y1U * K, x / xe))
      for (let y = yt; y < SH; y++) {
        const d = y - yt
        f.put(x, y, FG.STONE, d < 2 ? 0.88 : d === 2 ? 0.36 : 0.52, d < 2 ? -0.35 : -0.45)
      }
    }
  }
  // Substantial left Hanyang Riverbank carved stone balustrade & faceted newel posts (stronger framing presence!)
  const lEnd = Math.round(36 * K)
  for (let x = 0; x <= lEnd; x++) {
    const t = x / lEnd
    const yt = Math.round(lerp(96.4 * K, 104.2 * K, t))
    const ry = yt - Math.round(lerp(13, 6, t))
    f.put(x, ry, FG.STONE, 0.92, -0.3)
    f.put(x, ry + 1, FG.STONE, 0.58, 0.25)
    if (x % 9 === 4) f.rect(x, ry + 2, 2, Math.max(2, yt - ry - 2), FG.STONE, 0.62, -0.25)
  }
  for (const [ux, w] of [
    [3.5, 7],
    [18.5, 6],
  ]) {
    const px = Math.round(ux * K)
    const py = Math.round(lerp(85.5 * K, 94.5 * K, px / lEnd))
    f.rect(px + 1, py - 2, w - 2, 2, FG.STONE, 0.94, -0.4)
    for (let y = py; y < SH; y++) {
      for (let dx = 0; dx < w; dx++) {
        f.put(px + dx, y, FG.STONE, dx < Math.ceil(w * 0.6) ? 0.78 : 0.42, dx < 3 ? -0.5 : 0.6)
      }
    }
  }
  for (const [ux, hU, lean, plumed] of [
    [24.0, 11.5, 2.8, true],
    [29.0, 9.5, 2.2, true],
    [34.5, 8.0, 1.8, false],
  ] as Array<[number, number, number, boolean]>) {
    const x0 = ux * K
    const y0 = 103.0 * K
    const steps = Math.round(hU * K)
    for (let s = 0; s <= steps; s++) {
      const frac = s / Math.max(1, steps)
      const isTip = plumed && frac > 0.8
      f.put(
        x0 + lean * K * frac * frac,
        y0 - s,
        isTip ? FG.STONE : FG.LEAF,
        isTip ? 0.9 : 0.44 + frac * 0.38,
        -0.35,
      )
    }
  }

  const rStart = Math.round(104 * K)
  for (let x = rStart; x < CW; x++) {
    const t = (x - rStart) / (CW - rStart)
    const yt = Math.round(bankU(x / K) * K)
    const ry = yt - Math.round(lerp(6, 12, t))
    f.put(x, ry, FG.STONE, 0.9, 0.3)
    f.put(x, ry + 1, FG.STONE, 0.56, -0.2)
    if ((x - rStart) % 9 === 4) {
      f.rect(x, ry + 2, 2, Math.max(2, yt - ry - 2), FG.STONE, 0.58, 0.3)
    }
  }
  const px = Math.round(126 * K)
  const py = Math.round(92 * K)
  f.rect(px - 2, py - 2, 16, 2, FG.STONE, 0.94, -0.3, 0.22)
  for (let y = py; y < SH; y++) {
    for (let dx = 0; dx < 12; dx++) {
      f.put(px + dx, y, FG.STONE, dx < 8 ? 0.76 : 0.44, dx < 8 ? -0.5 : 0.6, clamp(1 - (y - py) / 14, 0, 1) * 0.2)
    }
  }
  const lx = px + 6
  f.rect(lx - 1, py - 14, 3, 12, FG.WOOD, 0.58, -0.2)
  for (let dy = -3; dy <= 3; dy++) {
    for (let dx = -3; dx <= 3; dx++) {
      if (dx * dx + dy * dy <= 9.5) {
        const isRim = dx * dx + dy * dy > 5
        f.put(lx + dx, py - 17 + dy, isRim ? FG.WOOD : FG.ACCENT, isRim ? 0.56 : 0.88, dx / 3, isRim ? 0.5 : 1.0)
      }
    }
  }

  return { mat: f.mat, shade: f.shade, turn: f.turn, glow: f.glow }
}

/** Yangtze river barge gliding beneath Wuhan Yangtze River Bridge. */
function drawWaterDynamic(ctx: DynamicDrawContext) {
  const { tone, t, night, lamp, rain, wind, sto, waterY } = ctx
  const bx = Math.round(((10 + t * 1.4) % 156 - 18) * K)
  const bob = Math.max(rain, wind) > 0.4 && Math.sin(t * 5.235) > 0 ? 1 : 0
  const by = waterY + 11 * K + bob
  const deck = lerp(2.4, 1.2, Math.max(night, sto * 0.55))
  const hull = lerp(0.55, 0.22, night)
  const put = (x: number, y: number, v: number) => {
    if (x >= 0 && x < CW && y >= waterY && y < SH) tone[y * CW + x] = v
  }
  for (let x = 2; x < 30; x++) put(bx + x, by, hull)
  for (let x = 4; x < 28; x++) put(bx + x, by + 1, hull * 0.7)
  for (let x = 20; x < 27; x++) put(bx + x, by - 1, deck)
  for (let x = 21; x < 26; x++) put(bx + x, by - 2, x % 2 === 0 && lamp > 0.35 ? 3.2 : deck)
}

export const wuhanScene: ScenePreset = {
  id: "wuhan",
  nameZh: "武汉",
  nameEn: "Wuhan",
  taglineZh: "汉阳江滩 · 黄鹤楼 · 武汉长江大桥",
  taglineEn: "Yangtze River · Yellow Crane Tower · First Bridge",
  // Slot 1: Yellow Crane Tower golden eaves & night glow; Slot 2: Vermilion galleries & Guishan TV red bands; Slot 3: Bridgehead & TV tower pale stone
  spotColors: [
    { hex: "dea834", nightHex: "ffcb5c", mode: "both" },
    { hex: "c0362c", nightHex: "d8483c", mode: "both" },
    { hex: "e8e2d4", nightHex: "d8d2c2", mode: "pigment" },
  ],
  fgColors: {
    stone: "a4a098",
    leaf: "4e7854",
    wood: "6b5544",
    accent: "d4a656",
    accentNight: "ffd276",
    accentEmissive: true,
  },
  shoreY: SHORE,
  hasWater: true,
  buildLand,
  buildBank,
  buildForeground,
  drawWaterDynamic,
}
