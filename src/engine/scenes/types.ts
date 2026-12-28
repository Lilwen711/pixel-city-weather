import { clamp, CW, hash, K, lerp, noise, random, SH } from "../core"

export type SceneId =
  | "beijing"
  | "shanghai"
  | "shenzhen"
  | "guangzhou"
  | "hongkong"
  | "chengdu"
  | "hangzhou"
  | "chongqing"
  | "wuhan"
  | "suzhou"
  | "xian"
  | "nanjing"
  | "changsha"
  | "zhengzhou"
  | "tianjin"
  | "hefei"
  | "qingdao"
  | "dongguan"
  | "ningbo"
  | "foshan"
  | "tokyo"
  | "kyoto"
  | "newyork"
  | "paris"
  | "sydney"
  | "reykjavik"
  | "highland"

/** Unified material IDs shared across all city scenes so lighting, snow, fog, and night lamps work universally. */
export const M = {
  SKY: 0,
  FAR: 1,
  MID: 2,
  NEAR: 3,
  TREE: 4,
  WALL: 6,
  SIDE: 7,
  ROOF: 8,
  GLASS: 9,
  WOOD: 10,
  METAL: 11,
  WATER: 12,
} as const

export interface SpotInkConfig {
  /** Signature daytime pigment hex (6 hex chars without #). */
  hex: string
  /** Optional luminous nighttime hex (defaults to `hex`). */
  nightHex?: string
  /** Pigment dims at night & in fog; emissive glows at dusk/night; both supports painted + lit landmarks. */
  mode: "pigment" | "emissive" | "both"
  /** Optional cycling palette for animated night lighting (e.g. Canton Tower multi-color neon). */
  nightCycle?: string[]
  /** Cycle speed in cycles per second (default 0.08). */
  cycleSpeed?: number
  /** Phase offset 0..1 when multiple slots share a cycle to create floating color bands. */
  cycleOffset?: number
}

export interface LandBuffers {
  mat: Uint8Array
  base: Float32Array
  /** Horizontal surface normal (-1 facing left .. +1 facing right) for solar/lunar lighting. */
  turn: Float32Array
  /** Optional spot ink pigment strength (0..1) — dims naturally with night/fog. */
  accent?: Float32Array
  /** Optional emissive spot ink strength (0..1) — glows brightly at dusk/night & reflects on water. */
  accentGlow?: Float32Array
  /** Optional 1-based spot color slot index (1..3) per pixel when a scene uses multi-slot `spotColors`. */
  accentSlot?: Uint8Array
}

export interface DynamicDrawContext {
  tone: Float32Array
  /** Dynamic spot ink channel (0..2); reflected automatically by water! */
  spot: Float32Array
  /** Dynamic 1-based spot color slot selector (1..3) matching `spot`. */
  spotSlot: Uint8Array
  mat: Uint8Array
  h: number
  H: number
  t: number
  night: number
  lamp: number
  rain: number
  snow: number
  wind: number
  mist: number
  sto: number
  waterY: number
}

/** Foreground material IDs for rich, authentically lit photographic foregrounds. */
export const FG = {
  NONE: 0,
  /** Granite / bluestone railings, flood walls, coastal rocks, stone steps. */
  STONE: 1,
  /** Restrained natural foliage: weeping willow wisps, coastal reeds, palm tips, banyan/bauhinia leaves. */
  LEAF: 2,
  /** Warm timber boardwalks, antique bronze lamp posts, carved wooden eaves. */
  WOOD: 3,
  /** Optional city foreground accent (e.g. Bund warm lantern glow or subtle Guangzhou bauhinia petals). */
  ACCENT: 4,
  /** Pure deep silhouette base (seamless anchor to bottom timeline bar). */
  DARK: 5,
} as const

export interface ForegroundColors {
  stone?: string
  leaf?: string
  wood?: string
  accent?: string
  accentNight?: string
  accentEmissive?: boolean
}

export interface ForegroundBuffers {
  mat: Uint8Array
  /** Local architectural/organic brightness 0..1. */
  shade: Float32Array
  /** Horizontal normal (-1..+1) so sunlight/moonlight shifts highlights across foreground stonework & leaves. */
  turn: Float32Array
  /** Nighttime emissive glow strength 0..1 (e.g. Bund bronze pillar lantern). */
  glow: Float32Array
}

export interface ScenePreset {
  id: SceneId
  nameZh: string
  nameEn: string
  taglineZh: string
  taglineEn: string
  /** Single spot ink accent (legacy shorthand, treated as slot 1). */
  spot?: SpotInkConfig
  /** Up to 3 real-world architectural spot ink slots (slot 1, 2, 3). */
  spotColors?: SpotInkConfig[]
  /** Optional native material hexes for this city's photographic foreground layer. */
  fgColors?: ForegroundColors
  /** Waterline in logical units (0..108). */
  shoreY: number
  /** Optional per-x waterline in logical units for true perspective angled shorelines (e.g. Beijing V-moat). */
  shoreAt?: (ux: number) => number
  hasWater: boolean
  buildLand: () => LandBuffers
  buildBank: () => Uint8Array
  /** Optional rich lit-material foreground replacing the legacy monochrome silhouette bank. */
  buildForeground?: () => ForegroundBuffers
  /** Draws sky/land-level animated elements before water reflection (smoke, aurora, beacon lights). */
  drawSkyDynamic?: (ctx: DynamicDrawContext) => void
  /** Draws water/foreground-level animated elements after reflection (boats, lantern pools). */
  drawWaterDynamic?: (ctx: DynamicDrawContext) => void
}

/* -------------------------------------------------------------------------------------------------
 * Shared pixel drawing primitives for crisp, art-directed architectural & natural silhouettes
 * -----------------------------------------------------------------------------------------------*/

export interface CanvasPainter {
  mat: Uint8Array
  base: Float32Array
  turn: Float32Array
  accent: Float32Array
  accentGlow: Float32Array
  accentSlot: Uint8Array
  put: (x: number, y: number, m: number, b: number, n?: number) => void
  /** Marks a cell with spot ink (pigment and/or night emissive strength 0..1, slot 1..3). */
  tint: (x: number, y: number, pigment: number, glow?: number, slot?: number) => void
  /** Filled rectangle in cell coordinates. */
  rect: (x0: number, y0: number, w: number, h: number, m: number, b: number, n?: number) => void
  /** Filled rectangle in logical units (auto-scaled by K). */
  urect: (ux0: number, uy0: number, uw: number, uh: number, m: number, b: number, n?: number) => void
  /** Bresenham pixel line with thickness (in cells). */
  line: (
    x0: number,
    y0: number,
    x1: number,
    y1: number,
    m: number,
    b: number,
    thick?: number,
    n?: number,
  ) => void
  /** Filled disc in cell coordinates. */
  disc: (cx: number, cy: number, r: number, m: number, b: number, n?: number) => void
  /** Modern skyscraper with sunlit face, shadowed side, roofline, and lit night window matrix. */
  tower: (opts: {
    ux: number
    uw: number
    topY: number
    baseY: number
    seed: number
    split?: number
    toneFront?: number
    toneSide?: number
    winStepX?: number
    winStepY?: number
    winDensity?: number
    crown?: "flat" | "spire" | "stepped" | "slope-left" | "slope-right"
  }) => void
  /** Pine / cypress tree. */
  pine: (ux: number, foot: number, uh: number, uw: number, dark?: number) => void
  /** Fill water below shoreY. */
  fillWater: (shoreY: number) => void
}

export function createPainter(): CanvasPainter {
  const mat = new Uint8Array(CW * SH)
  const base = new Float32Array(CW * SH)
  const turn = new Float32Array(CW * SH)
  const accent = new Float32Array(CW * SH)
  const accentGlow = new Float32Array(CW * SH)
  const accentSlot = new Uint8Array(CW * SH)

  const put = (x: number, y: number, m: number, b: number, n = 0) => {
    const ix = Math.round(x)
    const iy = Math.round(y)
    if (ix < 0 || iy < 0 || ix >= CW || iy >= SH) return
    const i = iy * CW + ix
    mat[i] = m
    base[i] = b
    turn[i] = n
    // Clear any earlier layer's spot tint so foreground trees/buildings never bleed underlying spot ink
    accent[i] = 0
    accentGlow[i] = 0
    accentSlot[i] = 0
  }

  const tint = (x: number, y: number, pigment: number, glow = 0, slot = 1) => {
    const ix = Math.round(x)
    const iy = Math.round(y)
    if (ix < 0 || iy < 0 || ix >= CW || iy >= SH) return
    const i = iy * CW + ix
    if (pigment <= 0 && glow <= 0) return
    const prevSlot = accentSlot[i] as number
    if (prevSlot !== 0 && prevSlot !== slot) {
      // Later architectural layer overrides earlier slot cleanly
      accent[i] = Math.max(0, pigment)
      accentGlow[i] = Math.max(0, glow)
    } else {
      if (pigment > 0) accent[i] = Math.max(accent[i] as number, pigment)
      if (glow > 0) accentGlow[i] = Math.max(accentGlow[i] as number, glow)
    }
    accentSlot[i] = slot
  }

  const rect = (x0: number, y0: number, w: number, h: number, m: number, b: number, n = 0) => {
    const sx = Math.max(0, Math.round(x0))
    const sy = Math.max(0, Math.round(y0))
    const ex = Math.min(CW, Math.round(x0 + w))
    const ey = Math.min(SH, Math.round(y0 + h))
    for (let y = sy; y < ey; y++) {
      for (let x = sx; x < ex; x++) {
        const i = y * CW + x
        mat[i] = m
        base[i] = b
        turn[i] = n
      }
    }
  }

  const urect = (ux0: number, uy0: number, uw: number, uh: number, m: number, b: number, n = 0) => {
    rect(ux0 * K, uy0 * K, uw * K, uh * K, m, b, n)
  }

  const line = (
    x0: number,
    y0: number,
    x1: number,
    y1: number,
    m: number,
    b: number,
    thick = 1,
    n = 0,
  ) => {
    const steps = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0)))
    const r0 = Math.floor((thick - 1) / 2)
    const r1 = Math.ceil((thick - 1) / 2)
    for (let s = 0; s <= steps; s++) {
      const f = s / steps
      const cx = Math.round(lerp(x0, x1, f))
      const cy = Math.round(lerp(y0, y1, f))
      for (let dy = -r0; dy <= r1; dy++) {
        for (let dx = -r0; dx <= r1; dx++) {
          put(cx + dx, cy + dy, m, b, n)
        }
      }
    }
  }

  const disc = (cx: number, cy: number, r: number, m: number, b: number, n = 0) => {
    const x0 = Math.floor(cx - r)
    const x1 = Math.ceil(cx + r)
    const y0 = Math.floor(cy - r)
    const y1 = Math.ceil(cy + r)
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        const dx = x - cx
        const dy = y - cy
        if (dx * dx + dy * dy <= r * r) {
          put(x, y, m, b, n + (dx / Math.max(1, r)) * 0.65)
        }
      }
    }
  }

  const tower: CanvasPainter["tower"] = ({
    ux,
    uw,
    topY,
    baseY,
    seed,
    split = 0.62,
    toneFront = 1.95,
    toneSide = 1.25,
    winStepX = 3,
    winStepY = 4,
    winDensity = 0.56,
    crown = "flat",
  }) => {
    const x0 = Math.round(ux * K)
    const w = Math.max(4, Math.round(uw * K))
    const y0 = Math.round(topY * K)
    const y1 = Math.round(baseY * K)
    const splitX = x0 + Math.max(2, Math.round(w * split))

    for (let y = y0; y < y1; y++) {
      for (let x = x0; x < x0 + w; x++) {
        if (crown === "slope-left") {
          const cut = ((x - x0) / w) * Math.min(12, w * 0.7)
          if (y < y0 + cut) continue
        } else if (crown === "slope-right") {
          const cut = (1 - (x - x0) / w) * Math.min(12, w * 0.7)
          if (y < y0 + cut) continue
        }
        const isFront = x < splitX
        const tex = (noise(x * 0.4 + seed, y * 0.25) - 0.5) * 0.16
        const edge = x === x0 || x === x0 + w - 1 || x === splitX ? -0.22 : 0
        const isRoof = y <= y0 + 1
        if (isRoof) {
          put(x, y, M.ROOF, 1.45, 0)
        } else {
          put(
            x,
            y,
            isFront ? M.WALL : M.SIDE,
            (isFront ? toneFront : toneSide) + tex + edge,
            isFront ? -0.55 : 0.65,
          )
        }
      }
    }

    if (crown === "stepped" && w >= 8) {
      const sw = Math.max(4, Math.round(w * 0.55))
      const sx = x0 + Math.round((w - sw) / 2)
      rect(sx, y0 - 5, sw, 5, M.WALL, toneFront * 0.95, -0.4)
      rect(sx, y0 - 6, sw, 1, M.ROOF, 1.5, 0)
    } else if (crown === "spire") {
      const cx = x0 + Math.round(w / 2)
      line(cx, y0 - 10, cx, y0, M.METAL, 1.8, 1, 0)
    }

    // Lit glass windows scattered realistically across floors
    for (let y = y0 + 3; y < y1 - 3; y += winStepY) {
      for (let x = x0 + 2; x < x0 + w - 2; x += winStepX) {
        if (Math.abs(x - splitX) <= 1) continue
        if (hash(x * 3 + seed, y * 7 + seed) < winDensity) {
          put(x, y, M.GLASS, 0.35)
          if (winStepX >= 3 && x + 1 < x0 + w - 1 && x + 1 !== splitX) {
            put(x + 1, y, M.GLASS, 0.35)
          }
        }
      }
    }
  }

  const pine = (ux: number, foot: number, uh: number, uw: number, dark = 0) => {
    const px = Math.round(ux * K)
    const by = Math.round(foot * K)
    const h = Math.round(uh * K)
    const w = uw * K
    const r = random(px * 131 + h * 17)
    const T = h > 26 ? 6 : 4
    for (let j = 0; j < h; j++) {
      const t = j / Math.max(1, h - 1)
      const tier = (j % T) / T
      const reach = Math.max(0, (t * 0.8 + tier * 0.27 - 0.03) * w)
      const l = Math.round(reach * (0.82 + r() * 0.28))
      const q = Math.round(reach * (0.82 + r() * 0.28))
      for (let k = -l; k <= q; k++) {
        const e = k < 0 ? k / Math.max(1, l) : k / Math.max(1, q)
        const droop = (tier * T - Math.abs(e) * 1.6 + T) % T
        const b = 0.2 - dark + (droop < 1.2 ? 0.34 : 0) + (r() - 0.5) * 0.34
        put(px + k, by - h + j, M.TREE, b, e)
      }
    }
    for (let j = 0; j < 3; j++) for (let k = 0; k < 2; k++) put(px + k, by + j - 1, M.TREE, 0)
  }

  const fillWater = (shoreY: number) => {
    const wy = shoreY * K
    for (let y = wy; y < SH; y++) {
      for (let x = 0; x < CW; x++) {
        const i = y * CW + x
        mat[i] = M.WATER
        base[i] = 1
        turn[i] = 0
      }
    }
    // Crisp dark shoreline lip
    for (let x = 0; x < CW; x++) {
      const i = (wy - 1) * CW + x
      if (mat[i] !== M.SKY) base[i] = Math.min(base[i] as number, 0.22)
    }
  }

  return {
    mat,
    base,
    turn,
    accent,
    accentGlow,
    accentSlot,
    put,
    tint,
    rect,
    urect,
    line,
    disc,
    tower,
    pine,
    fillWater,
  }
}

/**
 * Helper for building the foreground bank.
 * Level 1 = dark foreground silhouette (ink 0);
 * Level 2 = softly sunlit stone/embankment top edge (dithered ink 1 by day, blending into ink 0 at night).
 */
export function createBankPainter() {
  const bank = new Uint8Array(CW * SH)
  const set = (x: number, y: number, level = 1) => {
    const ix = Math.round(x)
    const iy = Math.round(y)
    if (ix >= 0 && ix < CW && iy >= 0 && iy < SH) bank[iy * CW + ix] = level
  }
  const rect = (x0: number, y0: number, w: number, h: number, level = 1) => {
    for (let y = Math.round(y0); y < Math.round(y0 + h); y++)
      for (let x = Math.round(x0); x < Math.round(x0 + w); x++) set(x, y, level)
  }
  const line = (x0: number, y0: number, x1: number, y1: number, thick = 1, level = 1) => {
    const steps = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0)))
    const r0 = Math.floor((thick - 1) / 2)
    const r1 = Math.ceil((thick - 1) / 2)
    for (let s = 0; s <= steps; s++) {
      const f = s / steps
      const cx = Math.round(lerp(x0, x1, f))
      const cy = Math.round(lerp(y0, y1, f))
      for (let dy = -r0; dy <= r1; dy++)
        for (let dx = -r0; dx <= r1; dx++) set(cx + dx, cy + dy, level)
    }
  }
  const fillBottom = (topFn: (u: number) => number, softEdgeRows = 0) => {
    for (let x = 0; x < CW; x++) {
      const u = (x + 0.5) / K - 0.5
      const yTop = Math.max(0, Math.round(topFn(u) * K))
      for (let y = yTop; y < SH; y++) {
        bank[y * CW + x] = y - yTop < softEdgeRows ? 2 : 1
      }
    }
  }
  const railing = (yCell: number, postStep = 14, xStart = 0, xEnd = CW) => {
    rect(xStart, yCell, xEnd - xStart, 2)
    rect(xStart, yCell + 6, xEnd - xStart, 1)
    for (let x = xStart; x < xEnd; x += postStep) {
      rect(x, yCell - 1, 2, SH - yCell + 1)
    }
  }
  return { bank, set, rect, line, fillBottom, railing }
}

/**
 * Helper for building a rich, authentically lit photographic foreground with real material colors
 * (stone, foliage, warm timber/bronze, and subtle accent/lanterns) and automatic soft bottom fade.
 */
export function createForegroundPainter() {
  const mat = new Uint8Array(CW * SH)
  const shade = new Float32Array(CW * SH)
  const turn = new Float32Array(CW * SH)
  const glow = new Float32Array(CW * SH)

  const put = (x: number, y: number, m: number, s = 0.65, n = 0, g = 0) => {
    const ix = Math.round(x)
    const iy = Math.round(y)
    if (ix < 0 || ix >= CW || iy < 0 || iy >= SH) return
    const i = iy * CW + ix
    mat[i] = m
    shade[i] = s
    turn[i] = n
    glow[i] = g
  }

  const rect = (x0: number, y0: number, w: number, h: number, m: number, s = 0.65, n = 0, g = 0) => {
    const sx = Math.max(0, Math.round(x0))
    const sy = Math.max(0, Math.round(y0))
    const ex = Math.min(CW, Math.round(x0 + w))
    const ey = Math.min(SH, Math.round(y0 + h))
    for (let y = sy; y < ey; y++) {
      for (let x = sx; x < ex; x++) put(x, y, m, s, n, g)
    }
  }

  const line = (
    x0: number,
    y0: number,
    x1: number,
    y1: number,
    m: number,
    s = 0.65,
    thick = 1,
    n = 0,
    g = 0,
  ) => {
    const steps = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0)))
    const r0 = Math.floor((thick - 1) / 2)
    const r1 = Math.ceil((thick - 1) / 2)
    for (let k = 0; k <= steps; k++) {
      const f = k / steps
      const cx = Math.round(lerp(x0, x1, f))
      const cy = Math.round(lerp(y0, y1, f))
      for (let dy = -r0; dy <= r1; dy++)
        for (let dx = -r0; dx <= r1; dx++) put(cx + dx, cy + dy, m, s, n, g)
    }
  }

  const disc = (cx: number, cy: number, r: number, m: number, s = 0.65, n = 0, g = 0) => {
    const x0 = Math.floor(cx - r)
    const x1 = Math.ceil(cx + r)
    const y0 = Math.floor(cy - r)
    const y1 = Math.ceil(cy + r)
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        const dx = x - cx
        const dy = y - cy
        if (dx * dx + dy * dy <= r * r) {
          const lit = s + (dx / Math.max(1, r)) * -0.18 + (dy / Math.max(1, r)) * -0.15
          put(x, y, m, lit, n + (dx / Math.max(1, r)) * 0.6, g)
        }
      }
    }
  }

  /** Fills a low, gently sunlit stone or earth embankment running along the very bottom of the frame. */
  const fillLedge = (
    topFn: (u: number) => number,
    m: number = FG.STONE,
    topShade = 0.88,
    bodyShade = 0.52,
    capRows = 2,
  ) => {
    for (let x = 0; x < CW; x++) {
      const u = (x + 0.5) / K - 0.5
      const yTop = Math.max(0, Math.round(topFn(u) * K))
      for (let y = yTop; y < SH; y++) {
        const d = y - yTop
        const tex = (noise(x * 0.28, y * 0.35) - 0.5) * 0.14
        const s = d < capRows ? topShade + tex * 0.5 : lerp(bodyShade, bodyShade * 0.55, clamp(d / 10, 0, 1)) + tex
        put(x, y, m, s, d < capRows ? -0.25 : 0.1)
      }
    }
  }

  return { mat, shade, turn, glow, put, rect, line, disc, fillLedge }
}
