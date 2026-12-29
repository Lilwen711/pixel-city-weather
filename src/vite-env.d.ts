/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** Weather provider: "open-meteo" (default, zero-config), "demo" (offline demo), or "qweather" (QWeather / 和风天气 with auto fallback). */
  readonly VITE_WEATHER_PROVIDER?: string
  /** QWeather dedicated API host (e.g. https://xxxx.re.qweatherapi.com) or your own reverse proxy base URL. */
  readonly VITE_QWEATHER_HOST?: string
  /** QWeather API key (optional if your reverse proxy injects X-QW-Api-Key server-side). */
  readonly VITE_QWEATHER_KEY?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
