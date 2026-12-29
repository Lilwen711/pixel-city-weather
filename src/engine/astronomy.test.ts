import { describe, expect, it } from "vitest"
import {
  dayOfYearOf,
  isMoonPointLit,
  lunarPhaseAt,
  lunarPhaseName,
  maxSolarAltitudeDeg,
  solarDeclinationDeg,
  sunPositionAt,
} from "./astronomy"

describe("astronomy engine", () => {
  it("computes accurate day of year across leap and non-leap years", () => {
    expect(dayOfYearOf(new Date(Date.UTC(2026, 0, 1)))).toBe(1)
    expect(dayOfYearOf(new Date(Date.UTC(2026, 11, 31)))).toBe(365)
    expect(dayOfYearOf(new Date(Date.UTC(2024, 11, 31)))).toBe(366)
  })

  it("models seasonal solar declination near equinoxes and solstices", () => {
    expect(Math.abs(solarDeclinationDeg(81))).toBeLessThan(0.5)
    expect(solarDeclinationDeg(172)).toBeGreaterThan(22.5)
    expect(solarDeclinationDeg(355)).toBeLessThan(-22.5)
  })

  it("yields higher noon solar altitude in summer than winter for northern cities", () => {
    const beijingLat = 39.93
    const summerAlt = maxSolarAltitudeDeg(beijingLat, 172)
    const winterAlt = maxSolarAltitudeDeg(beijingLat, 355)
    expect(summerAlt).toBeGreaterThan(70)
    expect(winterAlt).toBeLessThan(30)
    expect(summerAlt).toBeGreaterThan(winterAlt)
  })

  it("places sun above horizon at solar noon and below horizon at midnight", () => {
    const noon = sunPositionAt(12, 6, 18, 39.93, 172)
    const midnight = sunPositionAt(0, 6, 18, 39.93, 172)
    expect(noon.up).toBe(true)
    expect(noon.altitudeDeg).toBeGreaterThan(60)
    expect(midnight.up).toBe(false)
    expect(midnight.altitudeDeg).toBeLessThan(-10)
  })

  it("computes lunar phase cycle and southern hemisphere orientation flip", () => {
    const newMoon = lunarPhaseAt(new Date(Date.UTC(2000, 0, 6, 18, 14, 0)))
    expect(newMoon.phase).toBeCloseTo(0, 3)
    expect(newMoon.illumination).toBeCloseTo(0, 3)
    expect(lunarPhaseName(newMoon.phase, "zh")).toBe("新月")

    const fullMoon = lunarPhaseAt(new Date(Date.UTC(2000, 0, 21, 12, 36, 0)))
    expect(fullMoon.phase).toBeGreaterThan(0.47)
    expect(fullMoon.phase).toBeLessThan(0.53)
    expect(fullMoon.illumination).toBeGreaterThan(0.98)
    expect(lunarPhaseName(fullMoon.phase, "en")).toBe("Full Moon")

    // First quarter (phase = 0.25): right half lit in Northern Hemisphere, left half lit in Southern Hemisphere
    expect(isMoonPointLit(0.5, 0, 0.25, 39.9)).toBe(true)
    expect(isMoonPointLit(-0.5, 0, 0.25, 39.9)).toBe(false)
    expect(isMoonPointLit(0.5, 0, 0.25, -33.8)).toBe(false)
    expect(isMoonPointLit(-0.5, 0, 0.25, -33.8)).toBe(true)
  })
})
