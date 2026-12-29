import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import {
  fetchCityWeather,
  formatCityLocalTime,
  getActiveWeatherProvider,
  getCityLocalHour,
  isInChinaBounds,
} from "./weather"

function makeOpenMeteoResponse() {
  return new Response(
    JSON.stringify({
      timezone: "Asia/Shanghai",
      utc_offset_seconds: 28800,
      current: {
        time: "2026-12-29T14:00",
        temperature_2m: 18.4,
        apparent_temperature: 17.1,
        relative_humidity_2m: 45,
        weather_code: 1,
        wind_speed_10m: 12.2,
      },
      hourly: {
        temperature_2m: Array.from({ length: 25 }, (_, i) => 10 + (i % 12)),
        weather_code: Array.from({ length: 25 }, () => 0),
        wind_speed_10m: Array.from({ length: 25 }, () => 10),
      },
      daily: {
        sunrise: ["2026-12-29T07:30"],
        sunset: ["2026-12-29T17:00"],
        temperature_2m_min: [8.2, 6.4],
        temperature_2m_max: [20.7, 19.1],
        weather_code: [1, 3],
      },
    }),
    { status: 200, headers: { "content-type": "application/json" } },
  )
}

describe("weather service", () => {
  beforeEach(() => {
    vi.stubGlobal("window", globalThis)
  })

  afterEach(() => {
    vi.unstubAllEnvs()
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
  })

  it("computes local city clock independent of host timezone", () => {
    const fixedUtc = new Date(Date.UTC(2026, 0, 1, 10, 5, 0))
    expect(getCityLocalHour(28800, fixedUtc)).toBe(18)
    expect(formatCityLocalTime(28800, fixedUtc)).toBe("18:05")
    expect(formatCityLocalTime(-18000, fixedUtc)).toBe("05:05")
  })

  it("distinguishes China coordinates from overseas locations", () => {
    expect(isInChinaBounds(39.92, 116.38)).toBe(true)
    expect(isInChinaBounds(22.29, 114.17)).toBe(true)
    expect(isInChinaBounds(40.71, -74.0)).toBe(false)
    expect(isInChinaBounds(35.67, 139.65)).toBe(false)
  })

  it("falls back silently from QWeather to Open-Meteo when QWeather errors", async () => {
    vi.stubEnv("VITE_WEATHER_PROVIDER", "qweather")
    vi.stubEnv("VITE_QWEATHER_HOST", "https://proxy.example.com/api/qweather")
    vi.stubEnv("VITE_QWEATHER_KEY", "")
    expect(getActiveWeatherProvider()).toBe("qweather")

    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {})
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input)
      if (url.includes("proxy.example.com")) {
        return new Response("Rate limit exceeded", { status: 429 })
      }
      return makeOpenMeteoResponse()
    })
    vi.stubGlobal("fetch", fetchMock)

    const result = await fetchCityWeather(39.929, 116.388, true)
    expect(result.source).toBe("open-meteo")
    expect(result.hourly).toHaveLength(25)
    expect(result.hourly[14]?.temp).toBeCloseTo(18.4, 1)
    expect(result.tempMin).toBe(8)
    expect(result.tempMax).toBe(21)
    expect(result.tomorrow?.tempMin).toBe(6)
    expect(result.tomorrow?.tempMax).toBe(19)
    expect(warnSpy).toHaveBeenCalledTimes(1)
  })
})
