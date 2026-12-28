/*
 * Core 4-ink pixel-print math, palettes, solar/day curves, bitmap numerals, and bilingual copy.
 * Pure TypeScript with zero DOM dependency.
 */

import {
  type CelestialBody,
  dayOfYearOf,
  type LunarBody,
  lunarPhaseAt,
  maxSolarAltitudeDeg,
  moonPositionAt,
  sunPositionAt,
} from "./astronomy"

export type PixelWeatherCondition =
  | "clear"
  | "partly-cloudy"
  | "cloudy"
  | "rain"
  | "storm"
  | "snow"
  | "wind"
  | "fog"

export type Locale = "zh" | "en"
export type Clock = 12 | 24

export interface PixelWeatherHour {
  temp: number
  condition?: PixelWeatherCondition
  /** 0 to 1 intensity (e.g. drizzle 0.35, downpour 1). */
  intensity?: number
  label?: string
}

/* -------------------------------------------------------------------------------------------------
 * Grid & math primitives
 * -----------------------------------------------------------------------------------------------*/

/** Cells per logical unit. */
export const K = 2
export const UNITS = 138
export const DEFAULT_SHORE = 71
/** Cells across the card, down the landscape, and down the whole card. */
export const CW = UNITS * K
export const SH = 108 * K
export const CH = 142 * K
export const unit = (cell: number) => (cell + 0.5) / K - 0.5

export const at = (a: ArrayLike<number>, i: number) => a[i] as number
export const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v))
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t
export const smooth = (a: number, b: number, v: number) => {
  const t = clamp((v - a) / (b - a), 0, 1)
  return t * t * (3 - 2 * t)
}

/** 8x8 ordered Bayer dither matrix normalized to (0, 1). */
const BAYER = (() => {
  const quarter = (x: number, y: number) => (y ? (x ? 1 : 3) : x ? 2 : 0)
  return Float32Array.from({ length: 64 }, (_, i) => {
    const x = i & 7
    const y = i >> 3
    let v = 0
    for (let bit = 0; bit < 3; bit++) v = v * 4 + quarter((x >> bit) & 1, (y >> bit) & 1)
    return (v + 0.5) / 64
  })
})()

export const screen = (x: number, y: number) => BAYER[(y & 7) * 8 + (x & 7)] as number

export function random(seed: number) {
  let a = seed
  return () => {
    a |= 0
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export const hash = (x: number, y: number) => {
  let h = (x * 374761393 + y * 668265263) | 0
  h = Math.imul(h ^ (h >>> 13), 1274126177)
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296
}

export const noise = (x: number, y: number) => {
  const xi = Math.floor(x)
  const yi = Math.floor(y)
  const u = smooth(0, 1, x - xi)
  const v = smooth(0, 1, y - yi)
  return lerp(
    lerp(hash(xi, yi), hash(xi + 1, yi), u),
    lerp(hash(xi, yi + 1), hash(xi + 1, yi + 1), u),
    v,
  )
}

export const fbm = (x: number, y: number) =>
  noise(x, y) * 0.55 + noise(x * 2.1, y * 2.1) * 0.3 + noise(x * 4.3, y * 4.3) * 0.15

export const ridge = (p: number[]) => (x: number) => {
  let i = 0
  while (i < p.length - 4 && x > at(p, i + 2)) i += 2
  const x0 = at(p, i)
  const x1 = at(p, i + 2)
  const k = smooth(x0, x1, x) * 0.35 + clamp((x - x0) / (x1 - x0), 0, 1) * 0.65
  return lerp(at(p, i + 1), at(p, i + 3), k)
}

export const keyed = (p: number[]) => (x: number) => {
  for (let i = 0; i < p.length - 2; i += 2)
    if (x <= at(p, i + 2))
      return lerp(at(p, i + 1), at(p, i + 3), smooth(at(p, i), at(p, i + 2), x))
  return at(p, p.length - 1)
}

/* -------------------------------------------------------------------------------------------------
 * 4-ink OKLab palette system
 * -----------------------------------------------------------------------------------------------*/

export type RGB = [number, number, number]

export type Tone = [
  top: number,
  horizon: number,
  curve: number,
  gain: number,
  lift: number,
  haze: number,
  glow: number,
  halo: number,
  cloud: number,
  mist: number,
  glitter: number,
]

interface Inks {
  lab: RGB[]
  /** 6 colours: 4 inks (dark -> light), outer ground, and card shadow on ground. */
  rgb: RGB[]
  tone: Tone
}

interface Stop extends Inks {
  h: number
}

const toLinear = (c: number) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)
const toGamma = (c: number) => (c <= 0.0031308 ? c * 12.92 : 1.055 * c ** (1 / 2.4) - 0.055)

export function hexToLab(x: string): RGB {
  const [r, g, b] = [0, 2, 4].map((i) =>
    toLinear(Number.parseInt(x.slice(i, i + 2), 16) / 255),
  ) as RGB
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b)
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b)
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b)
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ]
}

export function labToRgb([L, a, b]: RGB): RGB {
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3
  return [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ].map((c) => Math.round(255 * clamp(toGamma(clamp(c, 0, 1)), 0, 1))) as RGB
}

export const mixLab = (a: RGB, b: RGB, t: number) => a.map((v, i) => lerp(v, at(b, i), t)) as RGB

export function rgbToLab([r8, g8, b8]: RGB): RGB {
  const r = toLinear(r8 / 255)
  const g = toLinear(g8 / 255)
  const b = toLinear(b8 / 255)
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b)
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b)
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b)
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ]
}

/**
 * Harmonizes a city's signature Risograph spot ink with a given 4-ink palette set (`inkRgb[0..3]`),
 * returning two discrete print shades: [spotMid (shaded/pigment), spotBright (lit/emissive)].
 */
export function harmonizeSpotInk(
  spotHex: string,
  nightHex: string | undefined,
  paletteRgb: RGB[],
  night: number,
  gloom: number,
  emissive = false,
): [RGB, RGB] {
  const dayLab = hexToLab(spotHex)
  const nightLab = hexToLab(nightHex ?? spotHex)
  const baseLab = mixLab(dayLab, nightLab, clamp(night, 0, 1))
  const ink0 = rgbToLab(paletteRgb[0] as RGB)
  const ink1 = rgbToLab(paletteRgb[1] as RGB)
  const ink3 = rgbToLab(paletteRgb[3] as RGB)

  const muted = mixLab(baseLab, ink1, clamp(gloom * (emissive ? 0.25 : 0.42), 0, 0.45))
  const spotMid = mixLab(muted, ink0, emissive ? 0.14 : lerp(0.16, 0.36, night))
  const spotBright = mixLab(muted, ink3, emissive ? 0.18 : lerp(0.22, 0.14, night))
  return [labToRgb(spotMid), labToRgb(spotBright)]
}

/**
 * Harmonizes a foreground native material ink (stone, foliage, warm wood/bronze, or lantern/blossom accent)
 * with the active 4-ink weather palette so foreground elements feel authentically lit yet naturally embedded.
 */
export function harmonizeFgInk(
  dayHex: string,
  nightHex: string | undefined,
  paletteRgb: RGB[],
  night: number,
  gloom: number,
  emissive = false,
): [RGB, RGB] {
  const dayLab = hexToLab(dayHex)
  const nightLab = hexToLab(nightHex ?? dayHex)
  const baseLab = mixLab(dayLab, nightLab, clamp(night, 0, 1))
  const ink0 = rgbToLab(paletteRgb[0] as RGB)
  const ink1 = rgbToLab(paletteRgb[1] as RGB)
  const ink3 = rgbToLab(paletteRgb[3] as RGB)

  if (emissive && night > 0.35) {
    // Soft warm night accent (e.g., Bund bronze pillar lantern)
    const lit = mixLab(baseLab, ink3, 0.22)
    const mid = mixLab(baseLab, ink0, 0.28)
    return [labToRgb(mid), labToRgb(lit)]
  }

  // Keep foreground native colors restrained & harmonized with ambient weather palette
  const ambient = mixLab(baseLab, ink1, clamp(0.18 + gloom * 0.34, 0.18, 0.52))
  const nightEmbed = mixLab(ambient, ink0, clamp(night * 0.56, 0, 0.58))
  const fgDark = mixLab(nightEmbed, ink0, lerp(0.32, 0.52, night))
  const fgLit = mixLab(nightEmbed, ink3, lerp(0.18, 0.1, night))
  return [labToRgb(fgDark), labToRgb(fgLit)]
}

/** Smoothly cycles through a multi-color neon palette in OKLab space (phase 0..1 = one full loop). */
export function sampleCycleHex(hexList: readonly string[], phase: number): string {
  const n = hexList.length
  if (n <= 1) return hexList[0] ?? "ffffff"
  const p = (((phase % 1) + 1) % 1) * n
  const i0 = Math.floor(p) % n
  const i1 = (i0 + 1) % n
  const f = smooth(0, 1, p - Math.floor(p))
  const rgb = labToRgb(mixLab(hexToLab(hexList[i0] as string), hexToLab(hexList[i1] as string), f))
  return rgb.map((v) => v.toString(16).padStart(2, "0")).join("")
}

function inks(hexes: string, ...tone: Tone): Inks {
  const lab = hexes.split(" ").map(hexToLab)
  const ground = lab[4] as RGB
  const light = ground[0] > 0.5
  const shadow = mixLab(ground, lab[light ? 1 : 0] as RGB, light ? 0.26 : 0.6)
  return { lab, rgb: [...lab, shadow].map(labToRgb), tone }
}

const NIGHT = "0a1526 17375a 5b8fa8 f7e6b4 14293f"
const CLEAR_DAY: [number, Inks][] = [
  [0, inks(NIGHT, 0.04, 1.95, 1.75, 0.62, 0, 0.06, 0, 10, 1.1, 1.4, 1)],
  [
    4.2,
    inks("0c1a30 1b4268 6a9db3 f8e4b9 1b3850", 0.2, 2, 1.6, 0.6, 0.03, 0.1, 0.2, 12, 1.3, 1.7, 1),
  ],
  [
    5.6,
    inks(
      "14233c 2f5d7e e79a86 ffe2bb 6f8796",
      0.75,
      2.15,
      1.6,
      0.46,
      0.05,
      0.2,
      0.8,
      14,
      1.7,
      2.1,
      0.8,
    ),
  ],
  [
    7,
    inks("26304a c5545a f9a47c ffeac4 f5cba9", 1, 2.3, 1.5, 0.68, 0.1, 0.2, 0.9, 10, 2.5, 2.6, 1.1),
  ],
  [
    8.2,
    inks(
      "1c4049 4f9585 f5c389 fff1cb f3dcb0",
      1,
      2.45,
      1.45,
      0.78,
      0.1,
      0.24,
      0.9,
      11,
      2.7,
      2.7,
      1,
    ),
  ],
  [
    9.6,
    inks("133e49 168a94 86cfc2 fff2ce f0e4ba", 1, 2.5, 1.5, 0.95, 0.1, 0.22, 0.8, 10, 3, 2.7, 1),
  ],
  [
    12,
    inks("10394c 1576a8 78c4cb fff6da ebe2c0", 1, 2.4, 1.6, 1, 0.05, 0.15, 0.75, 9, 3.1, 2.6, 0.9),
  ],
  [
    15.2,
    inks("15414c 1c7f93 8accbd fff3cf ede3bb", 1, 2.45, 1.55, 0.95, 0.08, 0.2, 0.8, 10, 3, 2.6, 1),
  ],
  [
    17.7,
    inks(
      "1a3138 2c7a74 ecb559 fff1c0 efcf93",
      1,
      2.4,
      1.3,
      0.75,
      0.05,
      0.15,
      0.9,
      12,
      2.5,
      2.4,
      1.1,
    ),
  ],
  [
    19,
    inks("2b1a20 a9372b f3923a ffe196 f1b871", 1, 2.3, 1.3, 0.56, 0, 0.12, 1, 12, 2.3, 2.4, 1.2),
  ],
  [
    20.3,
    inks("141c2e 30506f e07a66 ffd9a2 c98873", 0.7, 2.35, 1.7, 0.42, 0, 0.08, 0.6, 14, 1.6, 2, 0.9),
  ],
  [
    21.5,
    inks("0b1628 193b60 5f94ad f9e6b2 172e47", 0.08, 2, 1.75, 0.62, 0, 0.06, 0, 10, 1.2, 1.5, 1),
  ],
  [24, inks(NIGHT, 0.04, 1.95, 1.75, 0.62, 0, 0.06, 0, 10, 1.1, 1.4, 1)],
]

const OVERCAST = inks(
  "17394a 2b7293 86b9bb fbf0d4 d9d5b9",
  1,
  2.3,
  1.5,
  0.92,
  0.05,
  0.2,
  0.7,
  10,
  2.8,
  2.5,
  0.8,
)
const WET = inks(
  "13222b 35575f 82a39b eae7c8 93a79c",
  0.8,
  1.92,
  1,
  0.66,
  0.05,
  0.3,
  0.3,
  10,
  1.9,
  2,
  0.3,
)
const DRYING = inks(
  "14272c 36625e 9bae86 f3eabd aeb78f",
  0.85,
  2.3,
  1,
  0.72,
  0.05,
  0.25,
  0.5,
  12,
  2,
  2,
  0.5,
)
const SNOWY = inks(
  "1a2c40 4b6d8c a9c4d3 fbf8ee cddae2",
  0.8,
  2.1,
  1.1,
  0.8,
  0.12,
  0.3,
  0.3,
  10,
  2.2,
  2.4,
  0.3,
)
const FOGGY = inks(
  "22313a 5a757f b3c1bd f4f0df c8cfc8",
  0.9,
  2.2,
  1.1,
  0.7,
  0.12,
  0.4,
  0.3,
  12,
  2.2,
  2.4,
  0.3,
)

/* -------------------------------------------------------------------------------------------------
 * Day forecast curves
 * -----------------------------------------------------------------------------------------------*/

export interface Levels {
  storm: number
  rain: number
  bolt: number
  snow: number
  fog: number
  wind: number
}
const LEVELS = ["storm", "rain", "bolt", "snow", "fog", "wind"] as const

function levelsOf(hour: PixelWeatherHour): Levels {
  const v: Levels = { storm: 0, rain: 0, bolt: 0, snow: 0, fog: 0, wind: 0 }
  const c = hour.condition ?? "clear"
  const i = clamp(hour.intensity ?? (c === "rain" || c === "snow" ? 0.75 : 1), 0, 1)
  if (c === "partly-cloudy") v.storm = 0.18 * i
  else if (c === "cloudy") v.storm = 0.82 * i
  else if (c === "rain") {
    v.storm = lerp(0.75, 1, i)
    v.rain = i
  } else if (c === "storm") {
    v.storm = 1
    v.rain = i
    v.bolt = 1
  } else if (c === "snow") {
    v.storm = lerp(0.6, 0.9, i)
    v.snow = i
  } else if (c === "fog") v.fog = i
  else if (c === "wind") {
    v.storm = 0.12 * i
    v.wind = i
  }
  return v
}

export interface PixelWeatherDay {
  hours: PixelWeatherHour[]
  last: number
  bars: number
  sunrise: number
  sunset: number
  latitude: number
  dayOfYear: number
  maxSolarAltDeg: number
  lunarPhase: number
  lunarIllumination: number
  temp: (h: number) => number
  levels: (h: number) => Levels
  settled: (h: number) => number
  solar: (h: number) => number
  sunAt: (h: number) => CelestialBody
  moonAt: (h: number) => LunarBody
  lightAt: (h: number) => CelestialBody
  rise: (h: number) => number
  stops: Stop[]
}

function parseTime(v: string | number | undefined, or: number) {
  if (typeof v === "number") return Number.isFinite(v) ? v : or
  const m = v ? /(\d{1,2}):(\d{2})/.exec(v) : null
  return m ? Number(m[1]) + Number(m[2]) / 60 : or
}

const SUNRISE = 6
const SUNSET = 20 + 2 / 60

export function createDay(
  hourly: readonly PixelWeatherHour[],
  options: {
    sunrise?: string | number
    sunset?: string | number
    unit?: "C" | "F"
    latitude?: number
    date?: Date | string
  } = {},
): PixelWeatherDay {
  const known = (h?: PixelWeatherHour | null) => Number.isFinite(h?.temp)
  let before = hourly.find(known)?.temp ?? 0
  const hours = hourly.slice(0, 25).map((h) => {
    if (known(h)) before = h.temp
    return { ...h, temp: before }
  })
  if (!hours.length) hours.push({ temp: 0 })
  const last = hours.length - 1
  const sunrise = clamp(parseTime(options.sunrise, SUNRISE), 0.5, 21)
  const set = parseTime(options.sunset, SUNSET)
  const sunset = clamp(set < sunrise ? set + 24 : set, sunrise + 2, 23.5)
  const latitude = Number.isFinite(options.latitude) ? (options.latitude as number) : 22.5431
  const dateObj =
    options.date instanceof Date
      ? options.date
      : typeof options.date === "string"
        ? new Date(options.date)
        : new Date()
  const dayOfYear = dayOfYearOf(dateObj)
  const maxSolarAltDeg = maxSolarAltitudeDeg(latitude, dayOfYear)
  const lunar = lunarPhaseAt(dateObj)

  const levels = hours.map(levelsOf)
  const span = (h: number) => {
    const a = clamp(Math.floor(h), 0, Math.max(0, last - 1))
    return { a, b: Math.min(last, a + 1), f: clamp(h - a, 0, 1) }
  }
  const temp = (h: number) => {
    const { a, b, f } = span(h)
    return lerp((hours[a] as PixelWeatherHour).temp, (hours[b] as PixelWeatherHour).temp, f)
  }
  const levelsAt = (h: number) => {
    const { a, b, f } = span(h)
    const out = {} as Levels
    const k = smooth(0.25, 1, f)
    for (const n of LEVELS) out[n] = lerp((levels[a] as Levels)[n], (levels[b] as Levels)[n], k)
    return out
  }

  const marks = [
    [0, 0],
    [sunrise, SUNRISE],
    [sunset, SUNSET],
    [24, 24],
  ] as [number, number][]
  const warp = (from: 0 | 1, to: 0 | 1) => (v: number) => {
    let i = 0
    while (i < 2 && v > (marks[i + 1] as [number, number])[from]) i++
    const p = marks[i] as [number, number]
    const q = marks[i + 1] as [number, number]
    return p[to] + ((v - p[from]) / (q[from] - p[from])) * (q[to] - p[to])
  }
  const solar = warp(0, 1)

  const temps = hours.map((h) => h.temp)
  const low = Math.min(...temps)
  const range = Math.max(options.unit === "F" ? 25.2 : 14, Math.max(...temps) - low)

  const sunAtReal = (h: number) => sunPositionAt(h, sunrise, sunset, latitude, dayOfYear)
  const moonAtReal = (h: number) => moonPositionAt(h, sunrise, sunset, latitude, dateObj)
  const lightAtReal = (h: number) => {
    const H = solar(h)
    return H > 5 && H < 20.6 ? sunAtReal(h) : moonAtReal(h)
  }

  return {
    hours,
    last,
    bars: Math.min(24, hours.length),
    sunrise,
    sunset,
    latitude,
    dayOfYear,
    maxSolarAltDeg,
    lunarPhase: lunar.phase,
    lunarIllumination: lunar.illumination,
    temp,
    levels: levelsAt,
    settled: (h) => {
      let sum = 0
      levels.forEach((l, i) => {
        if (l.snow && i <= h) sum += l.snow * (i === 0 ? 1.5 : Math.min(1, h - i))
      })
      return clamp(sum / 1.5, 0, 1)
    },
    solar,
    sunAt: sunAtReal,
    moonAt: moonAtReal,
    lightAt: lightAtReal,
    rise: (h) => ((temp(h) - low) / range) * 12.04,
    stops: createStops(levels, levelsAt, solar, warp(1, 0)),
  }
}

function createStops(
  levels: Levels[],
  levelsAt: (h: number) => Levels,
  solar: (h: number) => number,
  clock: (h: number) => number,
): Stop[] {
  let stops: Stop[] = CLEAR_DAY.map(([h, set]) => ({ ...set, h: clock(h) }))
  stops = stops.filter((s) => {
    const H = solar(s.h)
    const edge = Math.abs(H - 5.6) < 0.05 || Math.abs(H - 20.3) < 0.05
    return !edge || levelsAt(s.h).storm < 0.55
  })
  const cover = (from: number, to: number, add: Stop[]) => {
    stops = stops.filter((s) => s.h < from || s.h > to || s.h === 0 || s.h === 24)
    stops.push(...add.filter((s) => s.h > 0.1 && s.h < 23.9))
  }
  const byDay = (h: number) => solar(h) > 6.6 && solar(h) < 19.6
  const falls = levels.map((l, h) => byDay(h) && Math.max(l.rain, l.snow) > 0.1)
  const each = (on: boolean[], done: (from: number, to: number) => void) => {
    for (let s = 0; s < on.length; s++) {
      if (!on[s]) continue
      let e = s
      while (on[e + 1] || on[e + 2]) e++
      done(s, e)
      s = e
    }
  }
  const hold = (set: Inks) => (s: number, e: number) =>
    cover(
      s - 0.7,
      e + 0.7,
      (s === e ? [s] : [s, e]).map((h) => ({ ...set, h })),
    )

  each(
    levels.map((l, h) => byDay(h) && l.storm > 0.6 && !falls[h - 1] && !falls[h] && !falls[h + 1]),
    hold(OVERCAST),
  )
  each(
    levels.map((l, h) => byDay(h) && solar(h) > 8.6 && l.fog > 0.5),
    hold(FOGGY),
  )
  each(falls, (s, e) => {
    const from = s - 1.4
    const to = e > s ? e + 0.5 : e + 1.2
    const kind = (h: number) => ((levels[h]?.snow ?? 0) > (levels[h]?.rain ?? 0) ? SNOWY : WET)
    const add: Stop[] = []
    if (byDay(from)) add.push({ ...OVERCAST, h: from })
    const end = Math.max(s, e - 1)
    for (let h = s; h <= end; h++)
      if (h === s || h === end || kind(h) !== kind(h - 1)) add.push({ ...kind(h), h })
    if (byDay(to)) add.push({ ...(kind(end) === SNOWY ? OVERCAST : DRYING), h: to })
    cover(from - 0.3, to + 0.3, add)
  })
  return stops
    .sort((a, b) => a.h - b.h)
    .filter((s, i, all) => !i || s.h - (all[i - 1] as Stop).h > 0.05)
}

export interface Palette {
  a: RGB[]
  b: RGB[]
  wave: number
  mix: RGB[]
  tone: Tone
  /** Perceptual lightness of the outer ground colour (0 dark .. 1 bright) for adaptive chrome UI. */
  groundLightness: number
}

export function paletteAt(day: PixelWeatherDay, h: number): Palette {
  const { stops } = day
  let i = 0
  while (i < stops.length - 2 && h > (stops[i + 1] as Stop).h) i++
  const a = stops[i] as Stop
  const b = stops[i + 1] as Stop
  const span = Math.max(1e-4, b.h - a.h)
  const k = clamp((h - a.h) / span, 0, 1)
  const t = smooth(0, 1, k)
  const mix = a.lab.map((l, n) => labToRgb(mixLab(l, b.lab[n] as RGB, t)))
  const groundL = lerp((a.lab[4] as RGB)[0], (b.lab[4] as RGB)[0], t)
  return {
    a: a.rgb,
    b: b.rgb,
    wave: smooth(0.16, 0.84, k),
    mix,
    tone: a.tone.map((v, n) => lerp(v, at(b.tone, n), t)) as Tone,
    groundLightness: groundL,
  }
}

/* -------------------------------------------------------------------------------------------------
 * Celestial positions
 * -----------------------------------------------------------------------------------------------*/

export interface Body {
  x: number
  y: number
  up: boolean
}

export const fairAt = keyed([
  0, 0, 6, 0.2, 8, 0.4, 10, 0.85, 12, 1, 14, 1, 17, 0.9, 19.5, 0.75, 21, 0.12, 24, 0,
])
export const nightAt = (H: number) => 1 - smooth(4.6, 6.4, H) * (1 - smooth(19.4, 21, H))
export const lampAt = (H: number, gloom: number) =>
  clamp(1 - smooth(5.8, 6.6, H) + smooth(0.05, 0.9, gloom) + smooth(18.4, 19.2, H), 0, 1)

/* -------------------------------------------------------------------------------------------------
 * Bitmap numerals (5x10 skeleton rasterized to cells with chamfered outer corners)
 * -----------------------------------------------------------------------------------------------*/

const O = "#...#"
const dots = (rows: string[], from = 0) =>
  rows.flatMap((r, y) =>
    [...r].flatMap((c, x) => (c === "#" ? [[x, y + from] as [number, number]] : [])),
  )
const slant = (x0: number, y0: number, x1: number, y1: number) =>
  Array.from({ length: y1 - y0 + 1 }, (_, i): [number, number] => [
    Math.round(lerp(x0, x1, i / (y1 - y0)) * 100) / 100,
    y0 + i,
  ])

const GLYPHS: [number, number][][] = [
  dots([".###.", O, O, O, "#.#.#", "#.#.#", O, O, O, ".###."]),
  dots(["..#..", ".##..", "..#..", "..#..", "..#..", "..#..", "..#..", "..#..", "..#..", "#####"]),
  [...dots([".###.", O, O, "....#"]), ...slant(3.67, 4, 1, 8), ...dots(["#####"], 9)],
  dots([".###.", O, "....#", "....#", "..##.", "....#", "....#", "....#", O, ".###."]),
  [
    ...slant(2.67, 0, 1, 5),
    [0.33, 6],
    [0.67, 6],
    ...dots(["...#.", "...#.", "#####", "...#.", "...#."], 5),
  ],
  dots(["#####", "#....", "#....", "#....", "####.", "....#", "....#", "....#", O, ".###."]),
  dots([".###.", O, "#....", "#....", "####.", O, O, O, O, ".###."]),
  [...dots(["#####", O, "....#"]), ...slant(3.67, 3, 1.67, 9)],
  dots([".###.", O, O, O, ".###.", O, O, O, O, ".###."]),
  dots([".###.", O, O, O, O, ".####", "....#", "....#", O, ".###."]),
]

/** Compact, uniform pixel glyphs (digits & C/F share identical width, height, stroke & bevels). */
export const DIGIT_W = Math.round(10.5 * K) // 21px at K=2
export const DIGIT_H = 23 * K // 46px at K=2 (~18% smaller than 28*K, flush with C/F)

function buildPixelGlyph(glyph: [number, number][]): Uint8Array {
  const E = Math.round(2.5 * K) // 5px stroke
  const b = new Uint8Array(DIGIT_W * DIGIT_H)
  for (const [mx, my] of glyph) {
    const x0 = Math.round(mx * 2 * K) // 0, 4, 8, 12, 16 -> ends at 21 (perfectly symmetric)
    const y0 = Math.round(my * 2.25 * K) // 0, 5, 9, 14, 18, 23, 27, 32, 36, 41 -> ends at 46 (symmetric)
    for (let y = y0; y < Math.min(DIGIT_H, y0 + E); y++)
      for (let x = x0; x < Math.min(DIGIT_W, x0 + E); x++) b[y * DIGIT_W + x] = 1
  }
  const on = (x: number, y: number) =>
    x >= 0 && y >= 0 && x < DIGIT_W && y < DIGIT_H && at(b, y * DIGIT_W + x) === 1
  const cut: number[] = []
  for (let y = 0; y < DIGIT_H; y++)
    for (let x = 0; x < DIGIT_W; x++)
      for (const dx of [1, -1])
        for (const dy of [1, -1]) {
          let ok = on(x, y)
          for (let n = 0; n < 3 && ok; n++)
            ok =
              on(x + dx * n, y) &&
              on(x, y + dy * n) &&
              !on(x + dx * n, y - dy) &&
              !on(x - dx, y + dy * n)
          if (ok) cut.push(y * DIGIT_W + x, y * DIGIT_W + x + dx, (y + dy) * DIGIT_W + x)
        }
  for (const i of cut) b[i] = 0
  return b
}

export const DIGITS = GLYPHS.map(buildPixelGlyph)

export const DEGREE_W = 6 * K // 12px ring
export const DEGREE = Uint8Array.from({ length: DEGREE_W * DEGREE_W }, (_, i) => {
  const c = (DEGREE_W - 1) / 2
  const d = Math.hypot((i % DEGREE_W) - c, Math.floor(i / DEGREE_W) - c)
  return d < DEGREE_W / 2 && d > DEGREE_W / 2 - 3.6 ? 1 : 0
})

/** Full-height pixel C/F glyphs sharing exact DIGIT_W x DIGIT_H so digits & letters align top & bottom. */
export const UNIT_W = DIGIT_W
export const UNIT_H = DIGIT_H

export const UNIT_C = buildPixelGlyph(
  dots([
    ".###.",
    "#...#",
    "#....",
    "#....",
    "#....",
    "#....",
    "#....",
    "#....",
    "#...#",
    ".###.",
  ]),
)

export const UNIT_F = buildPixelGlyph(
  dots([
    "#####",
    "#....",
    "#....",
    "#....",
    "####.",
    "#....",
    "#....",
    "#....",
    "#....",
    "#....",
  ]),
)

/* -------------------------------------------------------------------------------------------------
 * Bilingual copy & WMO weather code mapping
 * -----------------------------------------------------------------------------------------------*/

export function hourLabel(h: number, clock: Clock, locale: Locale = "zh") {
  const n = ((Math.round(h) % 24) + 24) % 24
  if (clock === 24) return `${String(n).padStart(2, "0")}:00`
  if (locale === "zh") {
    if (n === 0) return "午夜"
    if (n === 12) return "正午"
    return n < 12 ? `上午 ${n}点` : `下午 ${n - 12}点`
  }
  if (n === 0) return "Midnight"
  if (n === 12) return "Noon"
  return n < 12 ? `${n} am` : `${n - 12} pm`
}

export function timeLabel(v: number, clock: Clock) {
  const m = Math.round(v * 60)
  const h = Math.floor(m / 60) % 24
  const mm = String(m % 60).padStart(2, "0")
  if (clock === 24) return `${String(h).padStart(2, "0")}:${mm}`
  return `${h % 12 || 12}:${mm} ${h < 12 ? "am" : "pm"}`
}

export function conditionLabel(
  day: PixelWeatherDay,
  hour: number,
  clock: Clock,
  locale: Locale = "zh",
) {
  const h = clamp(Math.round(hour), 0, day.last)
  const { label, condition = "clear", intensity: i = 0.75 } = day.hours[h] as PixelWeatherHour
  if (label) return label

  if (locale === "zh") {
    if (condition === "storm") return "雷阵雨"
    if (condition === "rain") return i < 0.45 ? "小雨" : i > 0.85 ? "大雨" : "中雨"
    if (condition === "snow") return i < 0.45 ? "小雪" : i > 0.85 ? "暴雪" : "中雪"
    if (condition === "fog") return h > 3 && h < 10 ? "晨雾" : i < 0.5 ? "薄雾" : "浓雾"
    if (condition === "cloudy") return "阴天"
    if (condition === "wind") return "大风"
    if (h <= day.sunset && h > day.sunset - 1.6) return `日落 ${timeLabel(day.sunset, clock)}`
    if (condition === "partly-cloudy") return "多云"
    if (nightAt(day.solar(h)) > 0.55) return "晴夜"
    return h < day.sunrise || h > day.sunset ? "晴朗" : "晴天"
  }

  if (condition === "storm") return "Thunderstorm"
  if (condition === "rain") return i < 0.45 ? "Light rain" : i > 0.85 ? "Heavy rain" : "Rain"
  if (condition === "snow") return i < 0.45 ? "Light snow" : i > 0.85 ? "Heavy snow" : "Snow"
  if (condition === "fog") return h > 3 && h < 10 ? "Morning mist" : i < 0.5 ? "Mist" : "Fog"
  if (condition === "cloudy") return "Cloudy"
  if (condition === "wind") return "Windy"
  if (h <= day.sunset && h > day.sunset - 1.6) return `Sunset ${timeLabel(day.sunset, clock)}`
  if (condition === "partly-cloudy") return "Partly cloudy"
  if (nightAt(day.solar(h)) > 0.55) return "Clear night"
  return h < day.sunrise || h > day.sunset ? "Clear" : "Sunny"
}

/** Maps Open-Meteo WMO weather codes (plus optional wind speed km/h) into PixelWeather conditions. */
export function fromWeatherCode(
  code: number,
  windSpeedKmh = 0,
): { condition: PixelWeatherCondition; intensity: number } {
  const is = (condition: PixelWeatherCondition, intensity = 1) => ({ condition, intensity })
  if (code >= 95) return is("storm", code === 95 ? 0.8 : 1)
  if (code >= 85) return is("snow", code === 85 ? 0.5 : 1)
  if (code >= 80) return is("rain", code === 80 ? 0.5 : code === 81 ? 0.75 : 1)
  if (code >= 71) return is("snow", code === 73 ? 0.7 : code === 75 ? 1 : 0.4)
  if (code >= 61) return is("rain", code === 65 || code === 67 ? 1 : code === 63 ? 0.7 : 0.4)
  if (code >= 51) return is("rain", code === 55 || code === 57 ? 0.4 : code === 53 ? 0.3 : 0.2)
  if (code >= 45) return is("fog", code === 48 ? 1 : 0.75)
  if (code === 3) return is("cloudy")
  if (windSpeedKmh >= 30 && code <= 2) return is("wind", clamp((windSpeedKmh - 24) / 30, 0.45, 1))
  if (code === 2) return is("partly-cloudy")
  return is("clear")
}

export function cToF(c: number) {
  return (c * 9) / 5 + 32
}
