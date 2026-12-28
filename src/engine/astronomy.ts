/*
 * Pure, stateless astronomical functions for real solar altitude and lunar phase/trajectory.
 * Zero DOM/side effects; computed only when the scrubbed hour changes (cached in the static layer).
 */

import { clamp, lerp } from "./core"

const DEG = Math.PI / 180
const RAD = 180 / Math.PI
/** Synodic month in days (new moon to new moon). */
const SYNODIC_MONTH = 29.530588853
/** Reference new moon epoch: 2000-01-06 18:14:00 UTC. */
const NEW_MOON_EPOCH_MS = Date.UTC(2000, 0, 6, 18, 14, 0)

export interface CelestialBody {
  /** Horizontal position in logical units (0..138). */
  x: number
  /** Vertical position in logical units (0..108, smaller is higher in the sky). */
  y: number
  /** Whether the disc is above the horizon enough to render. */
  up: boolean
  /** True geometric altitude angle in degrees (-90..+90). */
  altitudeDeg: number
}

export interface LunarBody extends CelestialBody {
  /** Synodic phase 0..1 (0 = new, 0.25 = first quarter, 0.5 = full, 0.75 = last quarter). */
  phase: number
  /** Illuminated fraction of the lunar disc (0..1). */
  illumination: number
}

/** 1-based day of year (1..366). */
export function dayOfYearOf(date: Date): number {
  const start = Date.UTC(date.getUTCFullYear(), 0, 0)
  const curr = Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate())
  return Math.floor((curr - start) / 86_400_000)
}

/** Approximate solar declination in degrees (-23.44..+23.44) for a given day of year. */
export function solarDeclinationDeg(dayOfYear: number): number {
  return 23.44 * Math.sin(((2 * Math.PI) / 365) * (dayOfYear - 81))
}

/** Maximum solar altitude at solar noon for a given latitude and day of year (0..90 deg). */
export function maxSolarAltitudeDeg(latitudeDeg: number, dayOfYear: number): number {
  const decl = solarDeclinationDeg(dayOfYear)
  return clamp(90 - Math.abs(latitudeDeg - decl), 0, 90)
}

/**
 * Computes true solar altitude (degrees) at local clock hour `h`, anchored to the city's real
 * solar noon `(sunrise + sunset) / 2` and latitude/date.
 */
export function solarAltitudeAt(
  hour: number,
  sunrise: number,
  sunset: number,
  latitudeDeg: number,
  dayOfYear: number,
): number {
  const phi = latitudeDeg * DEG
  const delta = solarDeclinationDeg(dayOfYear) * DEG
  const solarNoon = (sunrise + sunset) / 2
  const omega = (hour - solarNoon) * 15 * DEG
  const sinAlt = Math.sin(phi) * Math.sin(delta) + Math.cos(phi) * Math.cos(delta) * Math.cos(omega)
  return Math.asin(clamp(sinAlt, -1, 1)) * RAD
}

/**
 * Maps real solar altitude + east-to-west progress onto the 138x108 canvas coordinate system.
 * Horizon sits at uy = 64, zenith (90 deg) reaches uy = 14.
 */
export function sunPositionAt(
  hour: number,
  sunrise: number,
  sunset: number,
  latitudeDeg: number,
  dayOfYear: number,
): CelestialBody {
  const altDeg = solarAltitudeAt(hour, sunrise, sunset, latitudeDeg, dayOfYear)
  const dayLen = Math.max(2, sunset - sunrise)
  const progress = (hour - sunrise) / dayLen
  // East (left) -> West (right), avoiding the top-right temperature numeral area
  const x = lerp(12, 92, clamp(progress, -0.15, 1.15)) + 6 * Math.sin(Math.PI * clamp(progress, 0, 1))
  // Map altitude 0..90 deg -> uy 64..14 with gentle perspective curve so low winter suns look genuinely low
  const norm = altDeg >= 0 ? Math.pow(altDeg / 90, 0.82) : altDeg / 90
  const y = 64 - 50 * norm
  return {
    x,
    y,
    up: altDeg > -5.5,
    altitudeDeg: altDeg,
  }
}

/**
 * Computes lunar synodic phase (0..1) and illuminated fraction (0..1) for a UTC timestamp.
 */
export function lunarPhaseAt(date: Date): { phase: number; illumination: number } {
  const days = (date.getTime() - NEW_MOON_EPOCH_MS) / 86_400_000
  const phase = ((days / SYNODIC_MONTH) % 1 + 1) % 1
  const illumination = 0.5 * (1 - Math.cos(phase * 2 * Math.PI))
  return { phase, illumination }
}

/**
 * Computes approximate real lunar position & phase at local clock hour `h`.
 * The moon lags the sun by `phase * 24` hours, so:
 * - New moon (0.0): transits near noon (invisible against sun)
 * - First quarter (0.25): rises near noon, transits at dusk (18:00), sets near midnight
 * - Full moon (0.5): rises near sunset (18:00), transits at midnight (00:00), sets near sunrise
 * - Last quarter (0.75): rises near midnight, transits at dawn (06:00), sets near noon
 */
export function moonPositionAt(
  hour: number,
  sunrise: number,
  sunset: number,
  latitudeDeg: number,
  date: Date,
): LunarBody {
  const { phase, illumination } = lunarPhaseAt(date)
  const dayOfYear = dayOfYearOf(date)
  const solarNoon = (sunrise + sunset) / 2
  // Moon transits ~phase * 24h after solar noon
  const transitHour = (solarNoon + phase * 24) % 24
  // Signed hour angle from lunar transit (-12 .. +12)
  let dt = ((hour - transitHour + 36) % 24) - 12
  // Lunar declination roughly opposes solar declination near full moon and tracks it near new moon
  const sunDecl = solarDeclinationDeg(dayOfYear)
  const moonDecl = sunDecl * Math.cos(phase * 2 * Math.PI)
  const phi = latitudeDeg * DEG
  const delta = moonDecl * DEG
  const omega = dt * 15 * DEG
  const sinAlt = Math.sin(phi) * Math.sin(delta) + Math.cos(phi) * Math.cos(delta) * Math.cos(omega)
  const altDeg = Math.asin(clamp(sinAlt, -1, 1)) * RAD

  // East (left) to West (right) across the ~12h window the moon spends above the horizon
  const progress = clamp((dt + 6) / 12, -0.2, 1.2)
  const x = lerp(14, 88, progress)
  const norm = altDeg >= 0 ? Math.pow(altDeg / 90, 0.82) : altDeg / 90
  const y = 64 - 46 * norm

  return {
    x,
    y,
    up: altDeg > -4 && illumination > 0.03,
    altitudeDeg: altDeg,
    phase,
    illumination,
  }
}

/**
 * Returns whether a normalized point `(nx, ny)` inside the unit moon disc (`nx^2 + ny^2 <= 1`)
 * is on the sunlit side for a given synodic phase. Automatically flips left/right orientation
 * for Southern Hemisphere cities (`latitudeDeg < 0`).
 */
export function isMoonPointLit(
  nx: number,
  ny: number,
  phase: number,
  latitudeDeg = 22.5,
): boolean {
  const r2 = nx * nx + ny * ny
  if (r2 > 1) return false
  const x = latitudeDeg < 0 ? -nx : nx
  const edge = Math.sqrt(Math.max(0, 1 - ny * ny))
  const terminator = Math.cos(phase * 2 * Math.PI) * edge
  if (phase < 0.5) {
    return x >= terminator
  }
  return x <= -terminator
}

export function lunarPhaseName(phase: number, locale: "zh" | "en" = "zh"): string {
  const names: Array<[number, string, string]> = [
    [0.03, "新月", "New Moon"],
    [0.22, "蛾眉月", "Waxing Crescent"],
    [0.28, "上弦月", "First Quarter"],
    [0.47, "盈凸月", "Waxing Gibbous"],
    [0.53, "满月", "Full Moon"],
    [0.72, "亏凸月", "Waning Gibbous"],
    [0.78, "下弦月", "Last Quarter"],
    [0.97, "残月", "Waning Crescent"],
    [1.01, "新月", "New Moon"],
  ]
  for (const [lim, zh, en] of names) {
    if (phase < lim) return locale === "zh" ? zh : en
  }
  return locale === "zh" ? "满月" : "Full Moon"
}
