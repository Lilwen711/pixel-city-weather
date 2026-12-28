import { at, clamp, CW, fbm, hash, K, lerp, noise, random, ridge, SH, smooth, unit } from "../core"
import { type DynamicDrawContext, M, type ScenePreset } from "./types"

/**
 * Highland Loch (Glen Orrin, Scotland) — 1:1 faithful tribute to the original chatcn Pixel Weather
 * landscape, also serving as the universal scenic fallback for any searched global city.
 */
const SHORE = 71
const WATER = SHORE * K
const HOUSE_X = 89
const HOUSE_Y = SHORE - 15

const FAR = ridge([
  -10, 60, 8, 59, 20, 58, 28, 52.5, 35, 44, 41, 37.5, 47, 31, 54, 37, 61, 46, 70, 53, 82, 59, 94,
  59, 106, 52, 119, 45, 130, 50, 150, 57,
])
const PEAKS = [47, 119] as const
const MID = ridge([
  -10, 58, 6, 60.5, 20, 63.5, 36, 65, 52, 67.5, 70, 67.5, 88, 65, 104, 61, 120, 56, 150, 50,
])
const NEAR = ridge([40, 90, 72, 72.5, 82, 70.6, 96, 69, 112, 66, 124, 62, 150, 53])

const spires = (x: number, pitch: number, lo: number, hi: number, seed: number) => {
  let best = 0
  const n0 = Math.floor(x / pitch)
  for (let n = n0 - 1; n <= n0 + 1; n++) {
    const c = (n + 0.5 + (hash(n, seed) - 0.5) * 0.7) * pitch
    const ht = lerp(lo, hi, hash(n, seed + 7) ** 1.6)
    best = Math.max(best, ht * (1 - Math.abs(x - c) / (pitch * 0.85)))
  }
  return best
}

const PINES = [
  113, 68, 17, 4, 119, 67, 21, 5, 126, 67, 18, 4.4, 132, 66, 24, 5.6, 137, 67, 19, 5, 84, 70, 12, 3,
  80, 71, 8, 2.4, 109, 69, 11, 2.8, 122, 69, 12, 3, 129, 70, 11, 3, 116, 70, 9, 2.6, 77.5, 71, 5,
  1.7, 135, 71, 10, 3,
]
const SMALL_PINES = [
  1, 69, 7, 2, 5, 70, 5, 1.6, 8, 70, 3.5, 1.2, 23.5, 70, 4, 1.3, 26, 70, 6, 1.8, 30, 70, 9, 2.4, 35,
  70, 7, 2, 39, 70, 4, 1.4, 41.5, 70, 3, 1, 58, 70, 4, 1.2, 60.5, 70, 3, 1,
]

function cottage(i: number, j: number): [number, number] | null {
  const a = (i + 0.5) / 2
  const b = (j + 0.5) / 2
  if (i >= 29 && i < 33 && j >= 19 && j < 26) return [M.WOOD, i === 32 && j === 22 ? 2.4 : 0.5]
  if (Math.hypot(i - 9.5, j - 12) < 1.6) return [M.GLASS, 0.4]
  for (const wx of [7, 22, 35])
    if (i >= wx && i < wx + 5 && j >= 18 && j < 23)
      return i === wx + 2 || j === 20 ? [M.SIDE, 1.6] : [M.GLASS, 0.4]
  if (b >= 13) return a > 0.4 && a < 20.8 ? [M.ROOF, 0.1] : null
  if (b >= 8) {
    if (a > 1 && a < 9) return [M.WALL, j % 3 === 1 ? 2.5 : 2.85]
    if (a >= 9 && a < 20) return [M.SIDE, j === 16 ? 1.3 : j % 3 === 1 ? 1.85 : 2.25]
    return null
  }
  const gable = (b - 1.6) * 0.8 - Math.abs(a - 5)
  if (gable > 0) return gable < 1 ? [M.ROOF, 0.12] : [M.WALL, 2.75]
  if (b >= 2 && a >= 5 + (b - 1.6) * 0.8 && a < 18.2 + (b - 2) * 0.55) {
    if (b > 7.4) return [M.ROOF, 0.1]
    if (b < 2.6) return [M.ROOF, 1.3]
    if (j % 3 === 0) return [M.ROOF, 0.3]
    if ((i + (Math.floor(j / 3) % 2) * 3) % 6 === 0) return [M.ROOF, 0.35]
    return [M.ROOF, 0.82 + (hash(i >> 1, j) - 0.5) * 0.4]
  }
  if (b < 1 && a > 14.5 && a < 18) return [M.ROOF, 0.35]
  if (b < 4 && a > 15 && a < 17.5) return [M.SIDE, (a < 16.2 ? 2 : 1.2) - (j % 3 === 2 ? 0.35 : 0)]
  return null
}

function buildLand() {
  const mat = new Uint8Array(CW * SH)
  const base = new Float32Array(CW * SH)
  const turn = new Float32Array(CW * SH)
  const put = (x: number, y: number, m: number, b: number, n = 0) => {
    if (x < 0 || y < 0 || x >= CW || y >= SH) return
    const i = y * CW + x
    mat[i] = m
    base[i] = b
    turn[i] = n
  }

  for (let x = 0; x < CW; x++) {
    const ux = unit(x)
    const far = FAR(ux) + (noise(ux / 3.2, 7) - 0.5) * 3 + (noise(ux / 1.1, 19) - 0.5) * 1.3
    const mid = MID(ux) - spires(ux, 1.7, 0.6, 3.4, 91)
    const near = NEAR(ux) + (noise(ux / 4, 33) - 0.5) * 1.4 - spires(ux, 1.3, 0.1, 1.3, 41)
    const slope = (MID(ux + 3) - MID(ux - 3)) / 6
    for (let y = 0; y < SH; y++) {
      const uy = unit(y)
      if (y >= WATER) {
        put(x, y, M.WATER, 1)
        continue
      }
      if (uy >= far) {
        const d = uy - far
        const p = Math.abs(ux - PEAKS[1]) < Math.abs(ux - PEAKS[0]) ? PEAKS[1] : PEAKS[0]
        const zig =
          (noise(uy / 4.5, p) - 0.5) * 13 +
          (noise(ux / 7, uy / 9 + p) - 0.5) * 16 +
          (noise(uy / 1.4, p + 3) - 0.5) * 2.6
        const side = clamp((ux - p + zig - d * 0.15) / 1.8, -1, 1)
        const gully = (fbm(ux / 5 + uy / 7, uy / 11) - 0.5) * 0.8
        const lean = ux < p ? 0.55 : -0.55
        const rib = (noise((ux + uy * lean) / 1.25, uy / 6 + p) - 0.5) * 0.75
        const cap =
          7.5 +
          (noise(ux / 2.1, 51) - 0.5) * 9 +
          (noise((ux + uy * lean) / 0.9, 12) - 0.5) * 5 +
          side * 1.5
        const snow = p === 47 && d < cap
        put(
          x,
          y,
          M.FAR,
          snow ? 2.45 + rib * 0.35 : 1.5 + d * 0.014 + gully * 0.4 + rib * 0.45,
          side * (snow ? 1.15 : 0.75) + gully * 0.9 + rib * 0.6,
        )
      }
      if (uy >= mid) {
        const d = uy - mid
        const tex =
          (noise(ux / 1.1, uy * 1.1) - 0.5) * 0.7 +
          (noise(ux * 1.7, uy * 1.4) - 0.5) * 0.4 +
          (d < 1.6 ? -0.25 : 0)
        const face = slope * 1.6 + (fbm(ux / 5, uy / 3) - 0.5) * 1.7
        put(x, y, M.MID, 1.1 + clamp(d * 0.03, 0, 0.35) + tex * 0.7, clamp(face, -1, 1))
      }
      if (uy >= near) {
        const d = uy - near
        const tex =
          (noise(ux / 1.6, uy / 0.9) - 0.5) * 0.9 + (noise(ux * 1.6, uy * 1.6) - 0.5) * 0.4
        const face = 0.25 + (fbm(ux / 6, uy / 3 + 9) - 0.5) * 1.7
        put(x, y, M.NEAR, 1.15 - d * 0.035 + tex * 0.6, clamp(face, -1, 1))
      }
      if (y >= WATER - 1 && (mat[y * CW + x] as number) !== M.SKY)
        put(x, y, mat[y * CW + x] as number, 0.15)
    }
  }

  const pine = (ux: number, foot: number, uh: number, uw: number, dark: number) => {
    const px = Math.round(ux * K)
    const by = Math.round(foot * K)
    const h = Math.round(uh * K)
    const w = uw * K
    const r = random(px * 131 + h * 17)
    const T = h > 26 ? 6 : 4
    for (let j = 0; j < h; j++) {
      const t = j / (h - 1)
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
  const plant = (list: number[], dark: number) => {
    for (let i = 0; i < list.length; i += 4)
      pine(at(list, i), at(list, i + 1), at(list, i + 2), at(list, i + 3), dark)
  }
  plant(PINES, 0)
  plant(SMALL_PINES, 0.1)

  for (let j = 0; j < 28; j++)
    for (let i = 0; i < 43; i++) {
      const c = cottage(i, j)
      if (c) put(HOUSE_X * K + i, HOUSE_Y * K + j, c[0], c[1])
    }
  for (let x = 74 * K; x < 90 * K; x++) {
    put(x, WATER, M.WOOD, x % 4 === 0 ? 0.5 : 1.6)
    put(x, WATER + 1, M.WOOD, 0.3)
  }
  for (const u of [74.5, 78, 81.5, 85, 88.5])
    for (let j = 2; j < 6; j++) put(Math.round(u * K), WATER + j, M.WOOD, 0)

  return { mat, base, turn }
}

function buildBank() {
  const b = new Uint8Array(CW * SH)
  const top = (u: number) =>
    105.2 -
    smooth(40, -8, u) * 9 -
    smooth(100, 150, u) * 4 +
    (noise(u / 5, 3) - 0.5) * 2.4 +
    (noise(u / 1.2, 5) - 0.5) * 0.9
  const set = (x: number, y: number) => {
    if (x >= 0 && x < CW && y >= 0 && y < SH) b[y * CW + x] = 1
  }
  for (let x = 0; x < CW; x++)
    for (let y = Math.max(0, Math.round(top(unit(x)) * K)); y < SH; y++) b[y * CW + x] = 1
  const r = random(8)
  const reed = (u: number, uh: number, lean: number, thick = 0): [number, number] => {
    const y0 = Math.round(top(u) * K)
    const h = Math.round(uh * K)
    for (let j = -1; j < h; j++) {
      const xx = Math.round((u + lean * (Math.max(0, j) / h) ** 2) * K)
      set(xx, y0 - j)
      if (j < h * thick) set(xx + 1, y0 - j)
    }
    return [Math.round((u + lean) * K), y0 - h]
  }
  for (let n = 0; n < 64; n++) reed(r() * 46, 2.5 + r() * 7.5, (r() - 0.5) * 6, 0.45)
  for (let n = 0; n < 26; n++) reed(44 + r() * 54, 0.8 + r() * 2, (r() - 0.5) * 2)
  for (let n = 0; n < 42; n++) reed(97 + r() * 41, 1.5 + r() * 5.5, (r() - 0.5) * 5, 0.4)
  const rushes = [9, 18, 2, 14, 23, 3, 20, 16, -2, 27, 12, 2, 5, 14, -1.5, 128, 13, -2, 133, 10, 2]
  for (let i = 0; i < rushes.length; i += 3) {
    const [tx, ty] = reed(at(rushes, i), at(rushes, i + 1), at(rushes, i + 2), 0.6)
    for (let j = 0; j < 10; j++)
      for (let k = -1; k < 2; k++) if (k === 0 || (j > 0 && j < 9)) set(tx + k, ty + j)
    for (let j = 1; j < 4; j++) set(tx, ty - j)
  }
  return b
}

const SMOKE = 12
const BOAT = [
  "LL......................RR",
  "LLh....ss......ss.....hhRR",
  ".hhhhhhhhhhhhhhhhhhhhhhhh.",
  "..mmmmmmmmmmmmmmmmmmmmmm..",
  "...hhhhhhhhhhhhhhhhhhhh...",
  "....kkkkkkkkkkkkkkkkkk....",
]

function drawSkyDynamic(ctx: DynamicDrawContext) {
  const { tone, mat, lamp, rain, mist, wind, t } = ctx
  const smoke = clamp(lamp * (1 - rain * 0.6) + mist * 0.5, 0, 1)
  if (smoke <= 0.05) return
  for (let n = 0; n < SMOKE; n++) {
    const a = (n / SMOKE + t / 2.4) % 1
    const px =
      (HOUSE_X + 16.2 + Math.sin(a * 5 + n) * (0.6 + a * 1.5) + a * (7 + wind * 14)) * K
    const py = (HOUSE_Y - 0.6 - a * 17 * (1 - wind * 0.55)) * K
    const rad = (0.5 + a * 2.5) * K
    const x0 = Math.max(0, Math.floor(px - rad))
    const x1 = Math.min(CW - 1, px + rad)
    for (let y = Math.max(0, Math.floor(py - rad)); y <= py + rad; y++)
      for (let x = x0; x <= x1; x++) {
        if ((x - px) ** 2 + (y - py) ** 2 > rad * rad) continue
        const i = y * CW + x
        if ((mat[i] as number) < M.WALL) tone[i] = (tone[i] as number) + (1 - a) * 0.6 * smoke
      }
  }
}

function drawWaterDynamic(ctx: DynamicDrawContext) {
  const { tone, t, night, rain, wind, sto, waterY } = ctx
  const by = waterY + 8 * K + (Math.max(rain, wind) > 0.4 && Math.sin(t * 5.235) > 0 ? 1 : 0)
  const bx = 51 * K
  const wood = lerp(2.9, 1.5, Math.max(night, sto * 0.6))
  const parts: Record<string, number> = {
    h: wood,
    m: wood * 0.55,
    s: wood * 0.75,
    k: 0.2,
    L: lerp(2.6, 1.3, night),
    R: lerp(2.6, 1.3, night),
  }
  BOAT.forEach((line, j) => {
    for (let k = 0; k < line.length; k++) {
      const part = parts[line[k] as string]
      if (part !== undefined) tone[(by + j) * CW + bx + k] = part
    }
  })
  for (let j = 0; j < 3; j++)
    for (let k = 4 + j; k < 22 - j; k++) {
      const sway = Math.round(Math.sin(t * 5.235 + k * 0.5 + j) * 1.2)
      const i = (by + 6 + j) * CW + bx + k + sway
      if (j < 2 || k % 3) tone[i] = Math.min(tone[i] as number, 0.5 + j * 0.3)
    }
}

export const highlandScene: ScenePreset = {
  id: "highland",
  nameZh: "苏格兰高地",
  nameEn: "Glen Orrin",
  taglineZh: "高地雪山 · 湖畔木屋 · 静谧芦苇",
  taglineEn: "Scottish Highlands · Loch Cottage · Reeds",
  shoreY: SHORE,
  hasWater: true,
  buildLand,
  buildBank,
  drawSkyDynamic,
  drawWaterDynamic,
}
