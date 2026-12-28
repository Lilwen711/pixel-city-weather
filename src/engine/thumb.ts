/*
 * 10 distinct weather & day/night slider thumb icons defined as continuous Signed Distance Fields
 * (SDFs), enabling liquid pixel morphing + 8x8 Bayer ordered dithering transitions between any
 * two weather states with zero external assets.
 */

import { clamp, K, lerp, nightAt, type PixelWeatherDay, screen, smooth } from "./core"

export type ThumbKind =
  | "sun"
  | "moon"
  | "partly-cloudy-day"
  | "partly-cloudy-night"
  | "cloudy"
  | "rain"
  | "storm"
  | "snow"
  | "fog"
  | "wind"

/** Determines the exact weather icon for the current hour & day state. */
export function resolveThumbKind(day: PixelWeatherDay, h: number): ThumbKind {
  const lv = day.levels(h)
  const night = nightAt(day.solar(h)) > 0.5
  if (lv.bolt > 0.45) return "storm"
  if (lv.snow > 0.18) return "snow"
  if (lv.rain > 0.14) return "rain"
  if (lv.fog > 0.32) return "fog"
  if (lv.wind > 0.32) return "wind"
  if (lv.storm > 0.5) return "cloudy"
  if (lv.storm > 0.08) return night ? "partly-cloudy-night" : "partly-cloudy-day"
  return night ? "moon" : "sun"
}

/* -------------------------------------------------------------------------------------------------
 * 2D SDF primitives (all evaluated in normalized icon space where radius R = 1)
 * -----------------------------------------------------------------------------------------------*/

const sdCircle = (u: number, v: number, cx: number, cy: number, r: number) =>
  Math.hypot(u - cx, v - cy) - r

function sdSegment(
  u: number,
  v: number,
  ax: number,
  ay: number,
  bx: number,
  by: number,
  r: number,
) {
  const pax = u - ax
  const pay = v - ay
  const bax = bx - ax
  const bay = by - ay
  const denom = bax * bax + bay * bay
  const t = denom > 1e-6 ? clamp((pax * bax + pay * bay) / denom, 0, 1) : 0
  return Math.hypot(pax - bax * t, pay - bay * t) - r
}

function sdRingArc(
  u: number,
  v: number,
  cx: number,
  cy: number,
  radius: number,
  thick: number,
  startRad: number,
  endRad: number,
) {
  const dx = u - cx
  const dy = v - cy
  let ang = Math.atan2(dy, dx)
  // Normalize angle into [startRad - PI, startRad + PI] around arc center
  const mid = (startRad + endRad) * 0.5
  while (ang - mid > Math.PI) ang -= Math.PI * 2
  while (ang - mid < -Math.PI) ang += Math.PI * 2
  if (ang >= startRad && ang <= endRad) {
    return Math.abs(Math.hypot(dx, dy) - radius) - thick
  }
  const ex0 = cx + Math.cos(startRad) * radius
  const ey0 = cy + Math.sin(startRad) * radius
  const ex1 = cx + Math.cos(endRad) * radius
  const ey1 = cy + Math.sin(endRad) * radius
  return Math.min(Math.hypot(u - ex0, v - ey0), Math.hypot(u - ex1, v - ey1)) - thick
}

/** Distance to a solid triangle (negative inside, positive outside). */
function sdTriangle(
  px: number,
  py: number,
  ax: number,
  ay: number,
  bx: number,
  by: number,
  cx: number,
  cy: number,
) {
  const e0x = bx - ax
  const e0y = by - ay
  const e1x = cx - bx
  const e1y = cy - by
  const e2x = ax - cx
  const e2y = ay - cy

  const v0x = px - ax
  const v0y = py - ay
  const v1x = px - bx
  const v1y = py - by
  const v2x = px - cx
  const v2y = py - cy

  const t0 = clamp((v0x * e0x + v0y * e0y) / (e0x * e0x + e0y * e0y), 0, 1)
  const t1 = clamp((v1x * e1x + v1y * e1y) / (e1x * e1x + e1y * e1y), 0, 1)
  const t2 = clamp((v2x * e2x + v2y * e2y) / (e2x * e2x + e2y * e2y), 0, 1)

  const pq0x = v0x - e0x * t0
  const pq0y = v0y - e0y * t0
  const pq1x = v1x - e1x * t1
  const pq1y = v1y - e1y * t1
  const pq2x = v2x - e2x * t2
  const pq2y = v2y - e2y * t2

  const s = Math.sign(e0x * e2y - e0y * e2x) || 1
  const d0 = pq0x * pq0x + pq0y * pq0y
  const d1 = pq1x * pq1x + pq1y * pq1y
  const d2 = pq2x * pq2x + pq2y * pq2y

  const s0 = s * (v0x * e0y - v0y * e0x)
  const s1 = s * (v1x * e1y - v1y * e1x)
  const s2 = s * (v2x * e2y - v2y * e2x)

  const dist = Math.sqrt(Math.min(d0, d1, d2))
  return s0 > 0 && s1 > 0 && s2 > 0 ? -dist : dist
}

/* -------------------------------------------------------------------------------------------------
 * 10 bespoke weather thumb SDFs
 * -----------------------------------------------------------------------------------------------*/

/** Clear sun: solid core disc + 8 crisp radial rays. */
function sdfSun(u: number, v: number): number {
  let d = sdCircle(u, v, 0, 0, 0.56)
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4
    const ca = Math.cos(a)
    const sa = Math.sin(a)
    d = Math.min(d, sdSegment(u, v, ca * 0.84, sa * 0.84, ca * 1.08, sa * 1.08, 0.1))
  }
  return d
}

/** Clear night crescent moon. */
function sdfMoon(u: number, v: number): number {
  const outer = sdCircle(u, v, -0.04, 0.04, 0.94)
  const cutout = sdCircle(u, v, 0.42, -0.28, 0.78)
  return Math.max(outer, -cutout)
}

/** Reusable fluffy cloud centered around (ox, oy) with scale s. */
function sdfCloudShape(u: number, v: number, ox: number, oy: number, s: number): number {
  const x = (u - ox) / s
  const y = (v - oy) / s
  const base = sdSegment(x, y, -0.62, 0.3, 0.62, 0.3, 0.34)
  const mid = sdCircle(x, y, -0.04, -0.1, 0.48)
  const left = sdCircle(x, y, -0.5, 0.14, 0.35)
  const right = sdCircle(x, y, 0.48, 0.14, 0.34)
  return Math.min(base, mid, left, right) * s
}

/** Overcast / cloudy: full plush double-puff cloud. */
function sdfCloudy(u: number, v: number): number {
  return sdfCloudShape(u, v, 0, 0.06, 1.08)
}

/** Partly cloudy (day): sun peeking behind a soft cloud with a crisp separation gap. */
function sdfPartlyCloudyDay(u: number, v: number): number {
  const cloud = sdfCloudShape(u, v, -0.14, 0.28, 0.86)
  const sunDisc = sdCircle(u, v, 0.48, -0.36, 0.46)
  // Carve a crisp dark outline around the cloud so the peeking sun reads cleanly
  const sunBehind = Math.max(sunDisc, -(cloud - 0.18))
  return Math.min(cloud, sunBehind)
}

/** Partly cloudy (night): crescent moon peeking behind a soft cloud. */
function sdfPartlyCloudyNight(u: number, v: number): number {
  const cloud = sdfCloudShape(u, v, -0.14, 0.28, 0.86)
  const moonOuter = sdCircle(u, v, 0.44, -0.38, 0.5)
  const moonCut = sdCircle(u, v, 0.68, -0.56, 0.41)
  const moonBehind = Math.max(Math.max(moonOuter, -moonCut), -(cloud - 0.18))
  return Math.min(cloud, moonBehind)
}

/** Raindrop: smooth plump teardrop pointing upward. */
function sdfRain(u: number, v: number): number {
  const cy = 0.22
  const r = 0.78
  if (v >= cy) {
    return Math.hypot(u, v - cy) - r
  }
  const tipY = -1.16
  // Approximate smooth signed distance to upper teardrop cone blended seamlessly into bottom circle
  const tri = sdTriangle(u, v, 0, tipY, -r * 0.92, cy, r * 0.92, cy)
  const circle = Math.hypot(u, v - cy) - r
  return Math.min(circle, tri)
}

/** Thunderstorm: bold classic jagged lightning bolt. */
function sdfStorm(u: number, v: number): number {
  // Upper sharp wedge + lower sharp wedge joined cleanly at center
  const topTri = sdTriangle(u, v, 0.26, -1.16, -0.54, 0.12, 0.08, 0.12)
  const botTri = sdTriangle(u, v, -0.26, 1.16, 0.54, -0.12, -0.08, -0.12)
  // Slight rounding at vertices keeps pixel rasterization crisp
  return Math.min(topTri, botTri) - 0.04
}

/** Snow: 6-armed snowflake crystal with symmetric twigs. */
function sdfSnow(u: number, v: number): number {
  let d = 99
  for (let a = 0; a < 3; a++) {
    const an = (a * Math.PI) / 3 + Math.PI / 2
    const ca = Math.cos(an)
    const sa = Math.sin(an)
    // Fold into axis-aligned positive quadrant for this arm pair
    const along = Math.abs(u * ca + v * sa)
    const side = Math.abs(v * ca - u * sa)
    // Main arm
    const mainArm = sdSegment(along, side, 0, 0, 1.04, 0, 0.11)
    // Symmetric chevron branch shooting outward from 0.52
    const twig = sdSegment(along, side, 0.52, 0, 0.84, 0.32, 0.1)
    d = Math.min(d, mainArm, twig)
  }
  return d
}

/** Fog / Mist: three staggered horizontal floating mist bars. */
function sdfFog(u: number, v: number): number {
  const top = sdSegment(u, v, -0.82, -0.52, 0.52, -0.52, 0.14)
  const mid = sdSegment(u, v, -0.52, 0.0, 0.86, 0.0, 0.14)
  const bot = sdSegment(u, v, -0.86, 0.52, 0.44, 0.52, 0.14)
  return Math.min(top, mid, bot)
}

/** Wind: two sleek streamlines curling into opposing swirls. */
function sdfWind(u: number, v: number): number {
  const thick = 0.13
  // Upper gust line + upward curl
  const topLine = sdSegment(u, v, -0.94, -0.18, 0.48, -0.18, thick)
  const topCurl = sdRingArc(u, v, 0.48, -0.52, 0.34, thick, -Math.PI * 0.85, Math.PI * 0.5)
  // Lower gust line + downward curl
  const botLine = sdSegment(u, v, -0.68, 0.3, 0.34, 0.3, thick)
  const botCurl = sdRingArc(u, v, 0.34, 0.58, 0.28, thick, -Math.PI * 0.5, Math.PI * 0.85)
  return Math.min(topLine, topCurl, botLine, botCurl)
}

const SDF_MAP: Record<ThumbKind, (u: number, v: number) => number> = {
  sun: sdfSun,
  moon: sdfMoon,
  "partly-cloudy-day": sdfPartlyCloudyDay,
  "partly-cloudy-night": sdfPartlyCloudyNight,
  cloudy: sdfCloudy,
  rain: sdfRain,
  storm: sdfStorm,
  snow: sdfSnow,
  fog: sdfFog,
  wind: sdfWind,
}

export interface ThumbRenderOptions {
  cx: number
  cy: number
  press: number
  from: ThumbKind
  to: ThumbKind
  /** 0..1 transition progress between `from` and `to`. */
  morphT: number
  put: (x: number, y: number, ink: number) => void
}

/**
 * Renders the weather thumb onto the strip canvas with smooth SDF morphing, subtle Bayer pixel
 * grain along transitioning edges, elastic scale breathing, and automatic dark knockout halo.
 */
export function drawMorphingThumb({
  cx,
  cy,
  press,
  from,
  to,
  morphT,
  put,
}: ThumbRenderOptions) {
  const t = clamp(morphT, 0, 1)
  const e = smooth(0, 1, t)
  const morphing = from !== to && e > 0.001 && e < 0.999
  const midPulse = morphing ? Math.sin(e * Math.PI) : 0

  // Subtle elastic breathing pulse during transitions and press expansion
  const R = (4.65 + press * 0.85 + midPulse * 0.28) * K
  const haloNorm = (1.45 * K) / R
  const fnA = SDF_MAP[from]
  const fnB = SDF_MAP[to]

  const halfX = 12 * K
  const topY = -12 * K
  const botY = 10 * K

  for (let y = topY; y <= botY; y++) {
    const v = y / R
    for (let x = -halfX; x <= halfX; x++) {
      const u = x / R
      let d: number
      if (!morphing) {
        d = (e >= 0.5 ? fnB : fnA)(u, v)
      } else {
        const dA = fnA(u, v)
        const dB = fnB(u, v)
        // Continuous SDF interpolation + gentle ordered Bayer dither along the morphing front
        const dither = (screen(cx + x, cy + y) - 0.5) * 0.22 * midPulse
        d = lerp(dA, dB, e) + dither
      }

      if (d > haloNorm) continue
      put(cx + x, cy + y, d <= 0 ? 3 : 0)
    }
  }
}
