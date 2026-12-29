import { isMoonPointLit } from "./astronomy"
import {
  at,
  CH,
  clamp,
  CW,
  fairAt,
  fbm,
  K,
  lampAt,
  lerp,
  nightAt,
  noise,
  type Palette,
  type PixelWeatherDay,
  random,
  type RGB,
  SH,
  screen,
  smooth,
  UNITS,
  unit,
} from "./core"
import {
  FALLBACK_SCENE_PRESET,
  getLoadedScenePreset,
  loadScenePreset,
} from "./scenes"
import {
  FG,
  type ForegroundBuffers,
  type ForegroundColors,
  type LandBuffers,
  M,
  type SceneId,
  type ScenePreset,
} from "./scenes/types"

/* -------------------------------------------------------------------------------------------------
 * Shared animated sky & weather elements (clouds, birds, lightning bolt)
 * -----------------------------------------------------------------------------------------------*/

const CLOUDS = (
  [
    [6, 45, 5.5, 1.15, 3],
    [62, 42, 1.6, 0.8, 5],
    [100, 51, 3.2, 0.9, 9],
    [130, 49, 5, 1, 12],
    [-34, 43, 4.6, 1, 21],
    [-74, 47, 4, 0.9, 27],
  ] as [number, number, number, number, number][]
).map(([x, y, drift, s, seed]) => {
  const r = random(seed)
  const n = 7
  const puffs: RGB[] = []
  const top = 0.3 + r() * 0.4
  for (let i = 0; i < n; i++) {
    const u = i / (n - 1)
    const hump = Math.max(0, 1 - Math.abs(u - top) * 2.1)
    puffs.push([
      (u - 0.5) * 36 * s + (r() - 0.5) * 3,
      -(hump * 5.5 + r() * 1.5) * s,
      (2.4 + hump * 3.6 + r() * 2) * s,
    ])
  }
  for (let i = 0; i < 12; i++) {
    const p = puffs[Math.floor(r() * n)] as RGB
    const an = -Math.PI * (0.1 + r() * 0.8)
    puffs.push([
      p[0] + Math.cos(an) * p[2] * 0.8,
      p[1] + Math.sin(an) * p[2] * 0.8,
      p[2] * (0.28 + r() * 0.2),
    ])
  }
  return { x, y, drift, s, seed, puffs }
})

const BIRDS = [70, 34, 63, 31, 59, 36, 52, 33, 47, 38]
const WINGS_UP = [-4, -3, -3, -2, -2, -1, -1, -1, 0, 0, 1, -1, 2, -1, 3, -2, 4, -3, 0, 1]
const WINGS_DOWN = [-4, 2, -3, 1, -2, 0, -1, 0, 0, 0, 1, 0, 2, 0, 3, 1, 4, 2, 0, 1]

const BOLT = (() => {
  const out: number[] = []
  const line = (p: number[], w0: number, w1: number) => {
    const n = p.length / 2 - 1
    for (let k = 0; k < n; k++) {
      const x0 = at(p, k * 2) * K
      const y0 = at(p, k * 2 + 1) * K
      const x1 = at(p, k * 2 + 2) * K
      const y1 = at(p, k * 2 + 3) * K
      const steps = Math.ceil(Math.max(Math.abs(y1 - y0), Math.abs(x1 - x0)))
      for (let j = 0; j <= steps; j++) {
        const f = j / steps
        const w = Math.round(lerp(w0, w1, (k + f) / n))
        out.push(Math.round(lerp(x0, x1, f)), Math.round(lerp(y0, y1, f)), Math.max(1, w))
      }
    }
  }
  line([67, 12, 60, 21, 58, 25, 65, 25.5, 58, 34, 54, 39, 61, 39.5, 54, 50, 49, 57], 7, 1)
  line([57, 40, 66, 51, 64, 51.5, 68, 57], 3, 1)
  line([60, 22, 50, 30, 51, 31, 43, 37], 2, 1)
  return out
})()

export interface SceneState {
  h: number
  t: number
  rainT: number
  flash: number
  bolt: boolean
}

interface CachedGeometry {
  preset: ScenePreset
  land: LandBuffers
  bank: Uint8Array
  fg: ForegroundBuffers | null
}

const geometryCache = new Map<SceneId, CachedGeometry>()
let fallbackGeometry: CachedGeometry | null = null

if (import.meta.hot) {
  import.meta.hot.dispose(() => {
    geometryCache.clear()
    fallbackGeometry = null
  })
}

function getFallbackGeometry(): CachedGeometry {
  if (!fallbackGeometry) {
    fallbackGeometry = {
      preset: FALLBACK_SCENE_PRESET,
      land: FALLBACK_SCENE_PRESET.buildLand(),
      bank: FALLBACK_SCENE_PRESET.buildBank(),
      fg: null,
    }
  }
  return fallbackGeometry
}

export function getCachedGeometry(sceneId: SceneId): CachedGeometry {
  const existing = geometryCache.get(sceneId)
  if (existing) return existing
  const preset = getLoadedScenePreset(sceneId)
  if (!preset) return getFallbackGeometry()
  const built: CachedGeometry = {
    preset,
    land: preset.buildLand(),
    bank: preset.buildBank(),
    fg: preset.buildForeground ? preset.buildForeground() : null,
  }
  geometryCache.set(sceneId, built)
  return built
}

export function createScene(sceneId: SceneId, onSceneLoaded?: () => void) {
  let activeId: SceneId = sceneId
  let geom = getCachedGeometry(sceneId)
  let disposed = false

  const tone = new Float32Array(CW * SH)
  const still = new Float32Array(CW * SH)
  const moved = new Float32Array(CW * SH)
  // Multi-slot Risograph spot-ink intensity & slot selector buffers (up to 3 real-world building colors!)
  const spotBuf = new Float32Array(CW * SH)
  const spotStill = new Float32Array(CW * SH)
  const spotMoved = new Float32Array(CW * SH)
  const spotSlotBuf = new Uint8Array(CW * SH)
  const spotSlotStill = new Uint8Array(CW * SH)
  const spotSlotMoved = new Uint8Array(CW * SH)
  const kept: {
    sceneId: SceneId | null
    day: PixelWeatherDay | null
    h: number
    flash: number
    t: number
  } = {
    sceneId: null,
    day: null,
    h: 0,
    flash: 0,
    t: 0,
  }
  /**
   * Pixel palette index encoding:
   * - 0..3   = standard 4 Risograph inks (dark -> light)
   * - 4..9   = 3 architectural spot color slots (mid/bright pairs)
   * - 10..17 = 4 photographic foreground material slots (STONE, LEAF, WOOD, ACCENT; dark/lit pairs)
   */
  const idx = new Uint8Array(CW * CH)

  const r = random(77)
  const stars = Array.from({ length: 190 }, () => ({
    x: Math.floor(r() * CW),
    y: Math.floor(r() * 52 * K),
    m: r(),
    ph: r(),
  }))
  const drops = Array.from({ length: 400 }, (_, i) => ({
    x: ((i * 0.61803) % 1) * (CW + 40 * K),
    y: r() * SH,
    v: (74 + r() * 24) * K,
    near: r() > 0.55,
  }))
  const rings = Array.from({ length: 32 }, (_, i) => ({
    x: 4 + ((i * 0.61803) % 1) * (UNITS - 8),
    ratio: (i + r()) / 32,
    ph: r(),
    per: 0.6 + r() * 0.3,
  }))
  const flakes = Array.from({ length: 420 }, (_, i) => ({
    x: ((i * 0.61803) % 1) * CW,
    y: r() * SH,
    v: (7 + r() * 9) * K,
    sway: r() * 6.28,
    size: r(),
  }))

  function ensureSceneLoaded(id: SceneId) {
    if (geometryCache.has(id) || getLoadedScenePreset(id)) {
      geom = getCachedGeometry(id)
      return
    }
    void loadScenePreset(id)
      .then(() => {
        if (disposed || activeId !== id) return
        geom = getCachedGeometry(id)
        kept.sceneId = null
        onSceneLoaded?.()
      })
      .catch(() => {
        // Ignore chunk fetch errors when offline
      })
  }

  ensureSceneLoaded(sceneId)

  function setScene(nextId: SceneId) {
    if (nextId === activeId) return
    activeId = nextId
    geom = getCachedGeometry(nextId)
    kept.sceneId = null
    ensureSceneLoaded(nextId)
  }

  function dispose() {
    disposed = true
  }

  function getSpotColors() {
    if (geom.preset.spotColors?.length) return geom.preset.spotColors
    return geom.preset.spot ? [geom.preset.spot] : []
  }

  function getFgColors(): ForegroundColors {
    return geom.preset.fgColors ?? {}
  }

  function render(day: PixelWeatherDay, P: Palette, state: SceneState, useSpotInk = true) {
    const { preset, land, bank, fg } = geom
    const { mat, base, turn, accent, accentGlow, accentSlot } = land
    const spotList = useSpotInk ? getSpotColors() : []
    const hasSpot = spotList.length > 0
    const SHORE = preset.shoreY
    const WATER = SHORE * K
    // Per-column waterline supports true perspective angled shorelines (falls back to flat WATER)
    const waterCol = new Int16Array(CW)
    let minWater = WATER
    let maxWater = WATER
    if (preset.hasWater && preset.shoreAt) {
      minWater = SH
      maxWater = 0
      for (let x = 0; x < CW; x++) {
        const wy = clamp(Math.round(preset.shoreAt(unit(x)) * K), 2, SH - 2)
        waterCol[x] = wy
        if (wy < minWater) minWater = wy
        if (wy > maxWater) maxWater = wy
      }
    } else {
      waterCol.fill(WATER)
    }

    const { h, t, rainT, flash, bolt } = state
    const H = day.solar(h)
    const [top, horizon, curve, gain, lift, haze, glow, halo, cloud, mistTone, glitter] = P.tone
    const { storm: sto, rain, snow, wind, fog } = day.levels(h)

    const rawSun = day.sunAt(h)
    const rawMoon = day.moonAt(h)
    const sun = {
      x: Math.round(rawSun.x * K) / K,
      y: Math.round(rawSun.y * K) / K,
      up: rawSun.up,
    }
    const moon = {
      x: Math.round(rawMoon.x * K) / K,
      y: Math.round(rawMoon.y * K) / K,
      up: rawMoon.up,
      phase: rawMoon.phase,
      illumination: rawMoon.illumination,
    }
    const night = nightAt(H)
    const mist = Math.max(fog, 0.14 * (H > 8.4 ? smooth(8.4, 24, H) : 1 - smooth(4.6, 6.4, H)))
    const murk = fog * smooth(8.4, 9.6, H) * (1 - smooth(18.4, 20, H))
    const lamp = lampAt(H, Math.max(rain, snow, murk))
    const fair = fairAt(H) * (1 - smooth(0.55, 1, sto)) * (1 - murk)
    const daylight = 1 - night
    const lit = daylight * (1 - sto * 0.85) * (1 - murk * 0.7)
    const lx = clamp((sun.x - 66) / 40, -1, 1)
    const mlx = clamp((moon.x - 66) / 40, -1, 1)
    const sunR = 8.2 + (1 - clamp((58 - sun.y) / 34, 0, 1)) * 2.4
    const moonR = 7.45
    const skyOn = (1 - sto) * (1 - murk * 0.8)
    const low = 1 - night * 0.62
    const dim = Math.max(night, smooth(18.3, 19, H))
    const settled = day.settled(h)
    const white = settled * (1 - night * 0.45)

    const same =
      kept.sceneId === activeId && kept.day === day && kept.h === h && kept.flash === flash
    if (same && kept.t === t) {
      tone.set(moved)
      spotBuf.set(spotMoved)
      spotSlotBuf.set(spotSlotMoved)
    } else {
      if (same) {
        tone.set(still)
        spotBuf.set(spotStill)
        spotSlotBuf.set(spotSlotStill)
      } else {
        spotBuf.fill(0)
        spotSlotBuf.fill(0)
        const landLimit = preset.hasWater ? maxWater : SH
        const pigAtten = (1 - night * 0.65) * (1 - sto * 0.35) * (1 - murk * 0.72) * (1 - white * 0.55)
        // Strict night/dusk emissive gate: never glows in bright midday sun!
        const glowGain = smooth(0.28, 0.88, Math.max(night, smooth(18.2, 19.3, H), sto * 0.45)) * (1 - murk * 0.45)
        for (let y = 0; y < landLimit; y++) {
          const uy = unit(y)
          const v = clamp((uy - 21) / 45, 0, 1)
          const sky = lerp(top, horizon, v ** (curve * 0.82))
          for (let x = 0; x < CW; x++) {
            if (preset.hasWater && y >= (waterCol[x] as number)) continue
            const ux = unit(x)
            const i = y * CW + x
            const m = mat[i] as number
            const b = base[i] as number
            const n = turn[i] as number
            let o = sky

            if (m <= M.FAR && sun.up && skyOn > 0) {
              const d = Math.hypot(ux - sun.x, uy - sun.y)
              if (d < sunR) o = lerp(o, 3.2, smooth(0, 0.6, skyOn))
              else {
                const ring = Math.exp(-(d - sunR) / halo) * glow * skyOn * clamp(2.22 - o, 0, 1)
                o += ring * smooth(4, 26, uy + (ux < 48 ? 0 : 14))
              }
            }

            if (m === M.SKY) {
              if (night > 0.02) {
                const band = Math.exp(-(((ux * 0.62 + uy * 1.1 - 78) / 13) ** 2))
                o += band * (fbm(ux / 7, uy / 5) - 0.28) * 1.15 * night * (1 - v * 0.6)
                if (moon.up) {
                  const dx = ux - moon.x
                  const dy = uy - moon.y
                  const d = Math.hypot(dx, dy)
                  if (d < moonR) {
                    const litFace = isMoonPointLit(dx / moonR, dy / moonR, moon.phase, day.latitude)
                    if (litFace) {
                      const sea =
                        Math.hypot(dx + 2.2, dy + 1.8) < 2.3 ||
                        Math.hypot(dx + 0.2, dy + 3) < 1.5 ||
                        Math.hypot(dx - 2.6, dy - 1.6) < 1.7 ||
                        Math.hypot(dx - 1.6, dy + 3.6) < 1 ||
                        Math.hypot(dx + 1.6, dy - 3.6) < 0.9 ||
                        Math.hypot(dx - 4.6, dy + 1.4) < 0.7
                      const face = sea ? 2.05 + (fbm(dx + 20, dy + 20) - 0.5) * 0.7 : 3.2
                      o = lerp(o, face, smooth(0.15, 0.7, night))
                    } else {
                      // Subtle earthshine on the shadowed portion of the lunar disc
                      o = Math.max(o, o + 0.14 * night)
                    }
                  } else {
                    o += Math.exp(-(d - moonR) / 8) * 0.95 * night * clamp(moon.illumination * 1.15, 0.2, 1)
                  }
                }
              }
            } else if (m === M.FAR) {
              const behind = Math.min(o, 2.4)
              o = (b + n * lx * 0.62 * lit + n * mlx * 0.35 * night) * gain + lift
              if (b > 2.2) o = lerp(o, 1.5 * gain, sto * 0.8 * (1 - settled))
              else o = Math.min(o, behind - 0.42 - sto * 0.25)
              if (white > 0) o += white * (0.75 + n * 0.45)
              o = lerp(o, lerp(sky, horizon, 0.4), haze * (0.45 + 0.55 * smooth(34, 68, uy)))
            } else if (m === M.MID) {
              o = (b + n * lx * 0.5 * lit) * gain * low + lift * 0.7
              o = lerp(o, horizon * 0.8, haze * 0.34)
              if (white > 0) o += white * (0.55 + n * 0.5)
            } else if (m === M.NEAR) {
              o = (b + n * lx * 0.45 * lit + lit * 0.12) * gain * low + lift * 0.35
              if (white > 0) o += white * (1.25 + n * 0.35)
            } else if (m === M.TREE) {
              o = b + n * lx * 0.55 * lit + (lit - 0.6) * 0.12
              if (white > 0) o += white * (b > 0.4 ? 1.9 : b > 0.27 ? 0.5 : 0)
            } else if (m === M.WALL) {
              // Sunlit architectural facade: responds cleanly to sun direction and dims at night
              const dayTone = (b + n * lx * 0.52 * lit) * lerp(0.85, 1.05, gain) - sto * 0.3
              const nightTone = clamp(b * 0.36 + n * mlx * 0.14, 0.42, 1.05)
              o = lerp(dayTone, nightTone, dim)
            } else if (m === M.SIDE) {
              // Shadowed architectural side face
              const dayTone = (b + n * lx * 0.42 * lit) * lerp(0.82, 1.0, gain) - sto * 0.28
              const nightTone = clamp(b * 0.28 + n * mlx * 0.1, 0.22, 0.72)
              o = lerp(dayTone, nightTone, dim)
            } else if (m === M.METAL) {
              // Metallic spire / lattice: crisp contrast against sky both day and night
              const dayTone = b * lerp(0.88, 1.08, gain) + n * lx * 0.45 * lit - sto * 0.22
              const nightTone = clamp(b * 0.55 + 0.15, 0.45, 1.45)
              o = lerp(dayTone, nightTone, dim)
              if (white > 0) o = lerp(o, 2.6, white * 0.45)
            } else if (m === M.GLASS) {
              // Windows glow brightly at night, dusk, storms, snow, and fog
              const dayGlass = clamp(b + 0.35 * lit, 0.3, 1.15)
              o = lerp(dayGlass, 3.18, lamp)
            } else {
              // M.ROOF / M.WOOD
              o = b * lerp(1, 0.55, night) + n * lx * 0.3 * lit
              if (white > 0 && m === M.ROOF && b > 0.22)
                o = lerp(o, b < 0.36 ? 2.25 : 2.85, white)
            }

            if (murk > 0) {
              const deep = m === M.SKY ? 0.62 : m === M.FAR ? 0.86 : m === M.MID ? 0.66 : 0.34
              const drifts = 0.72 + 0.5 * fbm((ux + h * 5) / 16, uy / 5)
              o = lerp(o, mistTone, clamp(murk * deep * drifts * smooth(18, 46, uy), 0, 0.92))
            }
            if (flash > 0) o += flash * (m === M.SKY ? 0.9 : 0.35 + Math.max(0, -n) * 0.9)
            tone[i] = o
            if (hasSpot) {
              const pVal = accent ? (accent[i] as number) : 0
              const gVal = accentGlow ? (accentGlow[i] as number) : 0
              if (pVal > 0 || gVal > 0) {
                const slot = Math.max(1, accentSlot ? (accentSlot[i] as number) : 1)
                const cfg = spotList[slot - 1]
                const allowPig = cfg ? cfg.mode !== "emissive" : true
                const allowEm = cfg ? cfg.mode !== "pigment" : true
                const pigTerm = allowPig ? pVal * pigAtten * (0.8 + Math.max(0, -n * lx) * 0.42) : 0
                const emTerm = allowEm ? gVal * glowGain * 1.85 : 0
                const val = Math.max(pigTerm, emTerm)
                if (val > 0.02) {
                  spotBuf[i] = val
                  spotSlotBuf[i] = slot
                }
              }
            }
          }
        }

        // Fair-weather clouds
        if (fair > 0.01) {
          for (const c of CLOUDS) {
            const ox = c.x + (h - 13) * c.drift
            const x0 = Math.max(0, Math.floor((ox - 25 * c.s) * K))
            const x1 = Math.min(CW - 1, Math.ceil((ox + 25 * c.s) * K))
            const y0 = Math.max(0, Math.floor((c.y - 18 * c.s) * K))
            const topLit = lerp(cloud, cloud - 0.9, sto)
            for (let y = y0; y <= Math.min(WATER - 1, Math.round(c.y * K)); y++) {
              const ly = unit(y) - c.y
              for (let x = x0; x <= x1; x++) {
                const i = y * CW + x
                if ((mat[i] as number) !== M.SKY) continue
                const px = unit(x) - ox
                let best = 0
                let shade = 0
                for (const p of c.puffs) {
                  const dx = (px - p[0]) / p[2]
                  const dy = (ly - p[1]) / p[2]
                  const q = 1 - dx * dx - dy * dy
                  if (q > best) {
                    best = q
                    shade = -dy * 0.62 + dx * lx * 0.55
                  }
                }
                if (best <= 0) continue
                if (fair * (0.35 + Math.min(1, best * 2.2)) < screen(x + 5, y + 3)) continue
                const under = smooth(-5 * c.s, 0.5, ly) * lerp(0.95, 0.35, sto)
                const wisp = (fbm(px / 2.6 + c.seed, ly / 1.5) - 0.5) * 0.7
                tone[i] = clamp(topLit + shade * 0.75 + wisp - under, 0, 3.1) + flash * 0.6
              }
            }
          }
        }

        // Storm cloud deck
        if (sto > 0.01) {
          for (let k = 0; k < 3; k++) {
            const bot0 = lerp(-18 - k * 4, k === 0 ? 45 : k === 1 ? 32 : 18, sto)
            const dark = k === 0 ? 1 : k === 1 ? 0.62 : 0.22
            const w = k === 0 ? 7.2 : k === 1 ? 10.5 : 14
            const drift = h * (3 + k * 3)
            for (let x = 0; x < CW; x++) {
              const ux = unit(x)
              const q = (ux + drift) / w + k * 1.7
              const belly =
                Math.sqrt(Math.abs(Math.sin(q + Math.sin(q * 0.37) * 1.2))) * (3 + k * 1.2)
              const rag =
                (noise((ux + drift) / 20, 2 + k) - 0.5) * 12 +
                (noise((ux + drift) / 1.8, 8 + k) - 0.5) * 1.6
              const bottom = bot0 + belly + rag
              for (let y = 0; y < Math.min(WATER, bottom * K); y++) {
                const i = y * CW + x
                if ((mat[i] as number) !== M.SKY) continue
                const uy = unit(y)
                const roll = fbm((ux + drift) / 10, uy / 4 + k * 5)
                let o = dark + (roll - 0.45) * 0.75 + smooth(9, 0, bottom - uy) * 0.62
                o += flash * (0.5 + roll * 0.9)
                tone[i] = lerp(tone[i] as number, o, smooth(0, 0.3, sto))
              }
            }
          }
          if (rain > 0.02) {
            for (let y = 42 * K; y < WATER; y++) {
              for (let x = 0; x < CW; x++) {
                const i = y * CW + x
                if ((mat[i] as number) !== M.SKY) continue
                const q = Math.sin((unit(x) + unit(y) * 0.5 + h * 9) / 8.5)
                if (q > 0.1)
                  tone[i] =
                    (tone[i] as number) +
                    Math.min(1.95 - (tone[i] as number), (q - 0.1) * 0.6) * rain
              }
            }
          }
        }
        still.set(tone)
        spotStill.set(spotBuf)
        spotSlotStill.set(spotSlotBuf)
      }

      // Stars
      const starry = night * clamp(1 - sto * 1.3, 0, 1) * (1 - fog * 0.6)
      if (starry > 0.02) {
        for (const s of stars) {
          const ux = unit(s.x)
          const uy = unit(s.y)
          if (uy < 25 && ux < 46) continue
          const i = s.y * CW + s.x
          if ((mat[i] as number) !== M.SKY || s.m > starry * 1.15 - 0.1) continue
          if (Math.hypot(ux - moon.x, uy - moon.y) < moonR + 3) continue
          const twinkle = (s.ph + t / 2.4) % 1
          tone[i] = s.m < 0.22 ? 3.2 : twinkle < 0.16 ? 1.4 : s.m < 0.6 ? 2.9 : 2.1
          if (s.m >= 0.1) continue
          const arm = s.m < 0.04 ? 2 : 1
          for (let a = 1; a <= arm; a++)
            for (let q = 0; q < 4; q++) {
              const x = s.x + (q === 0 ? a : q === 1 ? -a : 0)
              const y = s.y + (q === 2 ? a : q === 3 ? -a : 0)
              const j = y * CW + x
              if (x < 0 || x >= CW || y < 0 || (mat[j] as number) !== M.SKY) continue
              tone[j] = Math.max(tone[j] as number, a < arm ? 3 : 2)
            }
        }
      }

      // Morning & evening birds / seagulls
      const early = smooth(5.8, 6.8, H) * (1 - smooth(8.4, 9.6, H))
      const late = smooth(17.4, 18.4, H) * (1 - smooth(20, 20.6, H))
      if (lit * (1 - snow) * (early + late) > 0.4) {
        for (let n = 0; n < BIRDS.length / 2; n++) {
          const px = Math.floor((((at(BIRDS, n * 2) + t * 16.25) % 156) - 9) * K)
          const py = Math.round((at(BIRDS, n * 2 + 1) + Math.sin(t * 2.618 + n) * 1.2) * K)
          const wings = Math.floor(t * 6 + n * 1.7) % 4 < 2 ? WINGS_UP : WINGS_DOWN
          for (let q = 0; q < wings.length; q += 2) {
            const x = px + at(wings, q)
            const y = py + at(wings, q + 1)
            if (x >= 0 && x < CW && y >= 0 && y < WATER && (mat[y * CW + x] as number) === M.SKY)
              tone[y * CW + x] = 0
          }
        }
      }

      // Scene-specific animated sky/city elements (beacon lights, aurora, neon waves, smoke)
      preset.drawSkyDynamic?.({
        tone,
        spot: spotBuf,
        spotSlot: spotSlotBuf,
        mat,
        h,
        H,
        t,
        night,
        lamp,
        rain,
        snow,
        wind,
        mist,
        sto,
        waterY: WATER,
      })

      // Mist over shoreline
      if (mist > 0.02) {
        for (let y = (SHORE - 19) * K; y < WATER; y++) {
          const uy = unit(y)
          for (let x = 0; x < CW; x++) {
            const i = y * CW + x
            if ((mat[i] as number) > M.TREE && (mat[i] as number) !== M.SKY) continue
            const ux = unit(x)
            const shore = Math.exp(-(((uy - (SHORE - 4)) / 3.2) ** 2)) * 0.85
            const above = Math.exp(-(((uy - (SHORE - 11) - Math.sin(ux / 17) * 1.5) / 2) ** 2)) * 0.5
            const n = 0.55 + 0.6 * fbm((ux + h * 5) / 12, uy / 2.5)
            const lie = (shore + above * smooth(90, 40, ux)) * n * mist
            tone[i] = lerp(tone[i] as number, mistTone, clamp(lie, 0, 0.9))
          }
        }
      }

      // Water reflections, ripples & solar/lunar glitter path (supports angled perspective shorelines!)
      if (preset.hasWater) {
        const bySun = sun.up && daylight > 0.3
        const lightX = bySun ? sun.x : moon.x
        const lightK = bySun
          ? daylight * skyOn * glitter
          : moon.up
            ? night * 0.95 * (1 - sto) * clamp(moon.illumination * 1.15, 0.18, 1)
            : 0
        for (let y = minWater; y < SH; y++) {
          for (let x = 0; x < CW; x++) {
            const wy = waterCol[x] as number
            if (y < wy) continue
            const i = y * CW + x
            if ((mat[i] as number) !== M.WATER) {
              tone[i] = (base[i] as number) * lerp(1, 0.6, night)
              continue
            }
            const n = y - wy
            const d = n / K
            const u = n / Math.max(1, SH - wy)
            const amp = (0.4 + d * 0.085) * (1 + wind * 0.9)
            const row = n + (Math.floor(t * 2.5 + 1e-6) % 24)
            const wob =
              Math.sin(d * 1.15 + t * 5.235) * 0.6 +
              Math.sin(d * 0.47 - t * 2.618 + 1) * 0.9 +
              Math.sin(n * 1.9 + t * 5.235) * 0.45
            const ux = unit(x)
            const chop =
              Math.sin(ux * 0.33 + d * 0.9 + t * 2.618) * 0.5 +
              Math.sin(ux * 0.17 - d * 0.6 - t * 5.235) * 0.5
            const sx = clamp(Math.round(x + (wob + chop * 0.9) * amp * K), 0, CW - 1)
            const syEdge = waterCol[sx] as number
            const sy = clamp(syEdge - 1 - Math.round(n * 1.55), 0, syEdge - 1)
            let o = tone[sy * CW + sx] as number
            if (hasSpot) {
              // Automatically reflect multi-slot building colors & neon/aurora into water ripples
              // with natural horizontal ripple breakup and softer reflection attenuation (no mirror-solid blobs!)
              const rippleBreak = 0.64 + 0.36 * Math.sin(n * 2.15 + ux * 0.32 + t * 3.1)
              const refSpot =
                (spotBuf[sy * CW + sx] as number) * (0.64 - u * 0.24) * rippleBreak * (1 - rain * 0.35)
              if (refSpot > 0.06) {
                spotBuf[i] = refSpot
                spotSlotBuf[i] = Math.max(1, spotSlotBuf[sy * CW + sx] as number)
              }
            }
            o = lerp(o, lerp(horizon, top, u), 0.16 + u * 0.14) - 0.22 - u * 0.2
            const glint =
              noise(ux / (5 + u * 4) + row * 3.7, n * (0.8 - u * 0.35)) +
              Math.sin(d * 2.1 + ux * 0.05 + t * 2.618) * 0.12
            if (glint > 0.76 - wind * 0.1) o += 0.42 * (1 - rain * 0.7)
            else if (glint < 0.2) o -= 0.27 * (1 - rain * 0.7)
            if (lightK > 0.02) {
              const dx = Math.abs(ux - lightX + wob * 1.2) / (2.2 + d * 0.4)
              if (dx < 1.5) {
                const band = Math.sin(
                  n * (1.9 - u * 0.5) - t * 5.235 + Math.sin(ux * 0.8 + d) * 1.2,
                )
                const kk = (1.35 - dx) * lightK
                if ((band * 0.5 + 0.5) * kk > 0.36) o = Math.max(o, 2.1 + kk * 1.1)
              }
            }
            tone[i] = o + flash * 0.5
          }
        }
      }

      moved.set(tone)
      spotMoved.set(spotBuf)
      spotSlotMoved.set(spotSlotBuf)
      Object.assign(kept, { sceneId: activeId, day, h, flash, t })
    }

    // Rain splash rings on water
    if (preset.hasWater && rain > 0.02) {
      for (const p of rings.slice(0, Math.round(rings.length * rain))) {
        const cycle = Math.floor(rainT / p.per + p.ph)
        const a = (rainT / p.per + p.ph) % 1
        const cx = (p.x + cycle * 37) % UNITS
        const py = SHORE + 3 + p.ratio * (105 - SHORE)
        const near = (py - SHORE) / Math.max(1, 105 - SHORE)
        const rx = (0.8 + a * (2.2 + near * 6)) * K
        const ry = rx * (0.26 + near * 0.1)
        const steps = Math.ceil(rx * 5)
        for (let q = 0; q < steps; q++) {
          const an = (q / steps) * Math.PI * 2
          const x = Math.round(cx * K + Math.cos(an) * rx)
          const y = Math.round(py * K + Math.sin(an) * ry)
          if (x < 0 || x >= CW || y < WATER + 2 || y >= SH) continue
          const i = y * CW + x
          if ((mat[i] as number) === M.WATER) tone[i] = Math.max(tone[i] as number, 3.2 - a * 1.5)
        }
        if (a < 0.2) {
          const x = Math.round(clamp(cx * K, 1, CW - 2))
          const y = Math.round(py * K) - (a < 0.1 ? 4 : 2)
          if (y >= WATER && y + 1 < SH) {
            tone[y * CW + x] = 3
            tone[(y + 1) * CW + x] = 3
            tone[(y + 1) * CW + x + (a < 0.1 ? 1 : -1)] = 2.6
          }
        }
      }
    }

    // Scene-specific dynamic water/foreground elements (boats, ferries, lantern pools, etc.)
    preset.drawWaterDynamic?.({
      tone,
      spot: spotBuf,
      spotSlot: spotSlotBuf,
      mat,
      h,
      H,
      t,
      night,
      lamp,
      rain,
      snow,
      wind,
      mist,
      sto,
      waterY: WATER,
    })

    // Quantize continuous tone to 4 discrete inks + multi-slot spot inks (4..9) + lit foreground (10..17)
    const fgGlowGate = smooth(0.26, 0.85, Math.max(night, smooth(18.2, 19.3, H), sto * 0.4))
    for (let y = 0; y < SH; y++) {
      // Softly fade the lowest 5 rows of foreground into ink 0 so it merges seamlessly with the bottom bar!
      const dBot = SH - 1 - y
      const botFade = dBot < 5 ? smooth(0, 5, dBot) : 1
      for (let x = 0; x < CW; x++) {
        const i = y * CW + x
        const dither = screen(x, y)

        // Rich photographic foreground layer (3D directional lighting + low-saturation native material colors)
        if (fg) {
          const fm = fg.mat[i] as number
          if (fm !== FG.NONE) {
            const open = settled > 0 && y > 0 && (fg.mat[i - CW] as number) === FG.NONE
            if (open && settled * 0.92 > dither) {
              idx[i] = night > 0.5 ? 2 : 3
              continue
            }
            if (fm === FG.DARK || botFade < dither * 0.92) {
              idx[i] = 0
              continue
            }
            const gVal = (fg.glow[i] as number) * fgGlowGate
            const baseS = fg.shade[i] as number
            const nVal = fg.turn[i] as number
            const dirLight = nVal * (lx * 0.24 * lit + mlx * 0.12 * night)
            const litAmt = clamp((baseS + dirLight) * lerp(1, 0.55, night) * (1 - sto * 0.22) + gVal * 1.15, 0, 1.35)
            // If spotInk is disabled (pure 4-ink archive mode), quantize foreground cleanly to 4 inks!
            if (!useSpotInk) {
              const v4 = clamp(litAmt * 1.35, 0, 2)
              idx[i] = v4 > dither + 0.55 ? 2 : v4 > dither * 0.9 ? 1 : 0
              continue
            }
            // Map FG.STONE (1) -> 10/11, FG.LEAF (2) -> 12/13, FG.WOOD (3) -> 14/15, FG.ACCENT (4) -> 16/17
            const pairBase = 10 + (fm - 1) * 2
            if (gVal > 0.15) {
              idx[i] = gVal > dither * 0.85 ? pairBase + 1 : pairBase
            } else if (litAmt < 0.28) {
              // Deep crevice shadow blends naturally into ink 0
              idx[i] = litAmt / 0.28 > dither ? pairBase : 0
            } else {
              const hiF = clamp((litAmt - 0.36) / 0.52, 0, 1)
              idx[i] = hiF > dither ? pairBase + 1 : pairBase
            }
            continue
          }
        }

        const bk = bank[i] as number
        if (bk) {
          const open = settled > 0 && y > 0 && !(bank[i - CW] as number)
          if (open && settled * 0.9 > dither) {
            idx[i] = night > 0.5 ? 2 : 3
          } else if (hasSpot && (spotBuf[i] as number) > 0.15 && (spotBuf[i] as number) > dither) {
            const slot = clamp(spotSlotBuf[i] || 1, 1, 3)
            const baseIdx = 4 + (slot - 1) * 2
            idx[i] = (spotBuf[i] as number) > 1.15 ? baseIdx + 1 : baseIdx
          } else if (bk === 2) {
            // Softly sunlit foreground stone/edge: ink 1 by day, gently dithered into dark silhouette at night
            const litEdge = (1 - night * 0.72) * (1 - sto * 0.3)
            idx[i] = litEdge > dither * 0.85 ? 1 : 0
          } else {
            idx[i] = 0
          }
          continue
        }
        const sp = hasSpot ? (spotBuf[i] as number) : 0
        if (sp > 0.08 && sp > dither * 0.92 + 0.04) {
          const slot = clamp(spotSlotBuf[i] || 1, 1, 3)
          const baseIdx = 4 + (slot - 1) * 2
          const brightF = clamp((sp - 0.85) / 0.85, 0, 1)
          idx[i] = brightF > dither ? baseIdx + 1 : baseIdx
          continue
        }
        const v = clamp(tone[i] as number, 0, 3)
        const f = Math.floor(v)
        const fr = clamp((v - f - 0.06) / 0.88, 0, 1)
        idx[i] = Math.min(3, f + (fr > dither ? 1 : 0))
      }
    }

    // Rain streaks & snowflakes (avoiding top-left location text and top-right temperature digits)
    const clear = (x: number) => (x > 74 * K ? 41 : 25) * K
    if (rain > 0.02) {
      for (const p of drops.slice(0, Math.round(drops.length * rain))) {
        const y = Math.floor((p.y + rainT * p.v) % SH)
        for (let j = 0; j < (p.near ? 11 : 6); j++) {
          const yy = y - j
          const xx = Math.round(p.x - 14 * K - yy * 0.34)
          if (yy < clear(xx) || yy >= SH - 1 || xx < 0 || xx >= CW) continue
          const i = yy * CW + xx
          const blocked = (bank[i] as number) || (fg ? (fg.mat[i] as number) : 0)
          if (!blocked) idx[i] = Math.min(3, (idx[i] as number) + (p.near ? 2 : 1))
        }
      }
    }

    if (snow > 0.02) {
      for (const p of flakes.slice(0, Math.round(flakes.length * snow))) {
        const y = Math.floor((p.y + t * p.v) % SH)
        const x = Math.round((p.x + Math.sin(t * 1.3 + p.sway) * 5 + CW) % CW)
        if (y < clear(x)) continue
        const size = p.size > 0.86 ? 3 : p.size > 0.5 ? 2 : 1
        for (let j = 0; j < size; j++)
          for (let k = 0; k < size; k++) {
            if (size === 3 && j !== 1 && k !== 1) continue
            if (y + j < SH - 1 && x + k < CW) idx[(y + j) * CW + x + k] = size === 1 ? 2 : 3
          }
      }
    }

    if (bolt) {
      for (let q = 0; q < BOLT.length; q += 3)
        for (let k = 0; k < at(BOLT, q + 2); k++)
          idx[at(BOLT, q + 1) * CW + at(BOLT, q) + k] = 3
    }

    idx.fill(0, SH * CW)
  }

  return {
    idx,
    render,
    setScene,
    dispose,
    getSpotColors,
    getFgColors,
  }
}
