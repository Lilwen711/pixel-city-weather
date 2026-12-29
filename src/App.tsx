import {
  LayoutGrid,
  LocateFixed,
  MapPin,
  Minimize2,
  Moon,
  Pin,
  PinOff,
  Plus,
  RefreshCw,
  Square,
  Sun,
  Sunrise,
  Sunset,
  X,
} from "lucide-react"
import * as React from "react"
import { CityGallery } from "./components/CityGallery"
import { CitySearchModal } from "./components/CitySearchModal"
import { type CompactPresetKey, ContextMenu } from "./components/ContextMenu"
import { startWindowDrag } from "./lib/windowDrag"
import { PixelWeather, type PixelWeatherTheme } from "./components/PixelWeather"
import {
  type CityConfig,
  DEFAULT_CITIES,
  type DemoModeId,
  findNearestChinaCity,
  findNearestCity,
  guessSceneForCoord,
  WEATHER_DEMOS,
  WEB_DEFAULT_CITIES,
} from "./data/cities"
import {
  dayOfYearOf,
  lunarPhaseAt,
  lunarPhaseName,
  maxSolarAltitudeDeg,
} from "./engine/astronomy"
import {
  type Clock,
  cToF,
  type Locale,
  type PixelWeatherCondition,
  type PixelWeatherHour,
} from "./engine/core"
import { getScenePreset } from "./engine/scenes"
import {
  fetchCityWeather,
  formatCityLocalTime,
  getCachedCityWeather,
  getCityLocalHour,
  isDemoProviderMode,
  isInChinaBounds,
  locateUserWithReason,
  WEATHER_CACHE_TTL_MS,
  type WeatherForecast,
} from "./services/weather"

const STORAGE_KEY_CUSTOM = "pixel-weather:custom-cities:v1"
const STORAGE_KEY_ACTIVE = "pixel-weather:active-city:v1"
const STORAGE_KEY_UNIT = "pixel-weather:unit:v1"
const STORAGE_KEY_OPACITY = "pixel-weather:opacity:v1"
const STORAGE_KEY_POWER = "pixel-weather:power-saver:v1"
const STORAGE_KEY_HINT = "pixel-weather:hint-seen:v1"
const LEGACY_KEY_SKINS = "pixel-weather:scene-overrides:v1"

type WindowLayer = "normal" | "top" | "desktop"

const CONDITION_ZH: Record<PixelWeatherCondition, string> = {
  clear: "晴",
  "partly-cloudy": "多云",
  cloudy: "阴",
  fog: "雾",
  rain: "雨",
  snow: "雪",
  storm: "雷暴",
  wind: "大风",
}

const CONDITION_EN: Record<PixelWeatherCondition, string> = {
  clear: "Clear",
  "partly-cloudy": "Partly Cloudy",
  cloudy: "Cloudy",
  fog: "Fog",
  rain: "Rain",
  snow: "Snow",
  storm: "Storm",
  wind: "Windy",
}

const TIME_JUMPS = [
  { hour: 7, zh: "晨 07", en: "7 am" },
  { hour: 12, zh: "午 12", en: "Noon" },
  { hour: 18, zh: "暮 18", en: "6 pm" },
  { hour: 22, zh: "夜 22", en: "10 pm" },
]

function extractHHMM(v: string) {
  const m = /(\d{1,2}:\d{2})/.exec(v)
  return m ? m[1] : v
}

const isTauriDesktop =
  typeof window !== "undefined" && "__TAURI_INTERNALS__" in window

const BASE_CITIES: CityConfig[] = isTauriDesktop ? DEFAULT_CITIES : WEB_DEFAULT_CITIES

function loadCustomCities(): CityConfig[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_CUSTOM)
    if (!raw) return []
    const parsed = JSON.parse(raw)
    if (!Array.isArray(parsed)) return []
    return parsed.filter(
      (c): c is CityConfig =>
        c &&
        typeof c.lat === "number" &&
        typeof c.lon === "number" &&
        (!isTauriDesktop || isInChinaBounds(c.lat, c.lon)),
    )
  } catch {
    return []
  }
}

function loadSavedCityId(): string | null {
  try {
    return localStorage.getItem(STORAGE_KEY_ACTIVE)
  } catch {
    return null
  }
}

function loadSavedUnit(): "C" | "F" {
  try {
    return localStorage.getItem(STORAGE_KEY_UNIT) === "F" ? "F" : "C"
  } catch {
    return "C"
  }
}

function loadSavedOpacity(): number {
  try {
    const v = Number(localStorage.getItem(STORAGE_KEY_OPACITY))
    if (v === 0.76 || v === 0.88 || v === 1) return v
  } catch {
    // ignore
  }
  return 1
}

function loadSavedPowerSaver(): boolean {
  try {
    return localStorage.getItem(STORAGE_KEY_POWER) === "1"
  } catch {
    return false
  }
}

function loadHintSeen(): boolean {
  try {
    return localStorage.getItem(STORAGE_KEY_HINT) === "1"
  } catch {
    return true
  }
}

export default function App() {
  const [compact, setCompact] = React.useState<boolean>(isTauriDesktop)
  const [windowLayer, setWindowLayer] = React.useState<WindowLayer>("normal")
  const pinned = windowLayer === "top"
  const [autostart, setAutostart] = React.useState<boolean>(false)
  const [platformCaps, setPlatformCaps] = React.useState({
    supportsDesktopLayer: true,
    supportsAutostart: true,
  })
  const [windowHidden, setWindowHidden] = React.useState<boolean>(false)
  const [cardOpacity, setCardOpacity] = React.useState<number>(loadSavedOpacity)
  const [powerSaver, setPowerSaver] = React.useState<boolean>(loadSavedPowerSaver)
  const [showOnboardHint, setShowOnboardHint] = React.useState<boolean>(
    () => isTauriDesktop && !loadHintSeen(),
  )
  const [toastMsg, setToastMsg] = React.useState<string | null>(null)
  const [customCities, setCustomCities] = React.useState<CityConfig[]>(loadCustomCities)
  const [locating, setLocating] = React.useState<boolean>(false)
  const [contextMenu, setContextMenu] = React.useState<{ x: number; y: number } | null>(null)

  const cities = React.useMemo<CityConfig[]>(
    () => [...BASE_CITIES, ...customCities],
    [customCities],
  )

  const [cityId, setCityId] = React.useState<string>(() => loadSavedCityId() ?? "beijing")
  const [viewMode, setViewMode] = React.useState<"single" | "gallery">("single")
  const [searchOpen, setSearchOpen] = React.useState(false)
  const [locale, setLocale] = React.useState<Locale>("zh")
  const [unit, setUnit] = React.useState<"C" | "F">(loadSavedUnit)
  const [clock, setClock] = React.useState<Clock>(24)
  const [demoId, setDemoId] = React.useState<DemoModeId>(() =>
    isDemoProviderMode() ? "sunny" : "live",
  )

  const activeCity: CityConfig = React.useMemo(
    () => cities.find((c) => c.id === cityId) ?? cities[0]!,
    [cities, cityId],
  )

  const [hour, setHour] = React.useState<number>(() =>
    getCityLocalHour(activeCity.utcOffsetSeconds),
  )
  const [liveClockTick, setLiveClockTick] = React.useState<number>(0)

  // Hydrate initial forecasts synchronously from persisted localStorage cache for instant offline cold start
  const [forecasts, setForecasts] = React.useState<Record<string, WeatherForecast>>(() => {
    const initial: Record<string, WeatherForecast> = {}
    for (const c of [...BASE_CITIES, ...loadCustomCities()]) {
      const cached = getCachedCityWeather(c.lat, c.lon)
      if (cached) initial[c.id] = cached
    }
    return initial
  })
  const [loadingMap, setLoadingMap] = React.useState<Record<string, boolean>>({})
  const [errorMap, setErrorMap] = React.useState<Record<string, string | undefined>>({})
  const retryStepRef = React.useRef<number>(0)
  const toastTimerRef = React.useRef<number | null>(null)

  const showToast = React.useCallback((msg: string, durationMs = 4200) => {
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current)
      toastTimerRef.current = null
    }
    setToastMsg(msg)
    toastTimerRef.current = window.setTimeout(() => {
      toastTimerRef.current = null
      setToastMsg(null)
    }, durationMs)
  }, [])

  React.useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current)
      }
    }
  }, [])

  const [theme, setTheme] = React.useState<PixelWeatherTheme>({
    groundLightness: 0.78,
    inkDark: "rgb(16 57 76)",
    inkMid: "rgb(21 118 168)",
    inkLight: "rgb(255 246 218)",
    ground: "rgb(235 226 192)",
  })
  const themeRef = React.useRef<PixelWeatherTheme>(theme)
  const [menuPalette, setMenuPalette] = React.useState<PixelWeatherTheme>(theme)
  const [activePreset, setActivePreset] = React.useState<CompactPresetKey | null>(null)

  const handleThemeChange = React.useCallback((next: PixelWeatherTheme) => {
    themeRef.current = next
    setTheme((prev) =>
      prev.groundLightness > 0.54 === next.groundLightness > 0.54 ? prev : next,
    )
  }, [])

  const openSearchModal = React.useCallback(() => {
    setMenuPalette(themeRef.current)
    setSearchOpen(true)
  }, [])

  const fetchSeqRef = React.useRef<Record<string, number>>({})

  const fetchOneCity = React.useCallback(
    async (city: CityConfig, force = false, updateClockIfActive = false) => {
      const seq = (fetchSeqRef.current[city.id] ?? 0) + 1
      fetchSeqRef.current[city.id] = seq
      setLoadingMap((m) => ({ ...m, [city.id]: true }))
      setErrorMap((m) => ({ ...m, [city.id]: undefined }))
      try {
        const data = await fetchCityWeather(city.lat, city.lon, force)
        if (fetchSeqRef.current[city.id] !== seq) return
        retryStepRef.current = 0
        setForecasts((prev) => ({ ...prev, [city.id]: data }))
        if (updateClockIfActive && demoId === "live" && activeCityRef.current.id === city.id) {
          setHour(getCityLocalHour(data.utcOffsetSeconds))
        }
      } catch (err) {
        if (fetchSeqRef.current[city.id] !== seq) return
        const detail = err instanceof Error && err.message ? err.message : ""
        setErrorMap((m) => ({
          ...m,
          [city.id]:
            locale === "zh"
              ? detail || "实时天气获取失败，请检查网络或代理设置"
              : detail || "Failed to fetch live weather",
        }))
      } finally {
        if (fetchSeqRef.current[city.id] === seq) {
          setLoadingMap((m) => ({ ...m, [city.id]: false }))
        }
      }
    },
    [demoId, locale],
  )

  const forecastsRef = React.useRef(forecasts)
  forecastsRef.current = forecasts

  // Fetch active city if missing or persisted cache is already stale (never blocks offline startup render)
  React.useEffect(() => {
    if (demoId !== "live") return
    retryStepRef.current = 0
    const existing = forecastsRef.current[activeCity.id]
    const isFresh = existing && Date.now() - existing.fetchedAt < WEATHER_CACHE_TTL_MS
    if (isFresh) return
    void fetchOneCityRef.current(activeCity, false, !existing)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeCity.id, demoId])

  // In gallery view, progressively fetch all cities with mild concurrency (4 at a time)
  React.useEffect(() => {
    if (viewMode !== "gallery" || demoId !== "live") return
    let cancelled = false
    const queue = cities.filter((c) => !forecasts[c.id])
    if (!queue.length) return

    const worker = async () => {
      while (!cancelled && queue.length) {
        const next = queue.shift()
        if (next) await fetchOneCity(next, false, false)
      }
    }
    void Promise.all(Array.from({ length: 4 }, worker))
    return () => {
      cancelled = true
    }
  }, [viewMode, demoId, cities, forecasts, fetchOneCity])

  const handleAddCity = (city: CityConfig) => {
    setCustomCities((prev) => {
      if (prev.some((c) => c.id === city.id)) return prev
      const next = [...prev, city]
      try {
        localStorage.setItem(STORAGE_KEY_CUSTOM, JSON.stringify(next))
      } catch {
        // ignore storage quota errors
      }
      return next
    })
    setCityId(city.id)
    try {
      localStorage.setItem(STORAGE_KEY_ACTIVE, city.id)
    } catch {
      // ignore
    }
    setViewMode("single")
  }

  const handleRemoveCity = (id: string) => {
    setCustomCities((prev) => {
      const next = prev.filter((c) => c.id !== id)
      try {
        localStorage.setItem(STORAGE_KEY_CUSTOM, JSON.stringify(next))
      } catch {
        // ignore
      }
      return next
    })
    if (cityId === id) {
      const fallback = DEFAULT_CITIES[0]!.id
      setCityId(fallback)
      try {
        localStorage.setItem(STORAGE_KEY_ACTIVE, fallback)
      } catch {
        // ignore
      }
    }
  }

  const activeDemo = React.useMemo(
    () => WEATHER_DEMOS.find((d) => d.id === demoId) ?? WEATHER_DEMOS[0]!,
    [demoId],
  )

  const forecast = forecasts[activeCity.id]
  const isLive = demoId === "live"
  const activeUtcOffset = forecast?.utcOffsetSeconds ?? activeCity.utcOffsetSeconds
  const currentLiveHour = React.useMemo(
    () => getCityLocalHour(activeUtcOffset),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [activeUtcOffset, liveClockTick],
  )
  const prevLiveHourRef = React.useRef<number>(currentLiveHour)

  const errorMapRef = React.useRef(errorMap)
  errorMapRef.current = errorMap
  const loadingMapRef = React.useRef(loadingMap)
  loadingMapRef.current = loadingMap
  const isLiveRef = React.useRef(isLive)
  isLiveRef.current = isLive
  const lastAutoSyncRef = React.useRef<number>(0)

  // Re-sync clock and refresh stale/errored weather on focus, restore, online, or OS wake from sleep
  const checkStaleAndSync = React.useCallback((mode: "focus" | "restore" | "online" | "resume") => {
    setLiveClockTick((n) => n + 1)
    if (!isLiveRef.current) return
    const city = activeCityRef.current
    if (loadingMapRef.current[city.id]) return

    const now = Date.now()
    const elapsed = now - lastAutoSyncRef.current
    const fc = forecastsRef.current[city.id]
    const hasErr = Boolean(errorMapRef.current[city.id])
    const isStale = !fc || now - fc.fetchedAt >= WEATHER_CACHE_TTL_MS
    const crossedDay = fc
      ? new Date(fc.fetchedAt).toDateString() !== new Date().toDateString()
      : false

    if (mode === "restore" && elapsed < 1500) return
    // Allow clicking window (focus) to retry after an error once 15s cooldown passes (never permanently locked out)
    if (mode === "focus" && elapsed < (hasErr ? 15_000 : 30_000)) return

    if (mode === "resume") {
      setHour(getCityLocalHour(fc?.utcOffsetSeconds ?? city.utcOffsetSeconds))
    }

    if (mode === "resume" || isStale || crossedDay || hasErr) {
      lastAutoSyncRef.current = now
      void fetchOneCityRef.current(city, true, mode === "resume")
    }
  }, [])

  React.useEffect(() => {
    const onVisibility = () => {
      if (!document.hidden) checkStaleAndSync("restore")
    }
    const onFocus = () => checkStaleAndSync("focus")
    const onOnline = () => checkStaleAndSync("online")
    document.addEventListener("visibilitychange", onVisibility)
    window.addEventListener("focus", onFocus)
    window.addEventListener("online", onOnline)
    return () => {
      document.removeEventListener("visibilitychange", onVisibility)
      window.removeEventListener("focus", onFocus)
      window.removeEventListener("online", onOnline)
    }
  }, [checkStaleAndSync])

  // Periodically tick local clock (30s) + sleep/lid-wake wall-clock drift sentinel + 10min refresh
  const lastClockWallRef = React.useRef<number>(Date.now())
  React.useEffect(() => {
    if (!isLive) return
    lastClockWallRef.current = Date.now()
    const clockId = window.setInterval(() => {
      const now = Date.now()
      const drift = now - lastClockWallRef.current
      lastClockWallRef.current = now
      setLiveClockTick((n) => n + 1)
      if (drift > 90_000) {
        checkStaleAndSync("resume")
      }
    }, 30_000)
    const refreshId = window.setInterval(() => {
      void fetchOneCityRef.current(activeCityRef.current, true, false)
    }, WEATHER_CACHE_TTL_MS)
    return () => {
      window.clearInterval(clockId)
      window.clearInterval(refreshId)
    }
  }, [isLive, checkStaleAndSync])

  // Exponential backoff auto-retry when active city failed due to temporary offline / captive portal
  const activeError = errorMap[activeCity.id]
  React.useEffect(() => {
    if (!isLive || !activeError || windowHidden) return
    const delays = [15_000, 45_000, 120_000]
    const delay = delays[Math.min(retryStepRef.current, delays.length - 1)]!
    const id = window.setTimeout(() => {
      retryStepRef.current += 1
      if (!loadingMapRef.current[activeCityRef.current.id]) {
        void fetchOneCityRef.current(activeCityRef.current, true, false)
      }
    }, delay)
    return () => window.clearTimeout(id)
  }, [isLive, activeError, activeCity.id, windowHidden])

  // Follow top-of-hour rollover automatically when user is already viewing the live hour
  React.useEffect(() => {
    const prev = prevLiveHourRef.current
    prevLiveHourRef.current = currentLiveHour
    if (!isLive || prev === currentLiveHour) return
    setHour((h) => (Math.round(h) === prev ? currentLiveHour : h))
  }, [currentLiveHour, isLive])

  // Compute glanceable summary (high/low, humidity, feels-like, tomorrow) & keep desktop tray tooltip synced
  const fmtTemp = React.useCallback(
    (c: number) => `${Math.round(unit === "C" ? c : cToF(c))}°`,
    [unit],
  )
  const { summaryText, summaryTitle } = React.useMemo(() => {
    if (!isLive || !forecast) return { summaryText: undefined, summaryTitle: undefined }
    const parts: string[] = []
    if (typeof forecast.tempMin === "number" && typeof forecast.tempMax === "number") {
      parts.push(`${fmtTemp(forecast.tempMin)}～${fmtTemp(forecast.tempMax)}`)
    }
    if (typeof forecast.humidity === "number") {
      parts.push(locale === "zh" ? `湿${forecast.humidity}%` : `RH ${forecast.humidity}%`)
    }
    const detailParts: string[] = []
    if (typeof forecast.tempMin === "number" && typeof forecast.tempMax === "number") {
      detailParts.push(
        locale === "zh"
          ? `今日 ${fmtTemp(forecast.tempMin)}～${fmtTemp(forecast.tempMax)}`
          : `Today ${fmtTemp(forecast.tempMin)}~${fmtTemp(forecast.tempMax)}`,
      )
    }
    if (typeof forecast.feelsLike === "number") {
      detailParts.push(
        locale === "zh" ? `体感 ${fmtTemp(forecast.feelsLike)}` : `Feels ${fmtTemp(forecast.feelsLike)}`,
      )
    }
    if (typeof forecast.humidity === "number") {
      detailParts.push(locale === "zh" ? `湿度 ${forecast.humidity}%` : `Humidity ${forecast.humidity}%`)
    }
    if (typeof forecast.windSpeedKmh === "number" && forecast.windSpeedKmh > 0) {
      detailParts.push(
        locale === "zh" ? `风速 ${forecast.windSpeedKmh}km/h` : `Wind ${forecast.windSpeedKmh}km/h`,
      )
    }
    if (forecast.tomorrow) {
      const condName =
        locale === "zh"
          ? CONDITION_ZH[forecast.tomorrow.condition]
          : CONDITION_EN[forecast.tomorrow.condition]
      detailParts.push(
        locale === "zh"
          ? `明日 ${condName} ${fmtTemp(forecast.tomorrow.tempMin)}～${fmtTemp(forecast.tomorrow.tempMax)}`
          : `Tomorrow ${condName} ${fmtTemp(forecast.tomorrow.tempMin)}~${fmtTemp(forecast.tomorrow.tempMax)}`,
      )
    }
    return {
      summaryText: parts.length ? parts.join(" · ") : undefined,
      summaryTitle: detailParts.length ? detailParts.join(" · ") : undefined,
    }
  }, [isLive, forecast, fmtTemp, locale])

  React.useEffect(() => {
    if (!isTauriDesktop) return
    const cityLabel = locale === "zh" ? activeCity.nameZh : activeCity.nameEn
    const actionHint =
      locale === "zh" ? "左键显隐 · 右键菜单" : "Left-click toggle · Right-click menu"
    let tooltip = `${cityLabel} · Pixel Weather\n${actionHint}`
    if (isLive && forecast && forecast.hourly.length > 0) {
      const slot = forecast.hourly[Math.min(currentLiveHour, forecast.hourly.length - 1)] ?? forecast.hourly[0]!
      const tempVal = Math.round(unit === "C" ? slot.temp : cToF(slot.temp))
      const condKey: PixelWeatherCondition = slot.condition ?? "clear"
      const cond = locale === "zh" ? CONDITION_ZH[condKey] : CONDITION_EN[condKey]
      const range =
        typeof forecast.tempMin === "number" && typeof forecast.tempMax === "number"
          ? ` · ${fmtTemp(forecast.tempMin)}～${fmtTemp(forecast.tempMax)}`
          : ""
      const hum =
        typeof forecast.humidity === "number"
          ? locale === "zh"
            ? ` · 湿${forecast.humidity}%`
            : ` · RH ${forecast.humidity}%`
          : ""
      tooltip = `${cityLabel} ${tempVal}°${unit} ${cond}${range}${hum}\n${actionHint}`
    }
    if (tooltip.length > 120) tooltip = tooltip.slice(0, 120)
    void import("@tauri-apps/api/core")
      .then(({ invoke }) => invoke("update_tray_weather", { tooltip }))
      .catch(() => {})
  }, [activeCity, isLive, forecast, currentLiveHour, unit, locale, fmtTemp])
  const rawHourly: PixelWeatherHour[] | undefined = isLive ? forecast?.hourly : activeDemo.hourly
  const hourly = React.useMemo(() => {
    if (!rawHourly) return undefined
    if (unit === "C") return rawHourly
    return rawHourly.map((item) => ({ ...item, temp: cToF(item.temp) }))
  }, [rawHourly, unit])

  const sunrise = isLive ? forecast?.sunrise ?? activeDemo.sunrise : activeDemo.sunrise
  const sunset = isLive ? forecast?.sunset ?? activeDemo.sunset : activeDemo.sunset
  const scenePreset = getScenePreset(activeCity.scene)
  const dayKey = React.useMemo(
    () => new Date().toDateString(),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [liveClockTick],
  )
  const today = React.useMemo(() => new Date(), [dayKey])
  const maxSunAlt = Math.round(maxSolarAltitudeDeg(activeCity.lat, dayOfYearOf(today)))
  const moonPhase = lunarPhaseAt(today)
  const moonLabel = lunarPhaseName(moonPhase.phase, locale)

  const isLightChrome = viewMode === "gallery" || theme.groundLightness > 0.54
  const pillSurface = isLightChrome
    ? "bg-black/[0.07] text-stone-800 border-black/[0.11]"
    : "bg-white/[0.1] text-white/90 border-white/[0.16]"
  const pillMuted = isLightChrome
    ? "text-stone-600 hover:text-stone-950"
    : "text-white/65 hover:text-white"
  const pillActive = isLightChrome
    ? "bg-stone-900 text-white shadow-xs"
    : "bg-white/92 text-slate-950 shadow-xs"

  const handleSelectDemo = (id: DemoModeId) => {
    setDemoId(id)
    if (id === "live") {
      setHour(getCityLocalHour(forecast?.utcOffsetSeconds ?? activeCity.utcOffsetSeconds))
    } else {
      const preset = WEATHER_DEMOS.find((d) => d.id === id)
      if (preset) setHour(preset.defaultHour)
    }
  }

  const handleSelectCity = React.useCallback(
    (city: CityConfig) => {
      setCityId(city.id)
      try {
        localStorage.setItem(STORAGE_KEY_ACTIVE, city.id)
      } catch {
        // ignore
      }
      const fc = forecasts[city.id]
      if (demoId === "live") {
        setHour(getCityLocalHour(fc?.utcOffsetSeconds ?? city.utcOffsetSeconds))
      }
    },
    [forecasts, demoId],
  )

  const handleFocusCity = React.useCallback(
    (id: string) => {
      const target = cities.find((c) => c.id === id)
      if (target) handleSelectCity(target)
      setViewMode("single")
    },
    [cities, handleSelectCity],
  )

  const handleRetryCity = React.useCallback(
    (city: CityConfig) => {
      void fetchOneCity(city, true, false)
    },
    [fetchOneCity],
  )

  const handleSetWindowLayer = React.useCallback(async (layer: WindowLayer) => {
    setWindowLayer(layer)
    if (!isTauriDesktop) return
    const { invoke } = await import("@tauri-apps/api/core")
    await invoke("set_window_layer", { layer })
  }, [])

  const handleTogglePin = React.useCallback(async () => {
    const next: WindowLayer = windowLayer === "top" ? "normal" : "top"
    await handleSetWindowLayer(next)
  }, [windowLayer, handleSetWindowLayer])

  const handleToggleAutostart = React.useCallback(async () => {
    if (!isTauriDesktop) return
    const next = !autostart
    const { invoke } = await import("@tauri-apps/api/core")
    const actual = await invoke<boolean>("set_autostart", { enabled: next })
    setAutostart(Boolean(actual))
    showToast(actual ? "已开启开机自动启动" : "已关闭开机自动启动", 2600)
  }, [autostart, showToast])

  const handleSetCardOpacity = React.useCallback((next: number) => {
    setCardOpacity(next)
    try {
      localStorage.setItem(STORAGE_KEY_OPACITY, String(next))
    } catch {
      // ignore
    }
  }, [])

  const handleTogglePowerSaver = React.useCallback(() => {
    setPowerSaver((prev) => {
      const next = !prev
      try {
        localStorage.setItem(STORAGE_KEY_POWER, next ? "1" : "0")
      } catch {
        // ignore
      }
      return next
    })
  }, [])

  const handleToggleCompact = React.useCallback(async () => {
    const next = !compact
    setCompact(next)
    if (next) setViewMode("single")
    if (!isTauriDesktop) return
    const { invoke } = await import("@tauri-apps/api/core")
    await invoke("set_window_mode", { compact: next })
  }, [compact])

  const handleSetCompactPreset = React.useCallback(async (preset: "xs" | "sm" | "md" | "lg") => {
    setCompact(true)
    setViewMode("single")
    if (!isTauriDesktop) return
    const { invoke } = await import("@tauri-apps/api/core")
    await invoke("set_compact_preset", { preset })
  }, [])

  const handleHideToTray = React.useCallback(async () => {
    if (!isTauriDesktop) return
    setWindowHidden(true)
    const { invoke } = await import("@tauri-apps/api/core")
    await invoke("hide_to_tray")
  }, [])

  React.useEffect(() => {
    if (!isTauriDesktop) return
    const bg = compact ? "transparent" : ""
    document.documentElement.style.background = bg
    document.body.style.background = bg
    return () => {
      document.documentElement.style.background = ""
      document.body.style.background = ""
    }
  }, [compact])

  const handleToggleUnit = React.useCallback(() => {
    setUnit((u) => {
      const next = u === "C" ? "F" : "C"
      try {
        localStorage.setItem(STORAGE_KEY_UNIT, next)
      } catch {
        // ignore
      }
      return next
    })
  }, [])

  const handleLocateMe = React.useCallback(
    async (interactive = true) => {
      setLocating(true)
      try {
        const attempt = await locateUserWithReason(isTauriDesktop)
        const loc = attempt.location
        if (!loc) {
          if (interactive) {
            if (attempt.reason === "overseas_proxy") {
              showToast(
                locale === "zh"
                  ? "检测到海外代理出口，请点击左上角城市名手动切换"
                  : "Overseas proxy detected; switch city manually",
              )
            } else if (attempt.reason === "insecure_context") {
              showToast(
                locale === "zh"
                  ? "当前为 HTTP 非加密连接，浏览器已禁用系统定位，请手动切城或启用 HTTPS"
                  : "Geolocation is disabled on HTTP; switch city manually or enable HTTPS",
              )
            } else if (attempt.reason === "permission_denied") {
              showToast(
                locale === "zh"
                  ? "系统定位权限未开启，请点击城市名手动切换"
                  : "Location permission denied; switch city manually",
              )
            } else {
              showToast(
                locale === "zh"
                  ? "定位超时，请检查网络或点击城市名手动切换"
                  : "Location timed out; check network or switch city manually",
              )
            }
          }
          return
        }
        const { city: nearest, distanceKm } = isTauriDesktop
          ? findNearestChinaCity(loc.latitude, loc.longitude)
          : findNearestCity(loc.latitude, loc.longitude, BASE_CITIES)
        if (distanceKm <= 120) {
          setCityId(nearest.id)
          try {
            localStorage.setItem(STORAGE_KEY_ACTIVE, nearest.id)
          } catch {
            // ignore
          }
          if (interactive) {
            showToast(
              locale === "zh" ? `已定位到 ${nearest.nameZh}` : `Located: ${nearest.nameEn}`,
              2400,
            )
          }
        } else {
          const inChina = isInChinaBounds(loc.latitude, loc.longitude)
          const label = loc.cityName || (locale === "zh" ? nearest.nameZh : nearest.nameEn)
          const customLoc: CityConfig = {
            id: "located-current",
            nameZh: label,
            nameEn: label,
            lat: loc.latitude,
            lon: loc.longitude,
            scene: guessSceneForCoord(loc.latitude, loc.longitude, !isTauriDesktop),
            utcOffsetSeconds: inChina ? 28800 : Math.round(loc.longitude / 15) * 3600,
            region: inChina ? "cn" : "intl",
            custom: true,
          }
          setCustomCities((prev) => {
            const next = [customLoc, ...prev.filter((c) => c.id !== "located-current")]
            try {
              localStorage.setItem(STORAGE_KEY_CUSTOM, JSON.stringify(next))
            } catch {
              // ignore
            }
            return next
          })
          setCityId(customLoc.id)
          try {
            localStorage.setItem(STORAGE_KEY_ACTIVE, customLoc.id)
          } catch {
            // ignore
          }
          if (interactive) {
            showToast(locale === "zh" ? `已定位到 ${label}` : `Located: ${label}`, 2400)
          }
        }
      } finally {
        setLocating(false)
      }
    },
    [locale, showToast],
  )

  // Clean legacy skin-override cache & auto-locate silently on first launch if no city was manually chosen
  React.useEffect(() => {
    try {
      localStorage.removeItem(LEGACY_KEY_SKINS)
    } catch {
      // ignore
    }
    if (!loadSavedCityId() && !isDemoProviderMode()) {
      void handleLocateMe(false)
    }
  }, [handleLocateMe])

  // Auto-dismiss one-time desktop discoverability hint after 5.5s
  React.useEffect(() => {
    if (!showOnboardHint) return
    const id = window.setTimeout(() => {
      setShowOnboardHint(false)
      try {
        localStorage.setItem(STORAGE_KEY_HINT, "1")
      } catch {
        // ignore
      }
    }, 5500)
    return () => window.clearTimeout(id)
  }, [showOnboardHint])

  const handleQuitApp = React.useCallback(async () => {
    if (!isTauriDesktop) return
    const { invoke } = await import("@tauri-apps/api/core")
    await invoke("quit_app")
  }, [])

  const activeCityRef = React.useRef(activeCity)
  activeCityRef.current = activeCity
  const fetchOneCityRef = React.useRef(fetchOneCity)
  fetchOneCityRef.current = fetchOneCity

  React.useEffect(() => {
    if (!contextMenu) return
    const close = () => setContextMenu(null)
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") close()
    }
    window.addEventListener("pointerdown", close)
    window.addEventListener("keydown", onKey)
    window.addEventListener("blur", close)
    return () => {
      window.removeEventListener("pointerdown", close)
      window.removeEventListener("keydown", onKey)
      window.removeEventListener("blur", close)
    }
  }, [contextMenu])

  React.useEffect(() => {
    if (!isTauriDesktop) return
    const unlisteners: Array<() => void> = []
    let disposed = false

    void (async () => {
      const { listen } = await import("@tauri-apps/api/event")
      const { invoke } = await import("@tauri-apps/api/core")

      try {
        const [savedLayer, savedAuto, caps] = await Promise.all([
          invoke<string>("get_window_layer"),
          invoke<boolean>("get_autostart"),
          invoke<[boolean, boolean, boolean, boolean]>("get_platform_capabilities").catch(
            () => [true, true, true, true] as [boolean, boolean, boolean, boolean],
          ),
        ])
        if (!disposed) {
          if (savedLayer === "top" || savedLayer === "desktop" || savedLayer === "normal") {
            setWindowLayer(savedLayer)
          }
          setAutostart(Boolean(savedAuto))
          setPlatformCaps({
            supportsDesktopLayer: Boolean(caps[1]),
            supportsAutostart: Boolean(caps[2]),
          })
        }
      } catch {
        // ignore initial query failure
      }

      const list = await Promise.all([
        listen<string>("desktop-layer-changed", (e) => {
          if (disposed) return
          const v = e.payload
          if (v === "top" || v === "desktop" || v === "normal") setWindowLayer(v)
        }),
        listen<boolean>("desktop-autostart-changed", (e) => {
          if (!disposed) setAutostart(Boolean(e.payload))
        }),
        listen("desktop-mode-toggle", () => {
          if (disposed) return
          setContextMenu(null)
          setCompact((prev) => {
            const next = !prev
            if (next) setViewMode("single")
            void invoke("set_window_mode", { compact: next })
            return next
          })
        }),
        listen("desktop-refresh", () => {
          if (!disposed && isLiveRef.current) {
            void fetchOneCityRef.current(activeCityRef.current, true, true)
          }
        }),
        listen("desktop-shown", () => {
          if (!disposed) {
            setWindowHidden(false)
            checkStaleAndSync("restore")
          }
        }),
        listen("desktop-hidden", () => {
          if (!disposed) {
            setContextMenu(null)
            setWindowHidden(true)
          }
        }),
        listen("desktop-system-resume", () => {
          if (!disposed) {
            checkStaleAndSync("resume")
          }
        }),
      ])

      if (disposed) {
        for (const u of list) u()
      } else {
        unlisteners.push(...list)
      }
    })()

    return () => {
      disposed = true
      for (const u of unlisteners) u()
    }
  }, [checkStaleAndSync])

  const openContextMenuAt = React.useCallback((clientX: number, clientY: number) => {
    setMenuPalette(themeRef.current)
    const w = window.innerWidth
    const presetMap: Array<[CompactPresetKey, number]> = [
      ["xs", 200],
      ["sm", 260],
      ["md", 328],
      ["lg", 404],
    ]
    const matched = presetMap.find(([, px]) => Math.abs(w - px) <= 18)?.[0] ?? null
    setActivePreset(matched)

    const menuW = Math.min(220, Math.max(150, window.innerWidth - 8))
    const menuH = Math.min(306, window.innerHeight - 8)
    const x = Math.max(4, Math.min(clientX, window.innerWidth - menuW - 4))
    const y = Math.max(4, Math.min(clientY, window.innerHeight - menuH - 4))
    setContextMenu({ x, y })
    if (showOnboardHint) {
      setShowOnboardHint(false)
      try {
        localStorage.setItem(STORAGE_KEY_HINT, "1")
      } catch {
        // ignore
      }
    }
  }, [showOnboardHint])

  const menuStatusText = React.useMemo(() => {
    if (!isLive || !forecast || !forecast.hourly.length) return undefined
    const slot =
      forecast.hourly[Math.min(currentLiveHour, forecast.hourly.length - 1)] ?? forecast.hourly[0]!
    const tempVal = Math.round(unit === "C" ? slot.temp : cToF(slot.temp))
    const cond = CONDITION_ZH[slot.condition ?? "clear"]
    return `${tempVal}°${unit} ${cond}`
  }, [isLive, forecast, currentLiveHour, unit])

  if (isTauriDesktop && compact) {
    return (
      <main
        className="relative flex h-screen w-screen items-center justify-center overflow-hidden bg-transparent"
        style={
          {
            "--pixel-ink-0": menuPalette.inkDark,
            "--pixel-ink-1": menuPalette.inkMid,
            "--pixel-ink-3": menuPalette.inkLight,
          } as React.CSSProperties
        }
        onContextMenu={(e) => {
          e.preventDefault()
          openContextMenuAt(e.clientX, e.clientY)
        }}
      >
        <div
          className="relative flex items-center justify-center"
          style={{ width: "min(100vw, calc(100vh * 276 / 284))" }}
        >
          <PixelWeather
            location={locale === "zh" ? activeCity.nameZh : activeCity.nameEn}
            scene={activeCity.scene}
            hourly={hourly}
            unit={unit}
            sunrise={sunrise}
            sunset={sunset}
            latitude={activeCity.lat}
            date={today}
            hour={hour}
            onHourChange={setHour}
            liveHour={isLive ? currentLiveHour : undefined}
            autoResetSeconds={3}
            clock={clock}
            locale={locale}
            ground={false}
            outerShadow={false}
            widgetEdge
            cardOpacity={cardOpacity}
            powerSaver={powerSaver}
            windowHidden={windowHidden}
            summaryText={summaryText}
            summaryTitle={summaryTitle}
            dragWindowRegion
            loading={isLive && !!loadingMap[activeCity.id] && !forecast}
            error={isLive && !forecast ? errorMap[activeCity.id] : undefined}
            onRetry={() => void fetchOneCity(activeCity, true, true)}
            onUseDemo={() => handleSelectDemo("sunny")}
            onLocationClick={openSearchModal}
            onUnitToggle={handleToggleUnit}
            onMenuClick={(e) => {
              e.stopPropagation()
              const rect = e.currentTarget.getBoundingClientRect()
              const menuW = Math.min(220, Math.max(150, window.innerWidth - 8))
              openContextMenuAt(rect.right - menuW, rect.top - 240)
            }}
            onThemeChange={handleThemeChange}
            className="w-full"
          />
          {toastMsg && (
            <div className="pixel-toast pointer-events-none absolute top-[30%] left-1/2 z-30 max-w-[88%] -translate-x-1/2 truncate px-2.5 py-1 text-[11px] tracking-[0.02em]">
              {toastMsg}
            </div>
          )}
          {showOnboardHint && isLive && !toastMsg && (
            <button
              type="button"
              onClick={() => {
                setShowOnboardHint(false)
                try {
                  localStorage.setItem(STORAGE_KEY_HINT, "1")
                } catch {
                  // ignore
                }
              }}
              className="pixel-toast absolute bottom-[25.5%] left-[44%] z-30 max-w-[74%] -translate-x-1/2 cursor-pointer truncate px-2 py-0.5 text-[10px] tracking-[0.02em]"
            >
              拖动画面移窗 · 右键或点 ⋯ 设置
            </button>
          )}
          {!isLive && !toastMsg && (
            <button
              type="button"
              onClick={() => handleSelectDemo("live")}
              className="pixel-toast absolute bottom-[25.5%] left-[44%] z-30 max-w-[74%] -translate-x-1/2 cursor-pointer truncate px-2 py-0.5 text-[10px] tracking-[0.02em]"
              style={{ borderColor: "#f6c96c", color: "#ffe7a8" }}
              title={locale === "zh" ? "当前为离线演示数据，点击切回实时天气" : "Offline demo active, click for live"}
            >
              {locale === "zh" ? "离线演示 · 点击切回实时" : "Offline Demo · Go Live"}
            </button>
          )}
          {isLive && forecast && errorMap[activeCity.id] && !toastMsg && (
            <button
              type="button"
              onClick={() => void fetchOneCity(activeCity, true, false)}
              className="pixel-toast absolute bottom-[25.5%] left-[44%] z-30 max-w-[74%] -translate-x-1/2 cursor-pointer truncate px-2 py-0.5 text-[10px] tracking-[0.02em]"
              style={{ borderColor: "#f6c96c", color: "#ffe7a8" }}
              title={errorMap[activeCity.id]}
            >
              {locale === "zh"
                ? `离线缓存 · ${formatCityLocalTime(forecast.utcOffsetSeconds, new Date(forecast.fetchedAt))} · 重试`
                : `Offline · ${formatCityLocalTime(forecast.utcOffsetSeconds, new Date(forecast.fetchedAt))} · Retry`}
            </button>
          )}
        </div>

        {contextMenu && (
          <ContextMenu
            x={contextMenu.x}
            y={contextMenu.y}
            palette={menuPalette}
            cityName={locale === "zh" ? activeCity.nameZh : activeCity.nameEn}
            statusText={menuStatusText}
            unit={unit}
            isLive={isLive}
            activePreset={activePreset}
            cardOpacity={cardOpacity}
            windowLayer={windowLayer}
            powerSaver={powerSaver}
            autostart={autostart}
            supportsDesktopLayer={platformCaps.supportsDesktopLayer}
            supportsAutostart={platformCaps.supportsAutostart}
            onClose={() => setContextMenu(null)}
            onOpenSearch={openSearchModal}
            onLocate={() => void handleLocateMe(true)}
            onRefresh={() => void fetchOneCity(activeCity, true, true)}
            onToggleDemo={() => handleSelectDemo(isLive ? "sunny" : "live")}
            onToggleUnit={handleToggleUnit}
            onSelectPreset={(k) => {
              setActivePreset(k)
              void handleSetCompactPreset(k)
            }}
            onSelectOpacity={handleSetCardOpacity}
            onSelectLayer={(lv) => void handleSetWindowLayer(lv)}
            onTogglePowerSaver={handleTogglePowerSaver}
            onToggleAutostart={() => void handleToggleAutostart()}
            onExpand={() => void handleToggleCompact()}
            onHide={() => void handleHideToTray()}
            onQuit={() => void handleQuitApp()}
          />
        )}

        <CitySearchModal
          open={searchOpen}
          locale={locale}
          cities={cities}
          activeCity={activeCity}
          palette={menuPalette}
          onlyChina
          locating={locating}
          onClose={() => setSearchOpen(false)}
          onSelectCity={handleSelectCity}
          onAddCity={handleAddCity}
          onLocateMe={() => {
            void handleLocateMe(true)
            setSearchOpen(false)
          }}
        />
      </main>
    )
  }

  return (
    <main
      className={`relative min-h-screen w-full overflow-x-hidden transition-colors duration-300 ${
        viewMode === "gallery" ? "bg-[#f4f1e8]" : ""
      }`}
    >
      {isTauriDesktop && (
        <div
          onPointerDown={startWindowDrag}
          className="fixed inset-x-0 top-0 z-20 h-3.5 cursor-move touch-none"
          title="拖动移动窗口"
        />
      )}
      {/* Top floating two-tier adaptive glass navigation */}
      <header className="pointer-events-none fixed inset-x-0 top-0 z-30 flex flex-col items-center gap-2 px-3 pt-3.5 sm:px-4">
        {/* Tier 1: City switcher rail + Search + Single/Gallery toggle */}
        <div className="pointer-events-auto flex max-w-full items-center gap-2">
          <div
            onWheel={(e) => {
              if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) {
                e.currentTarget.scrollLeft += e.deltaY
              }
            }}
            className={`no-scrollbar flex max-w-[calc(100vw-8.5rem)] items-center gap-1 overflow-x-auto rounded-full border p-1 transform-gpu backdrop-blur-md transition-colors duration-300 ${pillSurface}`}
          >
            <span className={`shrink-0 pl-2 pr-0.5 ${isLightChrome ? "text-black/45" : "text-white/50"}`}>
              <MapPin className="h-3.5 w-3.5" />
            </span>
            {cities.map((city, idx) => {
              const active = viewMode === "single" && city.id === activeCity.id
              const prev = idx > 0 ? cities[idx - 1] : undefined
              const showGroupDivider = prev?.region === "cn" && city.region === "intl"
              return (
                <div key={city.id} className="flex shrink-0 items-center">
                  {showGroupDivider && (
                    <span
                      aria-hidden
                      className={`mx-1 h-3.5 w-px ${isLightChrome ? "bg-black/15" : "bg-white/20"}`}
                    />
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      handleSelectCity(city)
                      if (viewMode === "gallery") setViewMode("single")
                    }}
                    className={`cursor-pointer rounded-full px-2.5 py-1 text-xs font-medium whitespace-nowrap transition-all ${
                      active ? pillActive : pillMuted
                    }`}
                  >
                    {locale === "zh" ? city.nameZh : city.nameEn}
                  </button>
                  {city.custom && (
                    <button
                      type="button"
                      onClick={() => handleRemoveCity(city.id)}
                      className={`-ml-1 mr-0.5 cursor-pointer rounded-full p-0.5 opacity-60 hover:opacity-100 ${pillMuted}`}
                      title={locale === "zh" ? "移除城市" : "Remove city"}
                    >
                      <X className="h-3 w-3" />
                    </button>
                  )}
                </div>
              )
            })}
          </div>

          <div
            className={`flex shrink-0 items-center gap-1 rounded-full border p-1 transform-gpu backdrop-blur-md transition-colors duration-300 ${pillSurface}`}
          >
            <button
              type="button"
              onClick={openSearchModal}
              className={`inline-flex cursor-pointer items-center gap-1 rounded-full px-2.5 py-1 text-xs font-medium transition-colors ${pillMuted}`}
              title={locale === "zh" ? "搜索 / 切换中国城市" : "Search / switch Chinese cities"}
            >
              <Plus className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">{locale === "zh" ? "搜索" : "Search"}</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode((m) => (m === "single" ? "gallery" : "single"))}
              className={`inline-flex cursor-pointer items-center gap-1 rounded-full px-2.5 py-1 text-xs font-medium transition-all ${
                viewMode === "gallery" ? pillActive : pillMuted
              }`}
              title={locale === "zh" ? "切换多城对比画廊" : "Toggle multi-city gallery"}
            >
              {viewMode === "gallery" ? (
                <>
                  <Square className="h-3 w-3" />
                  <span className="hidden sm:inline">{locale === "zh" ? "单卡" : "Single"}</span>
                </>
              ) : (
                <>
                  <LayoutGrid className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">{locale === "zh" ? "画廊" : "Gallery"}</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* Tier 2: Weather preview modes + Utility switches */}
        <div className="pointer-events-auto flex max-w-full flex-wrap items-center justify-center gap-2">
          <div
            className={`no-scrollbar flex max-w-full items-center gap-1 overflow-x-auto rounded-full border p-1 transform-gpu backdrop-blur-md transition-colors duration-300 ${pillSurface}`}
          >
            {WEATHER_DEMOS.map((item) => {
              const active = item.id === demoId
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleSelectDemo(item.id)}
                  className={`cursor-pointer rounded-full px-2.5 py-0.5 text-xs font-medium whitespace-nowrap transition-all ${
                    active ? pillActive : pillMuted
                  }`}
                >
                  {locale === "zh" ? item.labelZh : item.labelEn}
                </button>
              )
            })}
          </div>

          <div
            className={`flex items-center gap-0.5 rounded-full border p-1 transform-gpu backdrop-blur-md transition-colors duration-300 ${pillSurface}`}
          >
            <button
              type="button"
              onClick={() => setLocale((l) => (l === "zh" ? "en" : "zh"))}
              className={`cursor-pointer rounded-full px-2 py-0.5 text-xs font-medium transition-colors ${pillMuted}`}
            >
              {locale === "zh" ? "EN" : "中"}
            </button>
            <button
              type="button"
              onClick={handleToggleUnit}
              className={`cursor-pointer rounded-full px-2 py-0.5 text-xs font-medium transition-colors ${pillMuted}`}
            >
              °{unit}
            </button>
            <button
              type="button"
              onClick={() => setClock((c) => (c === 24 ? 12 : 24))}
              className={`cursor-pointer rounded-full px-2 py-0.5 text-xs font-medium transition-colors ${pillMuted}`}
            >
              {clock}h
            </button>
            <button
              type="button"
              onClick={() => void handleLocateMe()}
              disabled={locating}
              className={`cursor-pointer rounded-full p-1 transition-colors disabled:opacity-50 ${pillMuted}`}
              title={locale === "zh" ? "定位当前所在城市" : "Locate my city"}
            >
              <LocateFixed className={`h-3.5 w-3.5 ${locating ? "animate-pulse" : ""}`} />
            </button>
            {isLive && (
              <button
                type="button"
                onClick={() => void fetchOneCity(activeCity, true, viewMode === "single")}
                className={`cursor-pointer rounded-full p-1 transition-colors ${pillMuted}`}
                title={locale === "zh" ? "刷新实时天气" : "Refresh live weather"}
              >
                <RefreshCw
                  className={`h-3.5 w-3.5 ${loadingMap[activeCity.id] ? "animate-spin" : ""}`}
                />
              </button>
            )}
            {isTauriDesktop && (
              <>
                <span
                  aria-hidden
                  className={`mx-0.5 h-3.5 w-px ${isLightChrome ? "bg-black/15" : "bg-white/20"}`}
                />
                <button
                  type="button"
                  onClick={() => void handleTogglePin()}
                  className={`cursor-pointer rounded-full p-1 transition-colors ${
                    pinned ? "text-amber-500" : pillMuted
                  }`}
                  title={pinned ? "取消置顶" : "置顶显示"}
                >
                  {pinned ? <Pin className="h-3.5 w-3.5" /> : <PinOff className="h-3.5 w-3.5" />}
                </button>
                <button
                  type="button"
                  onClick={() => void handleToggleCompact()}
                  className={`cursor-pointer rounded-full p-1 transition-colors ${pillMuted}`}
                  title="切回迷你小窗"
                >
                  <Minimize2 className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => void handleHideToTray()}
                  className={`cursor-pointer rounded-full p-1 transition-colors ${pillMuted}`}
                  title="隐藏到系统托盘"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Main Content: Single fullscreen immersive card OR Multi-city comparison gallery */}
      {viewMode === "single" ? (
        <>
          <PixelWeather
            location={locale === "zh" ? activeCity.nameZh : activeCity.nameEn}
            scene={activeCity.scene}
            hourly={hourly}
            unit={unit}
            sunrise={sunrise}
            sunset={sunset}
            latitude={activeCity.lat}
            date={today}
            hour={hour}
            onHourChange={setHour}
            liveHour={isLive ? currentLiveHour : undefined}
            autoResetSeconds={3}
            clock={clock}
            locale={locale}
            ground
            dragWindowRegion={isTauriDesktop}
            powerSaver={powerSaver}
            windowHidden={windowHidden}
            summaryText={summaryText}
            summaryTitle={summaryTitle}
            loading={isLive && !!loadingMap[activeCity.id] && !forecast}
            error={isLive && !forecast ? errorMap[activeCity.id] : undefined}
            onRetry={() => void fetchOneCity(activeCity, true, true)}
            onUseDemo={() => handleSelectDemo("sunny")}
            onLocationClick={openSearchModal}
            onUnitToggle={handleToggleUnit}
            onThemeChange={handleThemeChange}
            className="min-h-screen pt-28 pb-24 sm:pt-32 sm:pb-24"
          />

          <footer className="pointer-events-none fixed inset-x-0 bottom-0 z-20 flex flex-col items-center gap-2 px-4 pb-4">
            {isLive && forecast && errorMap[activeCity.id] && (
              <button
                type="button"
                onClick={() => void fetchOneCity(activeCity, true, false)}
                className="pointer-events-auto cursor-pointer rounded-full border border-amber-400/40 bg-slate-950/78 px-3 py-1 text-[11px] text-amber-200 shadow-sm backdrop-blur-md transition-colors hover:bg-slate-900"
              >
                {locale === "zh"
                  ? `网络异常，当前展示 ${formatCityLocalTime(forecast.utcOffsetSeconds, new Date(forecast.fetchedAt))} 缓存 · 点击重试`
                  : `Offline, showing ${formatCityLocalTime(forecast.utcOffsetSeconds, new Date(forecast.fetchedAt))} cache · Retry`}
              </button>
            )}
            <div className="pointer-events-auto flex flex-wrap items-center justify-center gap-2">
              <div
                className={`flex items-center gap-1 rounded-full border p-1 transform-gpu backdrop-blur-md transition-colors duration-300 ${pillSurface}`}
              >
                {TIME_JUMPS.map((jump) => {
                  const active = Math.round(hour) === jump.hour
                  return (
                    <button
                      key={jump.hour}
                      type="button"
                      onClick={() => setHour(jump.hour)}
                      className={`cursor-pointer rounded-full px-2.5 py-1 text-xs font-medium tabular-nums transition-all ${
                        active ? pillActive : pillMuted
                      }`}
                    >
                      {locale === "zh" ? jump.zh : jump.en}
                    </button>
                  )
                })}
              </div>
            </div>

            <div
              className={`flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-xs transition-colors duration-300 ${
                isLightChrome ? "text-black/60" : "text-white/65"
              }`}
            >
              <span>{locale === "zh" ? scenePreset.taglineZh : scenePreset.taglineEn}</span>
              <span className="opacity-40">·</span>
              <span className="inline-flex items-center gap-1 tabular-nums">
                <Sunrise className="h-3.5 w-3.5" />
                {extractHHMM(sunrise)}
              </span>
              <span className="inline-flex items-center gap-1 tabular-nums">
                <Sunset className="h-3.5 w-3.5" />
                {extractHHMM(sunset)}
              </span>
              <span className="opacity-40">·</span>
              <span className="inline-flex items-center gap-1 tabular-nums">
                <Sun className="h-3.5 w-3.5" />
                {locale === "zh" ? `正午 ${maxSunAlt}°` : `Noon ${maxSunAlt}°`}
              </span>
              <span className="inline-flex items-center gap-1">
                <Moon className="h-3.5 w-3.5" />
                {moonLabel}
              </span>
              {isLive && forecast && (
                <>
                  <span className="opacity-40">·</span>
                  <span className="tabular-nums">
                    {locale === "zh" ? "当地" : "Local"}{" "}
                    {formatCityLocalTime(forecast.utcOffsetSeconds)}
                  </span>
                </>
              )}
            </div>
          </footer>
        </>
      ) : (
        <CityGallery
          cities={cities}
          forecasts={forecasts}
          loadingMap={loadingMap}
          demoId={demoId}
          activeDemo={activeDemo}
          unit={unit}
          clock={clock}
          locale={locale}
          today={today}
          onFocusCity={handleFocusCity}
          onRetryCity={handleRetryCity}
        />
      )}

      {toastMsg && (
        <div className="pointer-events-none fixed top-24 left-1/2 z-40 max-w-[90vw] -translate-x-1/2 truncate rounded-full border border-white/20 bg-slate-950/85 px-3.5 py-1.5 text-xs text-white/95 shadow-lg backdrop-blur-md">
          {toastMsg}
        </div>
      )}
      <CitySearchModal
        open={searchOpen}
        locale={locale}
        cities={cities}
        activeCity={activeCity}
        palette={menuPalette}
        onlyChina={isTauriDesktop}
        locating={locating}
        onClose={() => setSearchOpen(false)}
        onSelectCity={handleSelectCity}
        onAddCity={handleAddCity}
        onLocateMe={() => {
          void handleLocateMe()
          setSearchOpen(false)
        }}
      />
    </main>
  )
}
