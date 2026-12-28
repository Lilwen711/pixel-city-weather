import * as React from "react"
import { Maximize2, Sun, Sunrise, Sunset } from "lucide-react"
import type { CityConfig, DemoModeId, WeatherDemoPreset } from "../data/cities"
import { dayOfYearOf, maxSolarAltitudeDeg } from "../engine/astronomy"
import { type Clock, cToF, type Locale, type PixelWeatherHour } from "../engine/core"
import { getScenePreset } from "../engine/scenes"
import { formatCityLocalTime, getCityLocalHour, type WeatherForecast } from "../services/weather"
import { PixelWeather } from "./PixelWeather"

interface CityGalleryProps {
  cities: CityConfig[]
  forecasts: Record<string, WeatherForecast>
  loadingMap: Record<string, boolean>
  demoId: DemoModeId
  activeDemo: WeatherDemoPreset
  unit: "C" | "F"
  clock: Clock
  locale: Locale
  today: Date
  onFocusCity: (cityId: string) => void
  onRetryCity: (city: CityConfig) => void
}

function extractHHMM(v: string) {
  const m = /(\d{1,2}:\d{2})/.exec(v)
  return m ? m[1] : v
}

interface CityGalleryCardProps {
  city: CityConfig
  fc?: WeatherForecast
  isLoading: boolean
  demoId: DemoModeId
  activeDemo: WeatherDemoPreset
  unit: "C" | "F"
  clock: Clock
  locale: Locale
  today: Date
  doy: number
  onFocusCity: (cityId: string) => void
  onRetryCity: (city: CityConfig) => void
}

const CityGalleryCard = React.memo(function CityGalleryCard({
  city,
  fc,
  isLoading,
  demoId,
  activeDemo,
  unit,
  clock,
  locale,
  today,
  doy,
  onFocusCity,
  onRetryCity,
}: CityGalleryCardProps) {
  const isLive = demoId === "live"
  const rawHourly: PixelWeatherHour[] | undefined = isLive ? fc?.hourly : activeDemo.hourly
  const hourly = React.useMemo(
    () =>
      rawHourly && unit === "F"
        ? rawHourly.map((item) => ({ ...item, temp: cToF(item.temp) }))
        : rawHourly,
    [rawHourly, unit],
  )
  const sunrise = isLive ? fc?.sunrise ?? activeDemo.sunrise : activeDemo.sunrise
  const sunset = isLive ? fc?.sunset ?? activeDemo.sunset : activeDemo.sunset
  const utcOffset = fc?.utcOffsetSeconds ?? city.utcOffsetSeconds
  const defaultHour = isLive ? getCityLocalHour(utcOffset) : activeDemo.defaultHour
  const preset = getScenePreset(city.scene)
  const noonAlt = Math.round(maxSolarAltitudeDeg(city.lat, doy))
  const handleRetry = React.useCallback(() => onRetryCity(city), [onRetryCity, city])

  return (
    <article
      className="group flex flex-col items-center rounded-3xl border border-stone-900/8 bg-white/95 p-4 shadow-xs transition-shadow hover:shadow-md"
      style={{ contentVisibility: "auto", containIntrinsicSize: "auto 520px" }}
    >
      <div className="mb-3 flex w-full items-center justify-between px-1">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <span className="truncate text-sm font-medium text-stone-800">
              {locale === "zh" ? city.nameZh : city.nameEn}
            </span>
            <span className="rounded-full bg-stone-900/6 px-2 py-0.5 text-[11px] text-stone-600 tabular-nums">
              {formatCityLocalTime(utcOffset)}
            </span>
          </div>
          <div className="truncate text-[11px] text-stone-500">
            {locale === "zh" ? preset.taglineZh : preset.taglineEn}
          </div>
        </div>
        <button
          type="button"
          onClick={() => onFocusCity(city.id)}
          className="inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-full border border-stone-900/10 bg-white px-2.5 py-1 text-xs font-medium text-stone-700 transition-colors hover:bg-stone-900 hover:text-white"
          title={locale === "zh" ? "进入全屏沉浸视图" : "Focus fullscreen"}
        >
          <Maximize2 className="h-3 w-3" />
          <span>{locale === "zh" ? "聚焦" : "Focus"}</span>
        </button>
      </div>

      <div className="w-full max-w-[400px]">
        <PixelWeather
          location={locale === "zh" ? city.nameZh : city.nameEn}
          scene={city.scene}
          hourly={hourly}
          unit={unit}
          sunrise={sunrise}
          sunset={sunset}
          latitude={city.lat}
          date={today}
          defaultHour={defaultHour}
          clock={clock}
          locale={locale}
          ground={false}
          idleAnimation={false}
          loading={isLoading}
          onRetry={handleRetry}
        />
      </div>

      <div className="mt-3 flex w-full items-center justify-between px-1 text-[11px] text-stone-500 tabular-nums">
        <span className="inline-flex items-center gap-2">
          <span className="inline-flex items-center gap-0.5">
            <Sunrise className="h-3 w-3" />
            {extractHHMM(sunrise)}
          </span>
          <span className="inline-flex items-center gap-0.5">
            <Sunset className="h-3 w-3" />
            {extractHHMM(sunset)}
          </span>
        </span>
        <span className="inline-flex items-center gap-1">
          <Sun className="h-3 w-3" />
          {locale === "zh" ? `正午 ${noonAlt}°` : `Noon ${noonAlt}°`}
        </span>
      </div>
    </article>
  )
})

export function CityGallery({
  cities,
  forecasts,
  loadingMap,
  demoId,
  activeDemo,
  unit,
  clock,
  locale,
  today,
  onFocusCity,
  onRetryCity,
}: CityGalleryProps) {
  const isLive = demoId === "live"
  const doy = dayOfYearOf(today)

  return (
    <section className="mx-auto w-full max-w-[1440px] px-4 pt-32 pb-16 sm:px-6 lg:px-8">
      <div className="mb-6 flex flex-wrap items-baseline justify-between gap-2 px-1">
        <div>
          <h1 className="text-lg font-medium tracking-tight text-stone-800 sm:text-xl">
            {locale === "zh" ? "世界像素天气画廊" : "World Pixel Weather Gallery"}
          </h1>
          <p className="mt-0.5 text-xs text-stone-500">
            {locale === "zh"
              ? "每座城市独立呈现真实单机位地标、当地实时时区与纬度太阳高度角，可直接拖拽任意卡片体验全天光影"
              : "Each card renders a real single-vantage landmark with its local timezone and true latitude solar altitude"}
          </p>
        </div>
        <span className="text-xs text-stone-500 tabular-nums">
          {cities.length} {locale === "zh" ? "座城市" : "cities"}
        </span>
      </div>

      <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {cities.map((city) => {
          const fc = forecasts[city.id]
          const isLoading = isLive && !!loadingMap[city.id] && !fc
          return (
            <CityGalleryCard
              key={`${city.id}-${demoId}`}
              city={city}
              fc={fc}
              isLoading={isLoading}
              demoId={demoId}
              activeDemo={activeDemo}
              unit={unit}
              clock={clock}
              locale={locale}
              today={today}
              doy={doy}
              onFocusCity={onFocusCity}
              onRetryCity={onRetryCity}
            />
          )
        })}
      </div>
    </section>
  )
}
