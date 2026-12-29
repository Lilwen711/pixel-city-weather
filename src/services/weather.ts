import {
  fromWeatherCode,
  type Locale,
  type PixelWeatherCondition,
  type PixelWeatherHour,
} from "../engine/core"

export type WeatherProviderId = "open-meteo" | "qweather"

export interface TomorrowSummary {
  tempMin: number
  tempMax: number
  condition: PixelWeatherCondition
}

export interface WeatherForecast {
  hourly: PixelWeatherHour[]
  sunrise: string
  sunset: string
  timezone: string
  utcOffsetSeconds: number
  fetchedAt: number
  source?: WeatherProviderId
  tempMin?: number
  tempMax?: number
  feelsLike?: number
  humidity?: number
  windSpeedKmh?: number
  tomorrow?: TomorrowSummary
}

export interface GeocodingResult {
  id: number
  name: string
  admin1?: string
  country?: string
  countryCode?: string
  latitude: number
  longitude: number
  timezone: string
}

export const WEATHER_CACHE_TTL_MS = 10 * 60 * 1000
const PERSIST_CACHE_KEY = "pixel-weather:forecast-cache:v1"
const PERSIST_MAX_ENTRIES = 12
const PERSIST_MAX_AGE_MS = 48 * 60 * 60 * 1000
const OPEN_METEO_TIMEOUT_MS = 8000
const forecastCache = new Map<string, WeatherForecast>()
const inflight = new Map<string, Promise<WeatherForecast>>()
const latestKeySeq = new Map<string, number>()
let nextWeatherReqSeq = 0

function makeCacheKey(lat: number, lon: number): string {
  return `${lat.toFixed(3)},${lon.toFixed(3)}`
}

function hydrateForecastCache(): void {
  if (typeof localStorage === "undefined") return
  try {
    const raw = localStorage.getItem(PERSIST_CACHE_KEY)
    if (!raw) return
    const parsed = JSON.parse(raw) as Record<string, WeatherForecast>
    const now = Date.now()
    for (const [key, fc] of Object.entries(parsed)) {
      if (
        fc &&
        Array.isArray(fc.hourly) &&
        fc.hourly.length >= 24 &&
        typeof fc.fetchedAt === "number" &&
        now - fc.fetchedAt <= PERSIST_MAX_AGE_MS
      ) {
        forecastCache.set(key, fc)
      }
    }
  } catch {
    // Ignore corrupted storage
  }
}

function persistForecastCache(): void {
  if (typeof localStorage === "undefined") return
  try {
    const entries = [...forecastCache.entries()]
      .sort((a, b) => b[1].fetchedAt - a[1].fetchedAt)
      .slice(0, PERSIST_MAX_ENTRIES)
    const obj: Record<string, WeatherForecast> = {}
    for (const [k, v] of entries) obj[k] = v
    localStorage.setItem(PERSIST_CACHE_KEY, JSON.stringify(obj))
  } catch {
    // Ignore quota/privacy-mode errors
  }
}

hydrateForecastCache()

/** Synchronously returns persisted or in-memory cached forecast (even if stale) for instant offline startup. */
export function getCachedCityWeather(lat: number, lon: number): WeatherForecast | undefined {
  return forecastCache.get(makeCacheKey(lat, lon))
}

async function parseJsonSafe<T>(res: Response, label: string): Promise<T> {
  const ct = (res.headers.get("content-type") ?? "").toLowerCase()
  if (ct.includes("text/html")) {
    throw new Error(`${label}: 检测到网络被校园网认证页或代理拦截`)
  }
  try {
    return (await res.json()) as T
  } catch {
    throw new Error(`${label}: 返回数据异常，可能受校园网或代理干扰`)
  }
}

function computeTempRange(hourly: PixelWeatherHour[]): { tempMin: number; tempMax: number } {
  const slice = hourly.slice(0, 24)
  let min = Infinity
  let max = -Infinity
  for (const h of slice) {
    if (Number.isFinite(h.temp)) {
      if (h.temp < min) min = h.temp
      if (h.temp > max) max = h.temp
    }
  }
  return {
    tempMin: Number.isFinite(min) ? Math.round(min) : 0,
    tempMax: Number.isFinite(max) ? Math.round(max) : 0,
  }
}

export function getCityLocalHour(utcOffsetSeconds: number, now = new Date()): number {
  const utcMs = now.getTime() + now.getTimezoneOffset() * 60_000
  const cityDate = new Date(utcMs + utcOffsetSeconds * 1000)
  return cityDate.getHours()
}

export function formatCityLocalTime(utcOffsetSeconds: number, now = new Date()): string {
  const utcMs = now.getTime() + now.getTimezoneOffset() * 60_000
  const cityDate = new Date(utcMs + utcOffsetSeconds * 1000)
  const hh = String(cityDate.getHours()).padStart(2, "0")
  const mm = String(cityDate.getMinutes()).padStart(2, "0")
  return `${hh}:${mm}`
}

export function isDemoProviderMode(): boolean {
  return (import.meta.env.VITE_WEATHER_PROVIDER ?? "").trim().toLowerCase() === "demo"
}

export function getActiveWeatherProvider(): WeatherProviderId {
  const provider = (import.meta.env.VITE_WEATHER_PROVIDER ?? "").trim().toLowerCase()
  const host = (import.meta.env.VITE_QWEATHER_HOST ?? "").trim()
  if (provider === "qweather" && host) return "qweather"
  return "open-meteo"
}

function mapQWeatherIcon(
  iconCode: number,
  windSpeedKmh = 0,
): { condition: PixelWeatherCondition; intensity?: number } {
  if (iconCode === 100 || iconCode === 150) {
    return windSpeedKmh >= 28 ? { condition: "wind", intensity: 0.7 } : { condition: "clear" }
  }
  if ([101, 102, 103, 151, 152, 153].includes(iconCode)) {
    return windSpeedKmh >= 30
      ? { condition: "wind", intensity: 0.75 }
      : { condition: "partly-cloudy", intensity: 0.55 }
  }
  if (iconCode === 104) return { condition: "cloudy", intensity: 0.85 }
  if (iconCode === 302 || iconCode === 303 || iconCode === 304) {
    return { condition: "storm", intensity: 0.95 }
  }
  if ((iconCode >= 300 && iconCode <= 318) || iconCode === 350 || iconCode === 351 || iconCode === 399) {
    if (iconCode === 305 || iconCode === 309) return { condition: "rain", intensity: 0.38 }
    if (iconCode === 306 || iconCode === 300 || iconCode === 350)
      return { condition: "rain", intensity: 0.65 }
    return { condition: "rain", intensity: 0.92 }
  }
  if ((iconCode >= 400 && iconCode <= 410) || iconCode === 456 || iconCode === 457 || iconCode === 499) {
    if (iconCode === 400) return { condition: "snow", intensity: 0.45 }
    if (iconCode === 401 || iconCode === 404 || iconCode === 405 || iconCode === 406)
      return { condition: "snow", intensity: 0.7 }
    return { condition: "snow", intensity: 0.95 }
  }
  if (iconCode >= 500 && iconCode <= 515) {
    const heavy = iconCode === 501 || iconCode === 509 || iconCode === 510 || iconCode === 514 || iconCode === 515
    return { condition: "fog", intensity: heavy ? 0.95 : 0.65 }
  }
  return windSpeedKmh >= 28 ? { condition: "wind", intensity: 0.7 } : { condition: "partly-cloudy", intensity: 0.5 }
}

function parseIsoOffsetSeconds(iso?: string): number {
  if (!iso) return 28800
  const m = /([+-])(\d{2}):(\d{2})$/.exec(iso)
  if (!m) return 28800
  const sign = m[1] === "-" ? -1 : 1
  return sign * (Number(m[2]) * 3600 + Number(m[3]) * 60)
}

function parseIsoHour(iso?: string): number | null {
  if (!iso) return null
  const m = /T(\d{2}):/.exec(iso)
  if (!m) return null
  const h = Number(m[1])
  return Number.isFinite(h) && h >= 0 && h <= 23 ? h : null
}

function formatDateYYYYMMDD(utcOffsetSeconds: number, now = new Date()): string {
  const utcMs = now.getTime() + now.getTimezoneOffset() * 60_000
  const d = new Date(utcMs + utcOffsetSeconds * 1000)
  const yyyy = d.getFullYear()
  const mm = String(d.getMonth() + 1).padStart(2, "0")
  const dd = String(d.getDate()).padStart(2, "0")
  return `${yyyy}${mm}${dd}`
}

async function fetchFromQWeather(lat: number, lon: number): Promise<WeatherForecast> {
  const rawHost = (import.meta.env.VITE_QWEATHER_HOST ?? "").trim().replace(/\/+$/, "")
  const apiKey = (import.meta.env.VITE_QWEATHER_KEY ?? "").trim()
  if (!rawHost) throw new Error("QWeather host missing")

  const latStr = lat.toFixed(2)
  const lonStr = lon.toFixed(2)
  const headers: Record<string, string> = {}
  if (apiKey) headers["X-QW-Api-Key"] = apiKey

  const dateStr = formatDateYYYYMMDD(28800)
  const ctrl = new AbortController()
  const timer = window.setTimeout(() => ctrl.abort(), 6500)
  try {
    const [nowRes, h24Res, sunRes] = await Promise.all([
      fetch(`${rawHost}/weather/v1/current/${latStr}/${lonStr}?localTime=true`, {
        headers,
        signal: ctrl.signal,
      }),
      fetch(`${rawHost}/weather/v1/hourly/${latStr}/${lonStr}?hours=24&localTime=true`, {
        headers,
        signal: ctrl.signal,
      }),
      fetch(`${rawHost}/v7/astronomy/sun?location=${lonStr},${latStr}&date=${dateStr}`, {
        headers,
        signal: ctrl.signal,
      }).catch(() => null),
    ])

    if (!nowRes.ok || !h24Res.ok) throw new Error(`QWeather HTTP ${nowRes.status}/${h24Res.status}`)
    const [nowData, h24Data, sunData] = await Promise.all([
      parseJsonSafe<Record<string, unknown>>(nowRes, "和风实况"),
      parseJsonSafe<Record<string, unknown>>(h24Res, "和风逐时"),
      sunRes && sunRes.ok
        ? parseJsonSafe<Record<string, unknown>>(sunRes, "和风日出日落").catch(() => null)
        : Promise.resolve(null),
    ])

    const list = (Array.isArray(h24Data.hours) ? h24Data.hours : []) as Array<Record<string, unknown>>
    if (!list.length) throw new Error("QWeather v1 empty hours")

    const sampleTime = String(nowData.validTime ?? list[0]?.forecastTime ?? "")
    const utcOffsetSeconds = parseIsoOffsetSeconds(sampleTime)
    const slots: Array<PixelWeatherHour | undefined> = Array.from({ length: 24 }, () => undefined)

    const extractWindKmh = (obj: Record<string, unknown>): number => {
      const wind = obj.wind as { speed?: { value?: number; unit?: string } } | undefined
      const val = Number(wind?.speed?.value ?? 0)
      if (!Number.isFinite(val)) return 0
      return wind?.speed?.unit === "m/s" ? val * 3.6 : val
    }

    for (const item of list) {
      const hh = parseIsoHour(String(item.forecastTime ?? ""))
      if (hh === null || slots[hh]) continue
      const tempObj = item.temperature as { value?: number } | undefined
      const condObj = item.condition as { code?: string | number } | undefined
      const temp = Number(tempObj?.value)
      const icon = Number(condObj?.code ?? 100)
      if (!Number.isFinite(temp)) continue
      slots[hh] = { temp, ...mapQWeatherIcon(icon, extractWindKmh(item)) }
    }

    // Calibrate current local hour slot with live 1km observation from /weather/v1/current
    const curHour = parseIsoHour(String(nowData.validTime ?? "")) ?? getCityLocalHour(utcOffsetSeconds)
    const liveTempObj = nowData.temperature as { value?: number } | undefined
    const liveCondObj = nowData.condition as { code?: string | number } | undefined
    const liveTemp = Number(liveTempObj?.value)
    const liveIcon = Number(liveCondObj?.code ?? 100)
    const liveWindKmh = extractWindKmh(nowData)
    if (Number.isFinite(liveTemp)) {
      slots[curHour] = { temp: liveTemp, ...mapQWeatherIcon(liveIcon, liveWindKmh) }
    }

    const parseOptionalNum = (raw: unknown): number | undefined => {
      const inner =
        typeof raw === "object" && raw !== null ? (raw as { value?: unknown }).value : raw
      if (inner === null || inner === undefined || inner === "") return undefined
      const v = Number(inner)
      return Number.isFinite(v) ? v : undefined
    }

    const feelsRaw = parseOptionalNum(nowData.feelsLike ?? nowData.apparentTemperature)
    const feelsLike = feelsRaw !== undefined ? Math.round(feelsRaw) : undefined

    const humRaw = parseOptionalNum(nowData.humidity)
    const humidity =
      humRaw !== undefined
        ? Math.round(humRaw > 0 && humRaw <= 1 ? humRaw * 100 : humRaw)
        : undefined

    // Derive approximate next-day summary from remaining next-day slots in the 24h forecast (zero extra API call)
    const curDatePrefix = sampleTime.slice(0, 10)
    const nextDayTemps: number[] = []
    let nextDayCond: PixelWeatherCondition | undefined
    if (curDatePrefix.length === 10) {
      for (const item of list) {
        const ft = String(item.forecastTime ?? "")
        if (ft.length >= 10 && ft.slice(0, 10) > curDatePrefix) {
          const tv = parseOptionalNum(item.temperature)
          if (tv !== undefined) nextDayTemps.push(tv)
          if (!nextDayCond) {
            const ic = Number((item.condition as { code?: string | number } | undefined)?.code ?? 100)
            nextDayCond = mapQWeatherIcon(ic, extractWindKmh(item)).condition
          }
        }
      }
    }
    const tomorrow: TomorrowSummary | undefined =
      nextDayTemps.length >= 2 && nextDayCond
        ? {
            tempMin: Math.round(Math.min(...nextDayTemps)),
            tempMax: Math.round(Math.max(...nextDayTemps)),
            condition: nextDayCond,
          }
        : undefined

    const fallback = slots.find(Boolean) ?? { temp: 15, condition: "clear" as const }
    let lastValid = fallback
    for (let i = 0; i < 24; i++) {
      if (slots[i]) lastValid = slots[i]!
      else slots[i] = { ...lastValid }
    }
    const hourly: PixelWeatherHour[] = [...(slots as PixelWeatherHour[]), { ...(slots[0] as PixelWeatherHour) }]
    const { tempMin, tempMax } = computeTempRange(hourly)

    const sunriseRaw = sunData && String(sunData.code) === "200" ? String(sunData.sunrise ?? "") : ""
    const sunsetRaw = sunData && String(sunData.code) === "200" ? String(sunData.sunset ?? "") : ""

    return {
      hourly,
      sunrise: sunriseRaw || "06:30",
      sunset: sunsetRaw || "18:00",
      timezone: "Asia/Shanghai",
      utcOffsetSeconds,
      fetchedAt: Date.now(),
      source: "qweather",
      tempMin,
      tempMax,
      feelsLike,
      humidity,
      windSpeedKmh: Math.round(liveWindKmh),
      tomorrow,
    }
  } finally {
    window.clearTimeout(timer)
  }
}

async function fetchFromOpenMeteo(lat: number, lon: number): Promise<WeatherForecast> {
  const url =
    `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}` +
    `&current=temperature_2m,apparent_temperature,relative_humidity_2m,weather_code,wind_speed_10m` +
    `&hourly=temperature_2m,weather_code,wind_speed_10m` +
    `&daily=sunrise,sunset,temperature_2m_max,temperature_2m_min,weather_code&timezone=auto&forecast_days=2`

  const ctrl = new AbortController()
  const timer = window.setTimeout(() => ctrl.abort(), OPEN_METEO_TIMEOUT_MS)
  try {
    const res = await fetch(url, { signal: ctrl.signal })
    if (!res.ok) throw new Error(`天气服务响应 HTTP ${res.status}`)
    const data = await parseJsonSafe<{
      hourly?: { temperature_2m?: number[]; weather_code?: number[]; wind_speed_10m?: number[] }
      current?: {
        time?: string
        temperature_2m?: number
        apparent_temperature?: number
        relative_humidity_2m?: number
        weather_code?: number
        wind_speed_10m?: number
      }
      daily?: {
        sunrise?: string[]
        sunset?: string[]
        temperature_2m_max?: number[]
        temperature_2m_min?: number[]
        weather_code?: number[]
      }
      utc_offset_seconds?: number
      timezone?: string
    }>(res, "Open-Meteo")

    const temps: number[] = data.hourly?.temperature_2m ?? []
    const codes: number[] = data.hourly?.weather_code ?? []
    const winds: number[] = data.hourly?.wind_speed_10m ?? []

    if (!temps.length) throw new Error("Empty forecast")

    const count = Math.min(25, temps.length)
    const hourly: PixelWeatherHour[] = Array.from({ length: count }, (_, i) => ({
      temp: temps[i] as number,
      ...fromWeatherCode(codes[i] ?? 0, winds[i] ?? 0),
    }))

    const utcOffsetSeconds: number = data.utc_offset_seconds ?? 0
    // Calibrate current local hour slot with Open-Meteo 15-minute `current` snapshot
    const curTemp = data.current?.temperature_2m
    const curWind = data.current?.wind_speed_10m
    if (typeof curTemp === "number" && Number.isFinite(curTemp)) {
      const curHour = parseIsoHour(data.current?.time) ?? getCityLocalHour(utcOffsetSeconds)
      if (curHour >= 0 && curHour < hourly.length) {
        hourly[curHour] = {
          temp: curTemp,
          ...fromWeatherCode(data.current?.weather_code ?? 0, curWind ?? 0),
        }
      }
    }

    const fallbackRange = computeTempRange(hourly)
    const dailyMin = data.daily?.temperature_2m_min?.[0]
    const dailyMax = data.daily?.temperature_2m_max?.[0]
    const tmrMin = data.daily?.temperature_2m_min?.[1]
    const tmrMax = data.daily?.temperature_2m_max?.[1]
    const tmrCode = data.daily?.weather_code?.[1]
    const tomorrow: TomorrowSummary | undefined =
      typeof tmrMin === "number" &&
      typeof tmrMax === "number" &&
      Number.isFinite(tmrMin) &&
      Number.isFinite(tmrMax)
        ? {
            tempMin: Math.round(tmrMin),
            tempMax: Math.round(tmrMax),
            condition: fromWeatherCode(tmrCode ?? 0, 0).condition,
          }
        : undefined

    const feelsRaw = data.current?.apparent_temperature
    const humRaw = data.current?.relative_humidity_2m

    return {
      hourly,
      sunrise: data.daily?.sunrise?.[0] ?? "06:30",
      sunset: data.daily?.sunset?.[0] ?? "18:00",
      timezone: data.timezone ?? "UTC",
      utcOffsetSeconds,
      fetchedAt: Date.now(),
      source: "open-meteo",
      tempMin: typeof dailyMin === "number" && Number.isFinite(dailyMin) ? Math.round(dailyMin) : fallbackRange.tempMin,
      tempMax: typeof dailyMax === "number" && Number.isFinite(dailyMax) ? Math.round(dailyMax) : fallbackRange.tempMax,
      feelsLike: typeof feelsRaw === "number" && Number.isFinite(feelsRaw) ? Math.round(feelsRaw) : undefined,
      humidity: typeof humRaw === "number" && Number.isFinite(humRaw) ? Math.round(humRaw) : undefined,
      windSpeedKmh: typeof curWind === "number" && Number.isFinite(curWind) ? Math.round(curWind) : undefined,
      tomorrow,
    }
  } catch (err) {
    if (err instanceof DOMException && err.name === "AbortError") {
      throw new Error("请求超时（8s），请检查网络或代理设置")
    }
    throw err
  } finally {
    window.clearTimeout(timer)
  }
}

export async function fetchCityWeather(
  lat: number,
  lon: number,
  force = false,
): Promise<WeatherForecast> {
  const key = makeCacheKey(lat, lon)
  const cached = forecastCache.get(key)
  if (!force && cached && Date.now() - cached.fetchedAt < WEATHER_CACHE_TTL_MS) {
    return cached
  }
  if (!force && inflight.has(key)) {
    return inflight.get(key)!
  }

  const reqSeq = ++nextWeatherReqSeq
  latestKeySeq.set(key, reqSeq)

  const req: Promise<WeatherForecast> = (async () => {
    let forecast: WeatherForecast
    if (getActiveWeatherProvider() === "qweather") {
      try {
        forecast = await fetchFromQWeather(lat, lon)
      } catch (err) {
        console.warn("[PixelWeather] QWeather failed, falling back to Open-Meteo:", err)
        forecast = await fetchFromOpenMeteo(lat, lon)
      }
    } else {
      forecast = await fetchFromOpenMeteo(lat, lon)
    }

    if (latestKeySeq.get(key) === reqSeq) {
      forecastCache.set(key, forecast)
      persistForecastCache()
    }
    return forecast
  })().finally(() => {
    if (latestKeySeq.get(key) === reqSeq) {
      inflight.delete(key)
    }
  })

  inflight.set(key, req)
  return req
}

const CHINA_CODES = new Set(["CN", "HK", "MO", "TW"])

export function isInChinaBounds(lat: number, lon: number): boolean {
  return lat >= 17 && lat <= 55 && lon >= 72 && lon <= 136
}

export interface UserLocationResult {
  latitude: number
  longitude: number
  cityName?: string
  source: "gps" | "ip"
}

export type LocateFailureReason = "overseas_proxy" | "permission_denied" | "insecure_context" | "offline"

export interface LocateAttempt {
  location: UserLocationResult | null
  reason?: LocateFailureReason
}

async function queryIpLocation(
  timeoutMs = 2400,
  onlyChina = true,
): Promise<{
  location: UserLocationResult | null
  overseas: boolean
}> {
  const ctrl = new AbortController()
  const timer = window.setTimeout(() => ctrl.abort(), timeoutMs)
  try {
    const res = await fetch("https://get.geojs.io/v1/ip/geo.json", { signal: ctrl.signal })
    if (!res.ok) return { location: null, overseas: false }
    const data = await parseJsonSafe<Record<string, unknown>>(res, "IP定位")
    const code = String(data.country_code ?? "").toUpperCase()
    const lat = Number(data.latitude)
    const lon = Number(data.longitude)
    const allowed = !onlyChina || CHINA_CODES.has(code)
    if (allowed && Number.isFinite(lat) && Number.isFinite(lon)) {
      return {
        location: {
          latitude: lat,
          longitude: lon,
          cityName: data.city ? String(data.city) : undefined,
          source: "ip",
        },
        overseas: false,
      }
    }
    return { location: null, overseas: onlyChina && Boolean(code) && !CHINA_CODES.has(code) }
  } catch {
    return { location: null, overseas: false }
  } finally {
    window.clearTimeout(timer)
  }
}

/**
 * Concurrently probes system geolocation (2.6s cap) and IP geolocation (2.4s cap)
 * so proxy/permission-denied/insecure-HTTP users fail fast with clear diagnostics.
 */
export async function locateUserWithReason(onlyChina = true): Promise<LocateAttempt> {
  const ipPromise = queryIpLocation(2400, onlyChina)
  const isInsecureContext = typeof window !== "undefined" && !window.isSecureContext

  let gpsDenied = false
  if (!isInsecureContext && typeof navigator !== "undefined" && navigator.geolocation) {
    const gps = await new Promise<UserLocationResult | null>((resolve) => {
      let settled = false
      const finish = (val: UserLocationResult | null) => {
        if (settled) return
        settled = true
        window.clearTimeout(hardTimer)
        resolve(val)
      }
      // Hard JS timeout guard in case WebView2 hangs a geolocation permission prompt
      const hardTimer = window.setTimeout(() => finish(null), 3000)
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          const { latitude, longitude } = pos.coords
          if (!onlyChina || isInChinaBounds(latitude, longitude)) {
            finish({ latitude, longitude, source: "gps" })
          } else {
            finish(null)
          }
        },
        (err) => {
          if (err.code === 1) gpsDenied = true
          finish(null)
        },
        { enableHighAccuracy: false, timeout: 2600, maximumAge: 600_000 },
      )
    })
    if (gps) return { location: gps }
  }

  const ipRes = await ipPromise
  if (ipRes.location) return { location: ipRes.location }
  if (ipRes.overseas) return { location: null, reason: "overseas_proxy" }
  if (isInsecureContext) return { location: null, reason: "insecure_context" }
  if (gpsDenied) return { location: null, reason: "permission_denied" }
  return { location: null, reason: "offline" }
}

/** Locates user via system Geolocation first, falling back to IP lookup. */
export async function locateUserCoordinates(onlyChina = true): Promise<UserLocationResult | null> {
  const res = await locateUserWithReason(onlyChina)
  return res.location
}

export async function searchGlobalCities(
  query: string,
  locale: Locale = "zh",
  signal?: AbortSignal,
  onlyChina = true,
): Promise<GeocodingResult[]> {
  const trimmed = query.trim()
  if (!trimmed) return []
  const lang = locale === "zh" ? "zh" : "en"
  const url =
    `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(trimmed)}` +
    `&count=15&language=${lang}&format=json`

  const res = await fetch(url, { signal })
  if (!res.ok) throw new Error(`HTTP ${res.status}`)
  const data = await parseJsonSafe<{ results?: Array<Record<string, unknown>> }>(res, "城市搜索")
  const results: Array<Record<string, unknown>> = data.results ?? []
  return results
    .map((r) => ({
      id: Number(r.id),
      name: String(r.name ?? ""),
      admin1: r.admin1 ? String(r.admin1) : undefined,
      country: r.country ? String(r.country) : undefined,
      countryCode: r.country_code ? String(r.country_code).toUpperCase() : undefined,
      latitude: Number(r.latitude),
      longitude: Number(r.longitude),
      timezone: String(r.timezone ?? "UTC"),
    }))
    .filter((r) => !onlyChina || (r.countryCode ? CHINA_CODES.has(r.countryCode) : false))
    .slice(0, 8)
}
