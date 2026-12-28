import * as React from "react"
import { type CityConfig, guessSceneForCoord } from "../data/cities"
import type { Locale } from "../engine/core"
import { type GeocodingResult, searchGlobalCities } from "../services/weather"
import type { PixelWeatherTheme } from "./PixelWeather"
import {
  PixelCloseIcon,
  PixelLocateIcon,
  PixelPinIcon,
  PixelPlusIcon,
  PixelSearchIcon,
  PixelSpinnerIcon,
} from "./PixelIcons"

const DEFAULT_PALETTE: PixelWeatherTheme = {
  groundLightness: 0.78,
  inkDark: "rgb(16 57 76)",
  inkMid: "rgb(21 118 168)",
  inkLight: "rgb(255 246 218)",
  ground: "rgb(235 226 192)",
}

interface CitySearchModalProps {
  open: boolean
  locale: Locale
  cities: CityConfig[]
  activeCity: CityConfig
  palette?: PixelWeatherTheme
  onlyChina?: boolean
  locating?: boolean
  onClose: () => void
  onSelectCity: (city: CityConfig) => void
  onAddCity: (city: CityConfig) => void
  onLocateMe?: () => void
}

export function CitySearchModal({
  open,
  locale,
  cities,
  activeCity,
  palette = DEFAULT_PALETTE,
  onlyChina = true,
  locating = false,
  onClose,
  onSelectCity,
  onAddCity,
  onLocateMe,
}: CitySearchModalProps) {
  const [query, setQuery] = React.useState("")
  const [results, setResults] = React.useState<GeocodingResult[]>([])
  const [searching, setSearching] = React.useState(false)
  const [err, setErr] = React.useState<string | null>(null)
  const inputRef = React.useRef<HTMLInputElement>(null)

  React.useEffect(() => {
    if (!open) return
    setQuery("")
    setResults([])
    setErr(null)
    const id = window.setTimeout(() => inputRef.current?.focus(), 40)
    return () => window.clearTimeout(id)
  }, [open])

  React.useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose()
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [open, onClose])

  React.useEffect(() => {
    if (!open) return
    const q = query.trim()
    if (!q) {
      setResults([])
      setSearching(false)
      setErr(null)
      return
    }
    const ctrl = new AbortController()
    const timer = window.setTimeout(async () => {
      setSearching(true)
      setErr(null)
      try {
        const list = await searchGlobalCities(q, locale, ctrl.signal, onlyChina)
        setResults(list)
      } catch (e) {
        if ((e as Error).name !== "AbortError") {
          setErr(locale === "zh" ? "搜索失败，请稍后重试" : "Search failed, please try again")
        }
      } finally {
        setSearching(false)
      }
    }, 260)

    return () => {
      window.clearTimeout(timer)
      ctrl.abort()
    }
  }, [query, locale, open, onlyChina])

  if (!open) return null

  const handleSelectResult = (r: GeocodingResult) => {
    const existing = cities.find(
      (c) =>
        c.nameZh === r.name ||
        c.nameEn.toLowerCase() === r.name.toLowerCase() ||
        Math.hypot(c.lat - r.latitude, c.lon - r.longitude) < 0.15,
    )
    if (existing) {
      onSelectCity(existing)
      onClose()
      return
    }
    const isChina = r.countryCode ? ["CN", "HK", "MO", "TW"].includes(r.countryCode) : onlyChina
    const scene = guessSceneForCoord(r.latitude, r.longitude, !onlyChina)
    const next: CityConfig = {
      id: `custom-${r.id}`,
      nameZh: r.name,
      nameEn: r.name,
      lat: r.latitude,
      lon: r.longitude,
      scene,
      utcOffsetSeconds: isChina ? 28800 : 0,
      region: isChina ? "cn" : "intl",
      custom: true,
    }
    onAddCity(next)
    onClose()
  }

  const vars = {
    "--pm-bg": palette.inkDark,
    "--pm-mid": palette.inkMid,
    "--pm-ink": palette.inkLight,
  } as React.CSSProperties

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/48 p-2 sm:p-3"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <div
        style={vars}
        className="pixel-font pixel-panel flex max-h-[94vh] w-full max-w-md flex-col overflow-hidden"
      >
        {/* Header & Search input */}
        <div className="flex shrink-0 items-center gap-2 px-2.5 py-2 sm:px-3.5 sm:py-2.5">
          <PixelSearchIcon size={13} className="shrink-0 opacity-75" />
          <input
            ref={inputRef}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={
              locale === "zh"
                ? onlyChina
                  ? "搜索中国城市…"
                  : "搜索全球城市…"
                : onlyChina
                  ? "Search Chinese cities..."
                  : "Search cities worldwide..."
            }
            className="w-full min-w-0 bg-transparent text-[12px] tracking-[0.02em] outline-none placeholder:opacity-45 sm:text-[13px]"
            style={{ color: "var(--pm-ink)" }}
          />
          {searching && <PixelSpinnerIcon size={13} className="shrink-0 opacity-75" />}
          {onLocateMe && (
            <button
              type="button"
              onClick={onLocateMe}
              disabled={locating}
              className="pixel-chip cursor-pointer p-1 disabled:opacity-45"
              title={locale === "zh" ? "定位当前所在城市" : "Locate my current city"}
            >
              {locating ? <PixelSpinnerIcon size={13} /> : <PixelLocateIcon size={13} />}
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            className="pixel-chip cursor-pointer p-1"
            aria-label={locale === "zh" ? "关闭" : "Close"}
          >
            <PixelCloseIcon size={11} />
          </button>
        </div>

        <div className="pixel-divider mx-2" />

        {/* Body: Search results OR Curated Chinese city selector */}
        <div className="pixel-scrollbar flex-1 overflow-y-auto px-2.5 py-2 sm:px-3 sm:py-2.5">
          {query.trim() ? (
            <>
              {err && (
                <div className="px-3 py-4 text-center text-[12px] text-[#ff9c9c]">{err}</div>
              )}
              {!err && !searching && results.length === 0 && (
                <div className="px-3 py-6 text-center text-[12px] opacity-60">
                  {locale === "zh"
                    ? onlyChina
                      ? "未找到匹配的中国城市，换个关键词试试"
                      : "未找到匹配城市，换个关键词试试"
                    : onlyChina
                      ? "No matching Chinese cities found"
                      : "No matching cities found"}
                </div>
              )}
              <div className="flex flex-col gap-1">
                {results.map((r) => (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() => handleSelectResult(r)}
                    className="pixel-btn-row flex w-full cursor-pointer items-center justify-between px-2 py-1.5 text-left"
                  >
                    <div className="flex min-w-0 items-center gap-2">
                      <PixelPinIcon size={12} className="shrink-0 opacity-85" />
                      <div className="min-w-0">
                        <div className="truncate text-[13px] tracking-[0.02em]">{r.name}</div>
                        <div className="truncate text-[11px] opacity-60">
                          {[r.admin1, r.country].filter(Boolean).join(" · ")}
                        </div>
                      </div>
                    </div>
                    <span
                      className="inline-flex shrink-0 items-center gap-1 rounded-[2px] px-2 py-0.5 text-[11px]"
                      style={{
                        border: "1px solid color-mix(in srgb, var(--pm-ink) 35%, transparent)",
                      }}
                    >
                      <PixelPlusIcon size={9} />
                      {locale === "zh" ? "切换" : "Switch"}
                    </span>
                  </button>
                ))}
              </div>
            </>
          ) : (
            <div>
              <div className="mb-2 flex items-center justify-between px-0.5 text-[11px] opacity-65">
                <span className="flex items-center gap-1.5">
                  <span
                    className="inline-block h-1.5 w-1.5"
                    style={{ backgroundColor: "var(--pm-ink)" }}
                  />
                  {locale === "zh" ? "切换城市" : "Switch City"}
                </span>
                <span className="tabular-nums opacity-80">
                  {cities.length} {locale === "zh" ? "城" : "cities"}
                </span>
              </div>
              <div className="grid grid-cols-2 gap-1.5 min-[280px]:grid-cols-3 min-[360px]:grid-cols-4">
                {cities.map((c) => {
                  const selected = c.id === activeCity.id
                  return (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => {
                        onSelectCity(c)
                        onClose()
                      }}
                      className={`pixel-chip cursor-pointer truncate px-1.5 py-1.5 text-center text-[12px] leading-none tracking-[0.02em] ${
                        selected ? "pixel-chip-active" : ""
                      }`}
                      style={
                        selected
                          ? { border: "1px solid var(--pm-ink)" }
                          : {
                              backgroundColor: "rgba(0,0,0,0.22)",
                              border: "1px solid color-mix(in srgb, var(--pm-ink) 20%, transparent)",
                            }
                      }
                    >
                      {locale === "zh" ? c.nameZh : c.nameEn}
                    </button>
                  )
                })}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
