import { describe, expect, it } from "vitest"
import {
  DEFAULT_CITIES,
  findNearestChinaCity,
  findNearestCity,
  guessSceneForCoord,
  INTL_CITIES,
  WEATHER_DEMOS,
  WEB_DEFAULT_CITIES,
} from "./cities"

describe("cities catalog & geo matching", () => {
  it("contains 20 Chinese cities and 7 international cities with unique IDs", () => {
    expect(DEFAULT_CITIES).toHaveLength(20)
    expect(INTL_CITIES).toHaveLength(7)
    expect(WEB_DEFAULT_CITIES).toHaveLength(27)
    const ids = new Set(WEB_DEFAULT_CITIES.map((c) => c.id))
    expect(ids.size).toBe(27)
  })

  it("matches coordinates to nearest Chinese and global cities accurately", () => {
    const nearBeijing = findNearestChinaCity(39.91, 116.4)
    expect(nearBeijing.city.id).toBe("beijing")
    expect(nearBeijing.distanceKm).toBeLessThan(5)

    const nearTokyo = findNearestCity(35.68, 139.76, WEB_DEFAULT_CITIES)
    expect(nearTokyo.city.id).toBe("tokyo")
    expect(nearTokyo.distanceKm).toBeLessThan(15)
  })

  it("selects appropriate scene presets based on China-only vs global mode", () => {
    expect(guessSceneForCoord(48.85, 2.35, true)).toBe("paris")
    expect(guessSceneForCoord(31.23, 121.47, false)).toBe("shanghai")
  })

  it("provides valid 25-hour demo datasets for all offline demo presets", () => {
    const offlineDemos = WEATHER_DEMOS.filter((d) => d.id !== "live")
    expect(offlineDemos.length).toBeGreaterThanOrEqual(5)
    for (const demo of offlineDemos) {
      expect(demo.hourly).toHaveLength(25)
      for (const slot of demo.hourly) {
        expect(Number.isFinite(slot.temp)).toBe(true)
      }
    }
  })
})
