import * as React from "react"
import { startWindowDrag } from "../lib/windowDrag"
import { PixelMoreIcon } from "./PixelIcons"
import {
  CH,
  type Clock,
  CW,
  conditionLabel,
  createDay,
  DEGREE,
  DEGREE_W,
  DIGIT_H,
  DIGIT_W,
  DIGITS,
  harmonizeFgInk,
  harmonizeSpotInk,
  hourLabel,
  K,
  type Locale,
  nightAt,
  type PixelWeatherCondition,
  type PixelWeatherDay,
  type PixelWeatherHour,
  paletteAt,
  type RGB,
  SH,
  sampleCycleHex,
  screen,
  UNIT_C,
  UNIT_F,
  UNIT_H,
  UNIT_W,
} from "../engine/core"
import { clamp, createFrameLoop, lerp, useFrameLoop, useReducedMotion } from "../engine/micro"
import { createScene } from "../engine/renderer"
import type { SceneId } from "../engine/scenes"
import { drawMorphingThumb, resolveThumbKind, type ThumbKind } from "../engine/thumb"

export interface PixelWeatherTheme {
  groundLightness: number
  inkDark: string
  inkMid: string
  inkLight: string
  ground: string
}

export interface PixelWeatherProps extends Omit<React.ComponentProps<"div">, "children"> {
  location: string
  scene?: SceneId
  hourly?: PixelWeatherHour[]
  unit?: "C" | "F"
  sunrise?: string
  sunset?: string
  /** City latitude in degrees (-90..+90) for true solar & lunar altitude trajectories. */
  latitude?: number
  /** Reference date for solar declination and real lunar phase (defaults to today). */
  date?: Date | string
  defaultHour?: number
  hour?: number
  onHourChange?: (hour: number) => void
  clock?: Clock
  locale?: Locale
  ground?: boolean
  /** Render pixel-dithered outer drop shadow around the card when `ground` is false (default true; false for crisp transparent widgets). */
  outerShadow?: boolean
  /** Mark the upper pixel scene area as a desktop window drag region (Tauri). */
  dragWindowRegion?: boolean
  /** Enable 4+1 Risograph landmark spot color (true by default; set false for pure 4-ink archive mode). */
  spotInk?: boolean
  /** Keep continuous ambient animation running when idle (true by default; false sleeps until hover/drag in gallery views). */
  idleAnimation?: boolean
  /** Aggressive power-saving mode: pauses ambient frames when pointer is away & window unfocused. */
  powerSaver?: boolean
  /** Desktop window hidden to tray: freezes rendering completely (0% background GPU/CPU). */
  windowHidden?: boolean
  /** Compact one-line glanceable metrics below condition (e.g. "12°/22° · 湿度45%"). */
  summaryText?: string
  /** Extended hover tooltip for glanceable metrics (feels-like, wind, tomorrow). */
  summaryTitle?: string
  /** Card opacity for wallpaper blending (0.65..1, default 1). */
  cardOpacity?: number
  /** Subtle dual-hairline border polish for transparent desktop widgets (default false). */
  widgetEdge?: boolean
  /** Optional subtle hover-revealed menu trigger button callback for desktop discoverability. */
  onMenuClick?: (e: React.MouseEvent<HTMLButtonElement>) => void
  /** Header layout variant for top-left city & condition alignment. */
  headerLayout?: "left" | "inline" | "center"
  /** Current real-time local hour of the city; when set, timeline auto-resets here after idle timeout. */
  liveHour?: number
  /** Seconds of timeline inactivity before smoothly returning to `liveHour` (default 3, <=0 disables). */
  autoResetSeconds?: number
  loading?: boolean
  error?: string
  onRetry?: () => void
  onUseDemo?: () => void
  onLocationClick?: () => void
  onUnitToggle?: () => void
  onThemeChange?: (theme: PixelWeatherTheme) => void
}

const TICK0 = 10 * K
const PITCH = 5 * K
const BAR = 3 * K
const TICK_BASE = 132 * K + 1
const THUMB_Y = 124 * K
const NUM_X = Math.round(89.5 * K)
const NUM_Y = 8 * K
const NUM_STEP = Math.round(12.5 * K)
const NUM_ROLL = 28 * K
const DROP = K
const FEATHER = 5 * K
const REACH = 11 * K
const hourToCell = (h: number) => TICK0 + BAR / 2 + h * PITCH

const AXIS = [0, 6, 12, 18]
const LOADING: PixelWeatherHour[] = Array.from({ length: 24 }, () => ({
  temp: 0,
  condition: "fog",
  intensity: 0.9,
}))

const pack = ([r, g, b]: RGB, alpha = 255) => ((alpha << 24) | (b << 16) | (g << 8) | r) >>> 0
const css = (c: RGB | undefined) => (c ? `rgb(${c.join(" ")})` : "")

function cn(...parts: Array<string | false | null | undefined>) {
  return parts.filter(Boolean).join(" ")
}

function spring(x: number, v: number, to: number, dt: number, k: number, c: number) {
  const speed = v + (-k * (x - to) - c * v) * dt
  return [x + speed * dt, speed] as const
}

/** Integer-upscale then smooth-downscale pipeline so every pixel cell has uniform width at any DPR. */
function createPrint(out: HTMLCanvasElement, skipIntermediate = false) {
  const cells = document.createElement("canvas")
  const between = skipIntermediate ? null : document.createElement("canvas")
  const ctx = cells.getContext("2d")
  const outCtx = out.getContext("2d")
  const midCtx = between?.getContext("2d") ?? null
  let image: ImageData | null = null
  let px = new Uint32Array(0)
  return {
    size(w: number, h: number) {
      if (!image || image.width !== w || image.height !== h) {
        cells.width = w
        cells.height = h
        image = new ImageData(w, h)
        px = new Uint32Array(image.data.buffer)
      }
      return px
    },
    show(scale: number) {
      if (!image || !ctx || !outCtx) return
      ctx.putImageData(image, 0, 0)
      const w = Math.max(1, Math.round(image.width * scale))
      const h = Math.max(1, Math.round(image.height * scale))
      if (out.width !== w || out.height !== h) {
        out.width = w
        out.height = h
      }
      const nearInt = scale >= 1 && Math.abs(scale - Math.round(scale)) <= 0.03
      const whole = Math.max(2, Math.ceil(scale - 0.01))
      let from = cells
      if (between && midCtx && !nearInt) {
        const mw = image.width * whole
        const mh = image.height * whole
        if (between.width !== mw || between.height !== mh) {
          between.width = mw
          between.height = mh
        }
        midCtx.imageSmoothingEnabled = false
        midCtx.clearRect(0, 0, mw, mh)
        midCtx.drawImage(cells, 0, 0, mw, mh)
        from = between
      }
      outCtx.imageSmoothingEnabled = from === between
      if (outCtx.imageSmoothingEnabled) {
        outCtx.imageSmoothingQuality = "high"
      }
      outCtx.clearRect(0, 0, w, h)
      outCtx.drawImage(from, 0, 0, w, h)
    },
  }
}

function drawTemperature(idx: Uint8Array, value: number, unit: "C" | "F") {
  const v = Math.abs(value)
  const ones = v % 10
  const tens = Math.floor(v / 10) + clamp(ones - 9)
  const hundreds = Math.floor(v / 100) + clamp((v % 100) - 99)
  const below = Math.round(value) < 0

  const paint = (set: (i: number, ink: number) => void) => {
    const roll = (x0: number, pos: number, blank: boolean) => {
      const off = Math.round(pos * NUM_ROLL)
      for (let pass = 0; pass < 2; pass++) {
        const shift = pass ? 0 : DROP
        for (let y = 1 - FEATHER; y < DIGIT_H + FEATHER; y++) {
          const row = y + off - shift
          const n = Math.floor(row / NUM_ROLL)
          const gy = row - n * NUM_ROLL
          if (gy >= DIGIT_H || n < 0 || (blank && n === 0)) continue
          const digit = DIGITS[n % 10] as Uint8Array
          const edge =
            y < 0 ? (FEATHER + y) / FEATHER : y >= DIGIT_H ? (DIGIT_H + FEATHER - y) / FEATHER : 1
          for (let x = 0; x < DIGIT_W; x++) {
            if (!digit[gy * DIGIT_W + x]) continue
            const cx = x0 + x + shift
            const cy = NUM_Y + y
            if (edge === 1 || screen(cx, cy) <= edge * 0.8) set(cy * CW + cx, pass * 3)
          }
        }
      }
    }
    if (hundreds > 0) roll(NUM_X - NUM_STEP, hundreds, true)
    roll(NUM_X, tens, true)
    roll(NUM_X + NUM_STEP, ones, false)
    const stamp = (x0: number, y0: number, w: number, h: number, mask?: Uint8Array) => {
      for (let pass = 0; pass < 2; pass++)
        for (let i = 0; i < w * h; i++) {
          if (mask && !mask[i]) continue
          const shift = pass ? 0 : DROP
          set((y0 + Math.floor(i / w) + shift) * CW + x0 + (i % w) + shift, pass * 3)
        }
    }
    // Horizontal °C / °F aligned flush top-and-bottom inside [89.5*K .. 131*K]
    const degX = NUM_X + NUM_STEP + DIGIT_W + K
    const unitX = degX + DEGREE_W + K
    stamp(degX, NUM_Y, DEGREE_W, DEGREE_W, DEGREE)
    stamp(unitX, NUM_Y, UNIT_W, UNIT_H, unit === "F" ? UNIT_F : UNIT_C)
    if (below) {
      const lead = v >= 99.5 ? -1 : v >= 9.5 ? 0 : 1
      stamp(NUM_X + NUM_STEP * lead - 9 * K, NUM_Y + Math.round(10.5 * K), 7 * K, Math.round(2.5 * K))
    }
  }

  if (hundreds > 0 || below)
    paint((i, ink) => {
      if (ink === 0) return
      for (let y = -4; y <= 4; y++)
        for (let x = -4; x <= 4; x++)
          if (x * x + y * y < 18 && idx[i + y * CW + x] === 3) idx[i + y * CW + x] = 1
    })
  paint((i, ink) => {
    idx[i] = ink
  })
}

function drawStrip(
  idx: Uint8Array,
  day: PixelWeatherDay,
  h: number,
  {
    press,
    since,
    waiting,
    thumbFrom,
    thumbTo,
    thumbT,
  }: {
    press: number
    since: number
    waiting: boolean
    thumbFrom: ThumbKind
    thumbTo: ThumbKind
    thumbT: number
  },
) {
  const put = (x: number, y: number, k: number) => {
    if (x >= 0 && x < CW && y >= SH - 4 * K && y < CH) idx[y * CW + x] = k
  }
  const thumb = hourToCell(h)
  for (let i = 0; i < day.bars; i++) {
    const c = TICK0 + PITCH * i
    const dist = (c + BAR / 2 - thumb) / PITCH
    const far = Math.abs(dist)
    const swell = waiting ? 0 : Math.exp(-dist * dist * 0.42) * 2.2
    const rumble =
      since < 1100
        ? Math.sin(since / 46 - far * 1.5) * 2.6 * Math.exp(-since / 260) * Math.exp(-far * 0.13)
        : 0
    const duck = waiting ? 1 : clamp((far - 0.95) / 0.6)
    const tall = Math.round(Math.max(2, 2.6 + day.rise(i) + swell + rumble) * duck * K)
    const now = day.levels(i)
    const falls = !waiting && Math.max(now.rain, now.snow) > 0.3
    for (let j = 0; j < tall; j++)
      for (let k = 0; k < BAR; k++)
        if (!falls || ((j + k) & 1) === 0 || j === tall - 1)
          put(c + k, TICK_BASE - j, !waiting && i < h ? 2 : 1)
  }
  if (waiting) return

  drawMorphingThumb({
    cx: Math.round(thumb - 0.5),
    cy: THUMB_Y,
    press,
    from: thumbFrom,
    to: thumbTo,
    morphT: thumbT,
    put,
  })
}

const cq = (px: number, min?: number) => {
  const v = `${Math.round((px / 4.83) * 1000) / 1000}cqw`
  return min ? `max(${min}px, ${v})` : v
}

export function PixelWeather({
  location,
  scene = "shenzhen",
  hourly,
  unit = "C",
  sunrise,
  sunset,
  latitude,
  date,
  defaultHour = 14,
  hour,
  onHourChange,
  clock = 24,
  locale = "zh",
  ground = true,
  outerShadow = true,
  dragWindowRegion = false,
  spotInk = true,
  idleAnimation = true,
  powerSaver = false,
  windowHidden = false,
  summaryText,
  summaryTitle,
  cardOpacity = 1,
  widgetEdge = false,
  onMenuClick,
  headerLayout = "inline",
  liveHour,
  autoResetSeconds = 3,
  loading = false,
  error,
  onRetry,
  onUseDemo,
  onLocationClick,
  onUnitToggle,
  onThemeChange,
  className,
  style,
  ...props
}: PixelWeatherProps) {
  const reduced = useReducedMotion()
  const loopRef = useFrameLoop()
  const cardRef = React.useRef<HTMLDivElement>(null)
  const canvasRef = React.useRef<HTMLCanvasElement>(null)
  const groundRef = React.useRef<HTMLCanvasElement>(null)
  const sliderRef = React.useRef<HTMLDivElement>(null)
  const hourRef = React.useRef<HTMLDivElement>(null)
  const conditionRef = React.useRef<HTMLDivElement>(null)

  const emptyMessage = locale === "zh" ? "暂无该城市天气数据" : "No forecast for this place."
  const failed = error ?? (!loading && !hourly?.length ? emptyMessage : undefined)
  const waiting = loading || !!failed

  const dateKey =
    date instanceof Date ? date.toISOString().slice(0, 10) : typeof date === "string" ? date : ""
  const key = JSON.stringify([waiting ? 0 : hourly, sunrise, sunset, unit, latitude, dateKey])
  const day = React.useMemo(
    () => createDay((!waiting && hourly) || LOADING, { sunrise, sunset, unit, latitude, date }),
    [key],
  )

  const [first] = React.useState(() => {
    const h = clamp(Number.isFinite(hour ?? defaultHour) ? (hour ?? defaultHour) : 14, 0, 24)
    const P = paletteAt(day, Math.min(h, 23.999))
    return { h, inks: P.mix.map(css), ground: css((P.wave > 0.5 ? P.b : P.a)[4]) }
  })

  const live = React.useRef({
    key,
    scene,
    day,
    waiting,
    empty: !!failed,
    clock,
    locale,
    unit,
    reduced,
    ground,
    outerShadow,
    spotInk,
    idleAnimation,
    powerSaver,
    windowHidden,
    liveHour,
    autoResetSeconds,
    onHourChange,
    onThemeChange,
  })
  live.current = {
    key,
    scene,
    day,
    waiting,
    empty: !!failed,
    clock,
    locale,
    unit,
    reduced,
    ground,
    outerShadow,
    spotInk,
    idleAnimation,
    powerSaver,
    windowHidden,
    liveHour,
    autoResetSeconds,
    onHourChange,
    onThemeChange,
  }

  const [motion] = React.useState(() => {
    const initialThumb = resolveThumbKind(day, Math.min(first.h, 23.999))
    return {
      h: first.h,
      v: 0,
      target: first.h,
      mode: "rest" as "rest" | "drag" | "fling",
      press: 0,
      temp: Math.round(day.temp(first.h)),
      tempV: 0,
      told: Math.round(first.h),
      trail: [] as [number, number][],
      thumbFrom: initialThumb,
      thumbTo: initialThumb,
      thumbT: 1,
    }
  })

  const resetTimerRef = React.useRef<number | null>(null)

  const clearAutoReset = React.useCallback(() => {
    if (resetTimerRef.current !== null) {
      window.clearTimeout(resetTimerRef.current)
      resetTimerRef.current = null
    }
  }, [])

  const scheduleAutoReset = React.useCallback(() => {
    clearAutoReset()
    const { liveHour: lh, autoResetSeconds: secs } = live.current
    if (lh === undefined || !Number.isFinite(lh) || secs <= 0) return
    if (motion.mode === "drag") return
    if (Math.round(motion.target) === Math.round(lh)) return
    resetTimerRef.current = window.setTimeout(() => {
      resetTimerRef.current = null
      const cur = live.current
      if (motion.mode === "drag") return
      if (cur.liveHour === undefined || !Number.isFinite(cur.liveHour)) return
      const target = clamp(Math.round(cur.liveHour), 0, cur.day.last)
      if (Math.round(motion.target) === target) return
      motion.target = target
      motion.mode = "fling"
      if (target !== motion.told) {
        motion.told = target
        cur.onHourChange?.(target)
      }
      loopRef.current?.wake()
    }, secs * 1000)
  }, [clearAutoReset, motion, loopRef])

  React.useEffect(() => () => clearAutoReset(), [clearAutoReset])

  const travel = React.useCallback(
    (to: number, mode: "drag" | "fling", byHand: boolean) => {
      const { day: d, onHourChange: tell } = live.current
      motion.target = mode === "fling" ? clamp(Math.round(to), 0, d.last) : to
      motion.mode = mode
      const whole = clamp(Math.round(to), 0, d.last)
      if (byHand && whole !== motion.told) {
        motion.told = whole
        tell?.(whole)
      } else motion.told = whole
      if (mode === "drag") clearAutoReset()
      else if (byHand) scheduleAutoReset()
      loopRef.current?.wake()
    },
    [motion, loopRef, clearAutoReset, scheduleAutoReset],
  )

  const prevHourPropRef = React.useRef(hour)

  React.useEffect(() => {
    if (hour === undefined || !Number.isFinite(hour) || motion.mode === "drag") return
    const hourChanged = prevHourPropRef.current !== hour
    prevHourPropRef.current = hour
    if (Math.round(motion.target) !== Math.round(hour)) travel(hour, "fling", false)
    if (liveHour !== undefined && Math.round(hour) !== Math.round(liveHour)) {
      if (hourChanged || resetTimerRef.current === null) scheduleAutoReset()
    } else {
      clearAutoReset()
    }
  }, [hour, liveHour, motion, travel, scheduleAutoReset, clearAutoReset])

  React.useEffect(() => {
    if (motion.target > day.last && motion.mode !== "drag") travel(day.last, "fling", false)
  }, [day, motion, travel])

  React.useLayoutEffect(() => {
    const card = cardRef.current
    const root = card?.parentElement
    const canvas = canvasRef.current
    const groundCanvas = groundRef.current
    if (!card || !root || !canvas || !groundCanvas) return

    const sceneEngine = createScene(live.current.scene, () => {
      drawn = ""
      grounded = ""
      loopRef.current?.wake()
    })
    const print = createPrint(canvas)
    const floor = createPrint(groundCanvas, true)
    const box = { cell: 0, left: 0, top: 0, right: 0, bottom: 0 }
    const start = performance.now()
    let last = start
    let owed = 0
    let calm = start
    let struck = Number.NEGATIVE_INFINITY
    let hovered = false
    let frozenT = 0
    let frozenRainT = 0
    const front = new Uint8Array(CW * CH)
    let frontAt = ""
    let drawn = ""
    let grounded = ""
    let inked = ""
    let said = ""

    const measure = () => {
      if (card.clientWidth < 16) return
      const cell = card.clientWidth / CW
      box.cell = cell
      if (!cell) return
      const spill = live.current.ground
      const cells = (px: number) => Math.max(0, Math.ceil(px / cell)) + 1
      const edge = card.getBoundingClientRect()
      const fits = (px: number) => clamp(Math.floor(px / cell), 0, REACH)
      const page = document.documentElement.clientWidth
      box.left = spill ? cells(card.offsetLeft) : fits(edge.left)
      box.right = spill
        ? cells(root.clientWidth - card.offsetLeft - card.clientWidth)
        : fits(page - edge.right)
      box.top = spill ? cells(card.offsetTop) : REACH
      box.bottom = spill ? cells(root.clientHeight - card.offsetTop - card.clientHeight) : REACH
      const st = groundCanvas.style
      st.left = `${card.offsetLeft - box.left * cell}px`
      st.top = `${card.offsetTop - box.top * cell}px`
      st.width = `${(box.left + CW + box.right) * cell}px`
      st.height = `${(box.top + CH + box.bottom) * cell}px`
    }

    let winFocused = typeof document === "undefined" ? true : document.hasFocus()
    let needsMeasure = false
    let lastLabelX = Number.NaN

    const tick = (now: number): boolean | number => {
      if (live.current.windowHidden || (typeof document !== "undefined" && document.hidden)) {
        return false
      }
      if (needsMeasure) {
        needsMeasure = false
        measure()
        drawn = grounded = ""
      }
      const s = motion
      const {
        day: d,
        scene: scId,
        waiting: idle,
        clock: c,
        locale: loc,
        unit: u,
        reduced: still,
      } = live.current
      sceneEngine.setScene(scId)

      owed += Math.min(0.06, Math.max(0, now - last) / 1000)
      last = now
      const held = s.mode === "drag"
      const warm = () => Math.round(d.temp(clamp(s.h, 0, d.last)))
      if (still) {
        owed = 0
        s.h = clamp(s.target, 0, d.last)
        s.v = 0
        if (!held) s.mode = "rest"
        s.press = 0
        s.temp = warm()
        s.tempV = 0
        const kNow = resolveThumbKind(d, clamp(s.h, 0, 23.999))
        s.thumbFrom = s.thumbTo = kNow
        s.thumbT = 1
      }
      const DT = 1 / 240
      if (s.mode === "drag") {
        s.h = clamp(s.target, -0.35, d.last + 0.35)
        s.v = 0
      }
      for (; owed >= DT; owed -= DT) {
        if (s.mode === "fling") {
          ;[s.h, s.v] = spring(s.h, s.v, s.target, DT, 27, 8.1)
          if (Math.abs(s.h - s.target) < 0.006 && Math.abs(s.v) < 0.05) {
            s.h = s.target
            s.v = 0
            s.mode = "rest"
          }
        }
        s.press += ((held ? 1 : 0) - s.press) * Math.min(1, DT * 18)
        const to = warm()
        ;[s.temp, s.tempV] = spring(s.temp, s.tempV, to, DT, 210, 24)
        if (Math.abs(s.tempV) < 0.01 && Math.abs(s.temp - to) < 0.003) s.temp = to
        if (!idle) {
          const wantThumb = resolveThumbKind(d, clamp(s.h, 0, 23.999))
          if (wantThumb !== s.thumbTo) {
            if (s.thumbT > 0.35) s.thumbFrom = s.thumbTo
            s.thumbTo = wantThumb
            s.thumbT = 0
          }
          if (s.thumbT < 1) s.thumbT = Math.min(1, s.thumbT + DT / 0.28)
        }
      }
      if (s.press < 0.001) s.press = 0
      if (!box.cell) return false

      const h = clamp(s.h, 0, 23.999)
      const levels = d.levels(h)

      const engaged = hovered || s.mode !== "rest"
      const allowAmbient =
        !still &&
        !live.current.windowHidden &&
        (engaged || (live.current.idleAnimation && !live.current.powerSaver))
      if (!allowAmbient || idle || levels.bolt < 0.8 || levels.rain <= 0.5 || Math.abs(s.v) > 1.5) {
        calm = now
      } else if (now - calm > 380 && now - struck > 4600) {
        struck = now
      }
      const since = now - struck
      const invert = since < 85 || (since >= 150 && since < 270)
      const flash = since < 270 ? 0.9 : Math.max(0, 0.9 * Math.exp((270 - since) / 190) - 0.02)
      const isTransitioning =
        s.mode !== "rest" || s.press > 0 || s.temp !== warm() || s.thumbT < 1 || since < 1100

      const seconds = still ? 0 : (now - start) / 1000
      if (allowAmbient) {
        // High-refresh smoothness (24fps scene / 60fps precipitation) when engaged or focused;
        // automatically throttles down to 8fps when unfocused & unhovered to save GPU/battery.
        const activeFps = engaged || winFocused ? 24 : 8
        const rainFps = engaged || winFocused ? 60 : 12
        frozenT = Math.floor(seconds * activeFps + 0.001) / activeFps
        frozenRainT = levels.rain > 0.02 ? Math.floor(seconds * rainFps + 0.001) / rainFps : 0
      }
      const t = still ? 0 : frozenT
      const rainT = still ? 0 : levels.rain > 0.02 ? frozenRainT : 0
      const dpr = Math.min(3, window.devicePixelRatio || 1)
      const scale = box.cell * dpr
      const shake = Math.min(since, 1100)
      const sign = `${live.current.key}|${scId}|${live.current.spotInk}|${u}|${h}|${t}|${rainT}|${flash}|${shake}|${s.temp}|${s.press}|${s.thumbFrom}|${s.thumbTo}|${Math.round(s.thumbT * 60)}|${scale}|${idle}|${live.current.empty}`

      if (sign !== drawn) {
        drawn = sign
        const P = paletteAt(d, h)
        const { idx } = sceneEngine
        sceneEngine.render(d, P, { h, t, rainT, flash, bolt: since < 400 }, live.current.spotInk)
        if (!idle) drawTemperature(idx, s.temp, u)
        if (!live.current.empty)
          drawStrip(idx, d, h, {
            press: s.press,
            since: shake,
            waiting: idle,
            thumbFrom: s.thumbFrom,
            thumbTo: s.thumbTo,
            thumbT: s.thumbT,
          })

        const light = d.lightAt(h)
        const lx = light.x * K
        const ly = light.y * K
        const reach = P.wave * 1.4
        const arrived = (x: number, y: number) =>
          reach - Math.hypot(x - lx, (y - ly) * 1.1) / (170 * K) > screen(x >> 1, y >> 1) * 0.4
        const whole = P.wave <= 0 ? P.a : P.wave >= 1 ? P.b : null
        const night = nightAt(d.solar(h))
        const gloom = Math.max(levels.storm * 0.7, levels.rain, levels.fog, levels.snow * 0.8)
        const spotList = live.current.spotInk ? sceneEngine.getSpotColors() : []
        const fgCfg = sceneEngine.getFgColors()
        const packSlots = (palRgb: RGB[]) => {
          const out: number[] = []
          // Slots 1..3 (indices 4..9 -> set[6..11]): architectural spot inks
          for (let sIdx = 0; sIdx < 3; sIdx++) {
            const cfg = spotList[sIdx]
            if (!cfg) {
              out.push(pack(palRgb[2] as RGB), pack(palRgb[3] as RGB))
              continue
            }
            const nightHex =
              cfg.nightCycle && cfg.nightCycle.length > 0
                ? sampleCycleHex(
                    cfg.nightCycle,
                    t * (cfg.cycleSpeed ?? 0.25) + (cfg.cycleOffset ?? 0),
                  )
                : cfg.nightHex
            const [mid, bright] = harmonizeSpotInk(
              cfg.hex,
              nightHex,
              palRgb,
              night,
              gloom,
              cfg.mode === "emissive" || (cfg.mode === "both" && night > 0.45),
            )
            out.push(pack(mid), pack(bright))
          }
          // Foreground material slots (indices 10..17 -> set[12..19]): STONE, LEAF, WOOD, ACCENT
          const fgDefs: Array<[string, string | undefined, boolean]> = [
            [fgCfg.stone ?? "9e9a90", undefined, false],
            [fgCfg.leaf ?? "4d7656", undefined, false],
            [fgCfg.wood ?? "8d6646", undefined, false],
            [
              fgCfg.accent ?? "d4a356",
              fgCfg.accentNight ?? "ffd173",
              fgCfg.accentEmissive ?? true,
            ],
          ]
          for (const [dHex, nHex, em] of fgDefs) {
            const [fgDark, fgLit] = harmonizeFgInk(dHex, nHex, palRgb, night, gloom, em)
            out.push(pack(fgDark), pack(fgLit))
          }
          return out
        }
        const a = [...P.a.map((v) => pack(v)), ...packSlots(P.a)]
        const b = [...P.b.map((v) => pack(v)), ...packSlots(P.b)]
        const px = print.size(CW, CH)
        const plain = whole === P.a ? a : b
        const line = `${P.wave}|${lx}|${ly}`
        if (!whole && line !== frontAt) {
          frontAt = line
          for (let y = 0; y < CH; y++)
            for (let x = 0; x < CW; x++) front[y * CW + x] = arrived(x, y) ? 1 : 0
        }
        for (let i = 0; i < CW * CH; i++) {
          const k = idx[i] as number
          const set = whole ? plain : front[i] ? b : a
          if (k >= 4) {
            // Indices 4..9 -> set[6..11] (3 spot slots); Indices 10..17 -> set[12..19] (4 FG material slots)
            const rel = k - 4
            const pairStart = 6 + (rel & ~1)
            const isBright = (rel & 1) === 1
            px[i] = set[pairStart + (invert ? (isBright ? 0 : 1) : isBright ? 1 : 0)] as number
          } else {
            px[i] = set[invert ? 3 - k : k] as number
          }
        }
        print.show(scale)

        const shade = lerp(0.98, 0.8, night) * (1 - levels.storm * 0.3)
        const drawFloor = live.current.ground || live.current.outerShadow
        const mark = `${drawFloor}|${a[4]}|${b[4]}|${P.wave}|${lx}|${ly}|${invert}|${shade}|${scale}|${Object.values(box)}|${live.current.ground}`
        if (drawFloor && mark !== grounded) {
          grounded = mark
          const W = box.left + CW + box.right
          const H = box.top + CH + box.bottom
          const gp = floor.size(W, H)
          const mx = box.left + CW / 2 + clamp((62 - light.x) / 50, -1, 1) * 4 * K
          const my = box.top + CH / 2 + (4 + clamp((light.y - 19) / 43) * 2) * K
          const open = !live.current.ground
          const clear = open ? 0 : null
          const under = (set: RGB[], of: number[]) => [
            clear ?? (of[invert ? 0 : 4] as number),
            open ? pack(set[0] as RGB, 70) : (of[invert ? 1 : 5] as number),
          ]
          const ga = under(P.a, a)
          const gb = under(P.b, b)
          const pad = 14 * K
          const sx0 = Math.max(0, Math.floor(mx - CW / 2 + 9 * K - pad))
          const sx1 = Math.min(W - 1, Math.ceil(mx + CW / 2 - 9 * K + pad))
          const sy0 = Math.max(0, Math.floor(my - CH / 2 + 9 * K - pad))
          const sy1 = Math.min(H - 1, Math.ceil(my + CH / 2 - 9 * K + pad))
          if (whole) {
            const bgSet = whole === P.a ? ga : gb
            gp.fill(bgSet[0] as number)
            const shadowColor = bgSet[1] as number
            for (let y = sy0; y <= sy1; y++) {
              const qy = Math.abs(y + 0.5 - my) - CH / 2 + 9 * K
              if (qy >= pad) continue
              const rowOff = y * W
              for (let x = sx0; x <= sx1; x++) {
                const qx = Math.abs(x + 0.5 - mx) - CW / 2 + 9 * K
                if (qx >= pad) continue
                const far =
                  Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) +
                  Math.min(Math.max(qx, qy), 0) -
                  9 * K
                if (clamp((4.5 * K - far) / (10 * K)) * shade > screen(x, y)) {
                  gp[rowOff + x] = shadowColor
                }
              }
            }
          } else if (open) {
            gp.fill(0)
            for (let y = sy0; y <= sy1; y++) {
              const qy = Math.abs(y + 0.5 - my) - CH / 2 + 9 * K
              if (qy >= pad) continue
              const rowOff = y * W
              for (let x = sx0; x <= sx1; x++) {
                const qx = Math.abs(x + 0.5 - mx) - CW / 2 + 9 * K
                if (qx >= pad) continue
                const far =
                  Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) +
                  Math.min(Math.max(qx, qy), 0) -
                  9 * K
                if (clamp((4.5 * K - far) / (10 * K)) * shade > screen(x, y)) {
                  const set = arrived(x - box.left, y - box.top) ? gb : ga
                  gp[rowOff + x] = set[1] as number
                }
              }
            }
          } else {
            for (let y = 0; y < H; y++) {
              const qy = Math.abs(y + 0.5 - my) - CH / 2 + 9 * K
              const rowOff = y * W
              for (let x = 0; x < W; x++) {
                let dark = 0
                if (qy < pad) {
                  const qx = Math.abs(x + 0.5 - mx) - CW / 2 + 9 * K
                  if (qx < pad) {
                    const far =
                      Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) +
                      Math.min(Math.max(qx, qy), 0) -
                      9 * K
                    if (clamp((4.5 * K - far) / (10 * K)) * shade > screen(x, y)) dark = 1
                  }
                }
                const set = arrived(x - box.left, y - box.top) ? gb : ga
                gp[rowOff + x] = set[dark] as number
              }
            }
          }
          floor.show(scale)
        }

        const tint = `${P.mix}|${invert}`
        if (tint !== inked) {
          inked = tint
          for (let k = 0; k < 4; k++)
            card.style.setProperty(`--pixel-ink-${k}`, css(P.mix[invert ? 3 - k : k]))
          const sky = P.tone[0] < 0.5 ? 0 : 1
          card.style.setProperty("--pixel-sky", css(P.mix[invert ? 3 - sky : sky]))
          const groundColor = css((P.wave > 0.5 ? P.b : P.a)[4])
          if (live.current.ground && (P.wave < 0.02 || P.wave > 0.98))
            root.style.backgroundColor = groundColor
          live.current.onThemeChange?.({
            groundLightness: invert ? 1 - P.groundLightness : P.groundLightness,
            inkDark: css(P.mix[invert ? 3 : 0]),
            inkMid: css(P.mix[invert ? 2 : 1]),
            inkLight: css(P.mix[invert ? 0 : 3]),
            ground: groundColor,
          })
        }
      }

      const label = hourRef.current
      const slider = sliderRef.current
      if (label && slider && !idle) {
        const hours = hourLabel(h, c, loc)
        const sky = conditionLabel(d, h, c, loc)
        const temp = Math.round(d.temp(clamp(Math.round(h), 0, d.last)))
        const degrees =
          loc === "zh"
            ? `${temp} ${u === "F" ? "华氏度" : "摄氏度"}`
            : `${temp} degrees ${u === "F" ? "Fahrenheit" : "Celsius"}`
        const words = `${hours}, ${degrees}, ${sky}`
        const place = conditionRef.current
        if (words !== said || !label.textContent || place?.textContent !== sky) {
          said = words
          label.textContent = hours
          if (place) place.textContent = sky
          slider.setAttribute("aria-valuenow", String(clamp(Math.round(h), 0, d.last)))
          slider.setAttribute("aria-valuetext", words)
        }
        const wide = CW * box.cell
        const edge = wide * 0.095
        const nextLabelX = Math.round(clamp(hourToCell(h) * box.cell, edge, wide - edge) * 4) / 4
        if (nextLabelX !== lastLabelX) {
          lastLabelX = nextLabelX
          label.style.transform = `translateX(${nextLabelX}px)`
        }
      } else if (label?.textContent && slider) {
        said = label.textContent = ""
        lastLabelX = Number.NaN
        slider.removeAttribute("aria-valuetext")
      }
      if (isTransitioning) return true
      if (!allowAmbient) return false
      // Engaged or focused -> smooth rAF; unfocused ambient -> true 8fps timer cadence (zero 60/144Hz idle rAF)
      return engaged || winFocused ? true : levels.rain > 0.02 ? 84 : 125
    }

    measure()
    tick(start)
    const loop = createFrameLoop(canvas, tick)
    loop.setPaused(Boolean(live.current.windowHidden))
    loopRef.current = loop
    const onEnter = () => {
      hovered = true
      loop.wake()
    }
    const onLeave = () => {
      hovered = false
    }
    const onFocus = () => {
      winFocused = true
      loop.wake()
    }
    const onBlur = () => {
      winFocused = false
    }
    root.addEventListener("pointerenter", onEnter, { passive: true })
    root.addEventListener("pointerleave", onLeave, { passive: true })
    window.addEventListener("focus", onFocus)
    window.addEventListener("blur", onBlur)
    const ro = new ResizeObserver(() => {
      needsMeasure = true
      loop.wake()
    })
    ro.observe(card)
    ro.observe(root)
    return () => {
      root.removeEventListener("pointerenter", onEnter)
      root.removeEventListener("pointerleave", onLeave)
      window.removeEventListener("focus", onFocus)
      window.removeEventListener("blur", onBlur)
      loop.stop()
      loopRef.current = null
      sceneEngine.dispose()
      ro.disconnect()
    }
  }, [motion, loopRef, ground])

  React.useEffect(() => {
    loopRef.current?.setPaused(Boolean(windowHidden))
  }, [windowHidden, loopRef])

  /* Pointer gesture physics */
  const touch = React.useRef<{ id: number; x: number; y: number } | null>(null)
  const holder = React.useRef<number | null>(null)

  const hourUnder = (e: React.PointerEvent) => {
    const r = cardRef.current?.getBoundingClientRect()
    if (!r?.width) return motion.h
    const h = (((e.clientX - r.left) / r.width) * CW - TICK0 - BAR / 2) / PITCH
    return h < 0 ? h * 0.25 : h > day.last ? day.last + (h - day.last) * 0.25 : h
  }

  const grab = (e: React.PointerEvent) => {
    touch.current = null
    holder.current = e.pointerId
    motion.trail = []
    try {
      sliderRef.current?.setPointerCapture(e.pointerId)
    } catch {
      // Ignore synthetic pointer capture failure
    }
    travel(hourUnder(e), "drag", true)
  }

  const release = () => {
    touch.current = null
    holder.current = null
    if (motion.mode !== "drag") return
    const a = motion.trail[0]
    const b = motion.trail[motion.trail.length - 1]
    const moving = a && b && performance.now() - b[0] < 70 && b[0] - a[0] > 8
    const speed = moving ? ((b[1] - a[1]) / (b[0] - a[0])) * 1000 : 0
    const thrown = Math.abs(speed) > 2
    if (thrown) motion.v = clamp(speed, -70, 70)
    travel(thrown ? motion.h + speed * 0.32 : motion.target, "fling", true)
  }

  const letGo = (e: React.PointerEvent) => {
    if (e.pointerId === (touch.current?.id ?? holder.current)) release()
  }

  return (
    <div
      data-slot="pixel-weather"
      data-state={failed ? "error" : loading ? "loading" : "ready"}
      role="group"
      aria-label={
        locale === "zh"
          ? location
            ? `${location}天气`
            : "天气"
          : location
            ? `Weather in ${location}`
            : "Weather"
      }
      aria-busy={loading || undefined}
      dir="ltr"
      className={cn(
        "relative isolate grid w-full place-items-center",
        ground && "overflow-hidden px-[6.5%] py-8 sm:py-10",
        className,
      )}
      style={{
        fontFamily:
          '"Fusion Pixel 12px Proportional SC", "Hedvig Letters Sans", "PingFang SC", "Microsoft YaHei UI", ui-sans-serif, sans-serif',
        backgroundColor: ground ? first.ground : undefined,
        ...style,
      }}
      {...props}
    >
      <canvas
        ref={groundRef}
        aria-hidden
        className={cn("pointer-events-none max-w-none", !ground && !outerShadow && "hidden")}
        style={{ position: "absolute" }}
      />
      <div
        ref={cardRef}
        data-slot="pixel-weather-card"
        className={cn(
          "group @container relative isolate aspect-[276/284] w-full overflow-hidden select-none transition-opacity duration-200",
          ground ? "max-w-[483px] min-w-56" : "max-w-none min-w-0",
        )}
        style={
          {
            borderRadius: "5.8% / 5.63%",
            backgroundColor: "var(--pixel-ink-0)",
            color: "var(--pixel-ink-3)",
            opacity: clamp(cardOpacity, 0.6, 1),
            "--pixel-ink-0": first.inks[0],
            "--pixel-ink-1": first.inks[1],
            "--pixel-ink-2": first.inks[2],
            "--pixel-ink-3": first.inks[3],
          } as React.CSSProperties
        }
      >
        <canvas
          ref={canvasRef}
          aria-hidden
          className="pointer-events-none"
          style={{
            position: "absolute",
            inset: 0,
            width: "100%",
            height: "100%",
            imageRendering: "pixelated",
          }}
        />
        {dragWindowRegion && (
          <div
            aria-hidden
            onPointerDown={startWindowDrag}
            className="absolute inset-x-0 top-0 bottom-[24%] z-10 cursor-grab touch-none active:cursor-grabbing"
          />
        )}
        <div
          className={cn(
            "absolute z-20 flex",
            headerLayout === "inline" && !waiting
              ? "flex-row items-baseline gap-1.5"
              : headerLayout === "center"
                ? "flex-col items-center text-center"
                : "flex-col items-start text-left",
            onLocationClick ? "pointer-events-auto" : "pointer-events-none",
          )}
          style={{
            left: "5.8%",
            top: "5.4%",
            maxWidth: waiting ? "86%" : "50%",
            textShadow:
              "1.5px 0 0 var(--pixel-ink-0), -1.5px 0 0 var(--pixel-ink-0), 0 1.5px 0 var(--pixel-ink-0), 0 -1.5px 0 var(--pixel-ink-0), 1.5px 1.5px 0 var(--pixel-ink-0), -1.5px 1.5px 0 var(--pixel-ink-0), 1.5px -1.5px 0 var(--pixel-ink-0), -1.5px -1.5px 0 var(--pixel-ink-0)",
          }}
        >
          {onLocationClick ? (
            <button
              type="button"
              onClick={onLocationClick}
              className={cn(
                "min-w-0 cursor-pointer truncate rounded-md tracking-[0.02em] transition-opacity hover:opacity-80 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--pixel-ink-3)]",
                headerLayout === "center" ? "text-center" : "text-left",
              )}
              style={{
                fontSize: headerLayout === "inline" ? cq(20, 13) : cq(21.5, 13.5),
                lineHeight: 1.12,
              }}
              title={locale === "zh" ? "点击切换城市" : "Click to switch city"}
            >
              {location}
            </button>
          ) : (
            <div
              className="min-w-0 truncate tracking-[0.02em]"
              style={{
                fontSize: headerLayout === "inline" ? cq(20, 13) : cq(21.5, 13.5),
                lineHeight: 1.12,
              }}
            >
              {location}
            </div>
          )}
          {headerLayout === "inline" && !waiting && (
            <span
              aria-hidden
              className="pointer-events-none shrink-0 opacity-80"
              style={{ fontSize: cq(13, 10), lineHeight: 1.1 }}
            >
              ·
            </span>
          )}
          <div
            ref={conditionRef}
            className={cn(
              "pointer-events-none tracking-[0.02em]",
              failed ? "text-pretty" : "shrink-0 truncate",
            )}
            style={{
              fontSize: headerLayout === "inline" ? cq(14.5, 11) : cq(14.5, 11),
              lineHeight: 1.25,
              marginTop: headerLayout === "inline" && !waiting ? 0 : cq(2),
            }}
            key={waiting ? "waiting" : "forecast"}
            role={failed ? "alert" : undefined}
          >
            {failed ??
              (loading
                ? locale === "zh"
                  ? "正在获取实时预报…"
                  : "Loading the forecast…"
                : conditionLabel(day, first.h, clock, locale))}
          </div>
        </div>
        {!waiting && summaryText && (
          <div
            className="pointer-events-auto absolute z-20 truncate text-right tabular-nums"
            style={{
              right: "5.1%",
              top: "23.6%",
              maxWidth: "56%",
              fontSize: cq(15, 11.5),
              lineHeight: 1.25,
              textShadow:
                "2px 0 0 var(--pixel-ink-0), -2px 0 0 var(--pixel-ink-0), 0 2px 0 var(--pixel-ink-0), 0 -2px 0 var(--pixel-ink-0), 1.5px 1.5px 0 var(--pixel-ink-0), -1.5px 1.5px 0 var(--pixel-ink-0), 1.5px -1.5px 0 var(--pixel-ink-0), -1.5px -1.5px 0 var(--pixel-ink-0), 0 2px 3px rgba(0,0,0,0.45)",
            }}
            title={summaryTitle ?? summaryText}
          >
            {summaryText}
          </div>
        )}
        {onMenuClick && (
          <button
            type="button"
            onClick={onMenuClick}
            onPointerDown={(e) => e.stopPropagation()}
            aria-label={locale === "zh" ? "更多操作与设置" : "More options"}
            title={locale === "zh" ? "菜单与设置（也可右键）" : "Menu & Settings (or Right-click)"}
            className="absolute right-[3.2%] bottom-[25.5%] z-30 flex h-[22px] w-[24px] cursor-pointer items-center justify-center rounded-[4px] opacity-0 transition-opacity duration-150 group-hover:opacity-85 hover:!opacity-100 focus-visible:opacity-100 active:translate-y-[1px]"
            style={{
              backgroundColor: "color-mix(in srgb, var(--pixel-ink-0) 92%, black)",
              color: "var(--pixel-ink-3)",
              border: "1.5px solid var(--pixel-ink-3)",
              boxShadow: "2px 2px 0 rgba(0,0,0,0.4)",
            }}
          >
            <PixelMoreIcon />
          </button>
        )}
        {!waiting && onUnitToggle && (
          <button
            type="button"
            onClick={onUnitToggle}
            aria-label={locale === "zh" ? `切换温度单位（当前 °${unit}）` : `Toggle temperature unit (currently °${unit})`}
            title={locale === "zh" ? "点击切换 °C / °F" : "Click to toggle °C / °F"}
            className="absolute z-20 cursor-pointer rounded-lg bg-transparent transition-colors hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-[var(--pixel-ink-3)]"
            style={{
              left: "58%",
              top: "4.5%",
              width: "38%",
              height: "19%",
            }}
          />
        )}
        {failed ? (
          onRetry || onUseDemo ? (
            <div className="absolute inset-x-0 bottom-0 flex h-[24%] items-center justify-center gap-2 px-3">
              {onRetry && (
                <button
                  type="button"
                  onClick={onRetry}
                  className="cursor-pointer rounded-full border border-[var(--pixel-ink-2)] px-3.5 py-1.5 text-xs font-medium text-[var(--pixel-ink-3)] transition-opacity hover:opacity-85"
                >
                  {locale === "zh" ? "重试" : "Try again"}
                </button>
              )}
              {onUseDemo && (
                <button
                  type="button"
                  onClick={onUseDemo}
                  className="cursor-pointer rounded-full border border-[var(--pixel-ink-2)]/70 bg-black/20 px-3.5 py-1.5 text-xs font-medium text-[var(--pixel-ink-3)]/90 transition-opacity hover:opacity-100"
                >
                  {locale === "zh" ? "离线演示" : "Offline Demo"}
                </button>
              )}
            </div>
          ) : null
        ) : (
          <div
            ref={sliderRef}
            data-slot="pixel-weather-hours"
            role="slider"
            tabIndex={waiting ? -1 : 0}
            aria-label={locale === "zh" ? "小时时间轴" : "Hour of the day"}
            aria-valuemin={0}
            aria-valuemax={day.last}
            aria-valuenow={Math.round(first.h)}
            aria-disabled={waiting || undefined}
            className={cn(
              "absolute inset-x-0 bottom-0 z-20 h-[24%] touch-none outline-none after:pointer-events-none after:absolute after:inset-[4%_1%] after:rounded-[8px_8px_22px_22px] focus-visible:not-data-[by=hand]:after:shadow-[0_0_0_2px_var(--pixel-ink-2)]",
              !waiting && "cursor-grab active:cursor-grabbing",
            )}
            onPointerDown={(e) => {
              if (waiting || e.button !== 0) return
              if (motion.mode === "drag") release()
              if (e.nativeEvent.isTrusted && sliderRef.current) {
                sliderRef.current.dataset.by = "hand"
                sliderRef.current.focus({ preventScroll: true })
              }
              grab(e)
            }}
            onPointerMove={(e) => {
              if (motion.mode !== "drag" || e.pointerId !== holder.current) return
              const now = performance.now()
              const h = hourUnder(e)
              motion.trail.push([now, h])
              while (motion.trail.length > 2 && now - (motion.trail[0]?.[0] ?? 0) > 90)
                motion.trail.shift()
              travel(h, "drag", true)
            }}
            onPointerUp={letGo}
            onPointerCancel={letGo}
            onLostPointerCapture={letGo}
            onBlur={(e) => delete e.currentTarget.dataset.by}
            onKeyDown={(e) => {
              delete e.currentTarget.dataset.by
              const by: Record<string, number> = {
                ArrowRight: 1,
                ArrowUp: 1,
                ArrowLeft: -1,
                ArrowDown: -1,
                PageUp: 3,
                PageDown: -3,
                Home: -24,
                End: 24,
              }
              const d = by[e.key]
              if (!d || waiting) return
              e.preventDefault()
              travel(motion.target + d, "fling", true)
            }}
          >
            <div
              ref={hourRef}
              className="absolute left-0 -ml-[10cqw] w-[20cqw] text-center whitespace-nowrap tabular-nums will-change-transform"
              style={{ top: `calc(${cq(18)} - 0.66em)`, fontSize: cq(18, 13), lineHeight: 1.33 }}
            />
            {AXIS.filter((h) => h <= day.last).map((h) => (
              <div
                key={h}
                aria-hidden
                className={cn(
                  "absolute whitespace-nowrap text-[var(--pixel-ink-2)] tabular-nums",
                  h > 0 && "-translate-x-1/2",
                )}
                style={{
                  left: `${((h ? hourToCell(h) : TICK0) / CW) * 100}%`,
                  bottom: `calc(${cq(18)} - 0.64em)`,
                  fontSize: cq(14, 11),
                  lineHeight: 1.28,
                }}
              >
                {h === 0 && clock === 12
                  ? locale === "zh"
                    ? "0点"
                    : "12 am"
                  : hourLabel(h, clock, locale)}
              </div>
            ))}
          </div>
        )}
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 rounded-[inherit]"
          style={{
            boxShadow: widgetEdge
              ? "inset 0 0 0 1px rgba(255,255,255,0.18), inset 0 1px 0 rgba(255,255,255,0.22), inset 0 0 0 1.5px rgba(0,0,0,0.22)"
              : "inset 0 0 0 0.75px color-mix(in srgb, var(--pixel-ink-0) 30%, transparent)",
          }}
        />
      </div>
    </div>
  )
}

export type { PixelWeatherCondition, PixelWeatherHour }
