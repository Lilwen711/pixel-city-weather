import type { PixelWeatherHour } from "../engine/core"
import type { SceneId } from "../engine/scenes"

export interface CityConfig {
  id: string
  nameZh: string
  nameEn: string
  lat: number
  lon: number
  scene: SceneId
  utcOffsetSeconds: number
  region?: "cn" | "intl"
  custom?: boolean
}

/**
 * 20 curated Chinese single-vantage cities (北上广深 + 香港 + 15 新一线).
 * International scenes remain in `src/engine/scenes/` for upcoming roadmap releases.
 */
export const DEFAULT_CITIES: CityConfig[] = [
  // --- 中国超一线 & 一线 / 新一线 (20 城) ---
  { id: "beijing", nameZh: "北京", nameEn: "Beijing", lat: 39.9289, lon: 116.3883, scene: "beijing", utcOffsetSeconds: 28800, region: "cn" },
  { id: "shanghai", nameZh: "上海", nameEn: "Shanghai", lat: 31.2304, lon: 121.4737, scene: "shanghai", utcOffsetSeconds: 28800, region: "cn" },
  { id: "shenzhen", nameZh: "深圳", nameEn: "Shenzhen", lat: 22.5431, lon: 114.0579, scene: "shenzhen", utcOffsetSeconds: 28800, region: "cn" },
  { id: "guangzhou", nameZh: "广州", nameEn: "Guangzhou", lat: 23.1167, lon: 113.3245, scene: "guangzhou", utcOffsetSeconds: 28800, region: "cn" },
  { id: "hongkong", nameZh: "香港", nameEn: "Hong Kong", lat: 22.2932, lon: 114.1741, scene: "hongkong", utcOffsetSeconds: 28800, region: "cn" },
  { id: "chengdu", nameZh: "成都", nameEn: "Chengdu", lat: 30.648, lon: 104.088, scene: "chengdu", utcOffsetSeconds: 28800, region: "cn" },
  { id: "hangzhou", nameZh: "杭州", nameEn: "Hangzhou", lat: 30.2429, lon: 120.1489, scene: "hangzhou", utcOffsetSeconds: 28800, region: "cn" },
  { id: "chongqing", nameZh: "重庆", nameEn: "Chongqing", lat: 29.566, lon: 106.578, scene: "chongqing", utcOffsetSeconds: 28800, region: "cn" },
  { id: "wuhan", nameZh: "武汉", nameEn: "Wuhan", lat: 30.545, lon: 114.302, scene: "wuhan", utcOffsetSeconds: 28800, region: "cn" },
  { id: "suzhou", nameZh: "苏州", nameEn: "Suzhou", lat: 31.318, lon: 120.681, scene: "suzhou", utcOffsetSeconds: 28800, region: "cn" },
  { id: "xian", nameZh: "西安", nameEn: "Xi'an", lat: 34.218, lon: 108.964, scene: "xian", utcOffsetSeconds: 28800, region: "cn" },
  { id: "nanjing", nameZh: "南京", nameEn: "Nanjing", lat: 32.069, lon: 118.796, scene: "nanjing", utcOffsetSeconds: 28800, region: "cn" },
  { id: "changsha", nameZh: "长沙", nameEn: "Changsha", lat: 28.191, lon: 112.968, scene: "changsha", utcOffsetSeconds: 28800, region: "cn" },
  { id: "zhengzhou", nameZh: "郑州", nameEn: "Zhengzhou", lat: 34.773, lon: 113.729, scene: "zhengzhou", utcOffsetSeconds: 28800, region: "cn" },
  { id: "tianjin", nameZh: "天津", nameEn: "Tianjin", lat: 39.153, lon: 117.185, scene: "tianjin", utcOffsetSeconds: 28800, region: "cn" },
  { id: "hefei", nameZh: "合肥", nameEn: "Hefei", lat: 31.816, lon: 117.218, scene: "hefei", utcOffsetSeconds: 28800, region: "cn" },
  { id: "qingdao", nameZh: "青岛", nameEn: "Qingdao", lat: 36.061, lon: 120.318, scene: "qingdao", utcOffsetSeconds: 28800, region: "cn" },
  { id: "dongguan", nameZh: "东莞", nameEn: "Dongguan", lat: 23.014, lon: 113.758, scene: "dongguan", utcOffsetSeconds: 28800, region: "cn" },
  { id: "ningbo", nameZh: "宁波", nameEn: "Ningbo", lat: 29.878, lon: 121.56, scene: "ningbo", utcOffsetSeconds: 28800, region: "cn" },
  { id: "foshan", nameZh: "佛山", nameEn: "Foshan", lat: 23.058, lon: 113.15, scene: "foshan", utcOffsetSeconds: 28800, region: "cn" },
]

/**
 * 7 curated international classic scenes (enabled on Web build; desktop stays China-only for now).
 */
export const INTL_CITIES: CityConfig[] = [
  { id: "tokyo", nameZh: "东京", nameEn: "Tokyo", lat: 35.6762, lon: 139.6503, scene: "tokyo", utcOffsetSeconds: 32400, region: "intl" },
  { id: "kyoto", nameZh: "京都", nameEn: "Kyoto", lat: 35.0116, lon: 135.7681, scene: "kyoto", utcOffsetSeconds: 32400, region: "intl" },
  { id: "newyork", nameZh: "纽约", nameEn: "New York", lat: 40.7128, lon: -74.006, scene: "newyork", utcOffsetSeconds: -18000, region: "intl" },
  { id: "paris", nameZh: "巴黎", nameEn: "Paris", lat: 48.8566, lon: 2.3522, scene: "paris", utcOffsetSeconds: 3600, region: "intl" },
  { id: "sydney", nameZh: "悉尼", nameEn: "Sydney", lat: -33.8688, lon: 151.2093, scene: "sydney", utcOffsetSeconds: 36000, region: "intl" },
  { id: "reykjavik", nameZh: "雷克雅未克", nameEn: "Reykjavik", lat: 64.1466, lon: -21.9426, scene: "reykjavik", utcOffsetSeconds: 0, region: "intl" },
  { id: "highland", nameZh: "苏格兰高地", nameEn: "Scottish Highlands", lat: 57.1497, lon: -5.4426, scene: "highland", utcOffsetSeconds: 0, region: "intl" },
]

/** Full 27-city catalog (20 China + 7 International) for the Web edition. */
export const WEB_DEFAULT_CITIES: CityConfig[] = [...DEFAULT_CITIES, ...INTL_CITIES]

export type DemoModeId = "live" | "sunny" | "rain-storm" | "snow" | "fog" | "wind"

export interface WeatherDemoPreset {
  id: DemoModeId
  labelZh: string
  labelEn: string
  defaultHour: number
  sunrise: string
  sunset: string
  hourly: PixelWeatherHour[]
}

export const WEATHER_DEMOS: WeatherDemoPreset[] = [
  {
    id: "live",
    labelZh: "实时天气",
    labelEn: "Live",
    defaultHour: 14,
    sunrise: "06:58",
    sunset: "17:46",
    hourly: [],
  },
  {
    id: "sunny",
    labelZh: "晴朗全天",
    labelEn: "Clear Day",
    defaultHour: 17,
    sunrise: "06:18",
    sunset: "18:52",
    hourly: [
      { temp: 16 },
      { temp: 15 },
      { temp: 15 },
      { temp: 14 },
      { temp: 14 },
      { temp: 15, condition: "fog", intensity: 0.35 },
      { temp: 16, condition: "fog", intensity: 0.4 },
      { temp: 18, condition: "clear" },
      { temp: 20, condition: "clear" },
      { temp: 22, condition: "partly-cloudy", intensity: 0.5 },
      { temp: 24, condition: "clear" },
      { temp: 25, condition: "clear" },
      { temp: 26, condition: "clear" },
      { temp: 26, condition: "partly-cloudy", intensity: 0.4 },
      { temp: 26, condition: "clear" },
      { temp: 25, condition: "clear" },
      { temp: 24, condition: "clear" },
      { temp: 23, condition: "clear" },
      { temp: 21, condition: "clear" },
      { temp: 20, condition: "clear" },
      { temp: 19, condition: "clear" },
      { temp: 18, condition: "clear" },
      { temp: 17, condition: "clear" },
      { temp: 17, condition: "clear" },
      { temp: 16, condition: "clear" },
    ],
  },
  {
    id: "rain-storm",
    labelZh: "午后雷暴",
    labelEn: "Storm",
    defaultHour: 15,
    sunrise: "06:05",
    sunset: "19:02",
    hourly: [
      { temp: 22 },
      { temp: 22 },
      { temp: 21 },
      { temp: 21 },
      { temp: 21 },
      { temp: 22 },
      { temp: 23, condition: "fog", intensity: 0.45 },
      { temp: 24, condition: "clear" },
      { temp: 25, condition: "clear" },
      { temp: 27, condition: "partly-cloudy", intensity: 0.6 },
      { temp: 28, condition: "partly-cloudy", intensity: 0.8 },
      { temp: 29, condition: "cloudy", intensity: 0.7 },
      { temp: 29, condition: "cloudy", intensity: 0.95 },
      { temp: 27, condition: "rain", intensity: 0.45 },
      { temp: 25, condition: "rain", intensity: 0.85 },
      { temp: 23, condition: "storm", intensity: 1 },
      { temp: 23, condition: "storm", intensity: 0.95 },
      { temp: 24, condition: "rain", intensity: 0.4 },
      { temp: 25, condition: "partly-cloudy", intensity: 0.45 },
      { temp: 24, condition: "clear" },
      { temp: 23, condition: "clear" },
      { temp: 23, condition: "clear" },
      { temp: 22, condition: "clear" },
      { temp: 22, condition: "clear" },
      { temp: 22, condition: "clear" },
    ],
  },
  {
    id: "snow",
    labelZh: "幻境飘雪",
    labelEn: "Snow",
    defaultHour: 13,
    sunrise: "07:02",
    sunset: "17:42",
    hourly: [
      { temp: -1, condition: "clear" },
      { temp: -2, condition: "clear" },
      { temp: -2, condition: "cloudy", intensity: 0.6 },
      { temp: -2, condition: "snow", intensity: 0.4 },
      { temp: -2, condition: "snow", intensity: 0.55 },
      { temp: -1, condition: "snow", intensity: 0.7 },
      { temp: -1, condition: "snow", intensity: 0.6 },
      { temp: 0, condition: "snow", intensity: 0.45 },
      { temp: 0, condition: "cloudy", intensity: 0.7 },
      { temp: 1, condition: "partly-cloudy", intensity: 0.5 },
      { temp: 1, condition: "cloudy", intensity: 0.8 },
      { temp: 0, condition: "snow", intensity: 0.65 },
      { temp: 0, condition: "snow", intensity: 0.85 },
      { temp: -1, condition: "snow", intensity: 1 },
      { temp: -1, condition: "snow", intensity: 0.9 },
      { temp: -1, condition: "snow", intensity: 0.55 },
      { temp: -2, condition: "cloudy", intensity: 0.6 },
      { temp: -2, condition: "clear" },
      { temp: -3, condition: "clear" },
      { temp: -3, condition: "clear" },
      { temp: -4, condition: "clear" },
      { temp: -4, condition: "clear" },
      { temp: -4, condition: "clear" },
      { temp: -5, condition: "clear" },
      { temp: -5, condition: "clear" },
    ],
  },
  {
    id: "fog",
    labelZh: "晨雾弥漫",
    labelEn: "Morning Mist",
    defaultHour: 9,
    sunrise: "06:42",
    sunset: "18:10",
    hourly: [
      { temp: 13, condition: "fog", intensity: 0.6 },
      { temp: 12, condition: "fog", intensity: 0.7 },
      { temp: 12, condition: "fog", intensity: 0.8 },
      { temp: 12, condition: "fog", intensity: 0.85 },
      { temp: 12, condition: "fog", intensity: 0.9 },
      { temp: 12, condition: "fog", intensity: 0.95 },
      { temp: 13, condition: "fog", intensity: 1 },
      { temp: 14, condition: "fog", intensity: 0.95 },
      { temp: 15, condition: "fog", intensity: 0.9 },
      { temp: 16, condition: "fog", intensity: 0.85 },
      { temp: 17, condition: "fog", intensity: 0.75 },
      { temp: 18, condition: "fog", intensity: 0.55 },
      { temp: 19, condition: "partly-cloudy", intensity: 0.5 },
      { temp: 20, condition: "clear" },
      { temp: 20, condition: "clear" },
      { temp: 19, condition: "clear" },
      { temp: 18, condition: "clear" },
      { temp: 17, condition: "clear" },
      { temp: 16, condition: "clear" },
      { temp: 15, condition: "fog", intensity: 0.35 },
      { temp: 14, condition: "fog", intensity: 0.5 },
      { temp: 14, condition: "fog", intensity: 0.55 },
      { temp: 13, condition: "fog", intensity: 0.6 },
      { temp: 13, condition: "fog", intensity: 0.65 },
      { temp: 13, condition: "fog", intensity: 0.65 },
    ],
  },
  {
    id: "wind",
    labelZh: "大风呼啸",
    labelEn: "Windy",
    defaultHour: 16,
    sunrise: "06:24",
    sunset: "18:35",
    hourly: Array.from({ length: 25 }, (_, i) => ({
      temp: Math.round(18 + Math.sin(((i - 6) / 24) * Math.PI * 2) * 4),
      condition: i >= 8 && i <= 20 ? "wind" : "partly-cloudy",
      intensity: i >= 12 && i <= 18 ? 1 : 0.75,
    })),
  },
]

/** Finds the closest curated city in the given pool and great-circle distance in km. */
function findNearestInPool(
  lat: number,
  lon: number,
  pool: CityConfig[],
): { city: CityConfig; distanceKm: number } {
  const toRad = (deg: number) => (deg * Math.PI) / 180
  let best = pool[0]!
  let bestKm = Number.POSITIVE_INFINITY
  for (const c of pool) {
    const dLat = toRad(c.lat - lat)
    const dLon = toRad(c.lon - lon)
    const a =
      Math.sin(dLat / 2) ** 2 +
      Math.cos(toRad(lat)) * Math.cos(toRad(c.lat)) * Math.sin(dLon / 2) ** 2
    const km = 6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))
    if (km < bestKm) {
      bestKm = km
      best = c
    }
  }
  return { city: best, distanceKm: bestKm }
}

/** Finds the closest curated Chinese city and great-circle distance in km. */
export function findNearestChinaCity(lat: number, lon: number): { city: CityConfig; distanceKm: number } {
  return findNearestInPool(lat, lon, DEFAULT_CITIES)
}

/** Finds the closest city in a given pool (e.g. full 27-city catalog on Web). */
export function findNearestCity(
  lat: number,
  lon: number,
  pool: CityConfig[] = WEB_DEFAULT_CITIES,
): { city: CityConfig; distanceKm: number } {
  return findNearestInPool(lat, lon, pool.length ? pool : WEB_DEFAULT_CITIES)
}

/** Matches a searched coordinate to the closest curated landmark scene (optionally including intl scenes on Web). */
export function guessSceneForCoord(lat: number, lon: number, includeIntl = false): SceneId {
  return findNearestInPool(lat, lon, includeIntl ? WEB_DEFAULT_CITIES : DEFAULT_CITIES).city.scene
}
