import * as React from "react"

export interface FrameLoop {
  /** Wakes the loop immediately on user input or prop change. */
  wake: () => void
  /** Completely freezes rAF and timers (0Hz background usage) until unpaused. */
  setPaused: (paused: boolean) => void
  stop: () => void
}

const WAKERS = [
  "pointerover",
  "pointerdown",
  "pointermove",
  "pointerup",
  "pointercancel",
  "pointerout",
  "click",
  "keydown",
  "input",
  "focusin",
  "focusout",
  "dragover",
  "drop",
] as const

/**
 * Frame loop supporting:
 * - `tick() => true`: full rAF cadence
 * - `tick() => number (> 0)`: throttled low-power timer cadence (ms) without burning 60/144Hz rAF
 * - `tick() => false`: true 0Hz sleep until user interaction or `wake()`
 * Automatically pauses on `document.hidden`, off-screen IntersectionObserver, or explicit `setPaused(true)`.
 */
export function createFrameLoop(
  el: Element,
  tick: (now: number) => boolean | number,
): FrameLoop {
  const root = el.closest("[data-slot]") ?? el
  let frame = 0
  let timer = 0
  let awakeUntil = 0
  let visible = typeof document === "undefined" ? true : !document.hidden
  let inViewport = true
  let paused = false
  let stopped = false

  const isActive = () => visible && inViewport && !paused && !stopped

  const pauseLoop = () => {
    cancelAnimationFrame(frame)
    window.clearTimeout(timer)
    frame = 0
    timer = 0
  }

  const run = (now: number) => {
    frame = 0
    if (!isActive()) return
    const next = tick(now)
    if (!isActive()) return
    if (next === true || now < awakeUntil) {
      frame = requestAnimationFrame(run)
    } else if (typeof next === "number" && next > 0) {
      timer = window.setTimeout(() => {
        timer = 0
        if (!frame && isActive()) frame = requestAnimationFrame(run)
      }, next)
    }
    // When `next === false`, enter true 0Hz sleep until an event or explicit wake()
  }

  const wake = () => {
    if (!isActive()) return
    awakeUntil = performance.now() + 200
    if (frame) return
    window.clearTimeout(timer)
    timer = 0
    frame = requestAnimationFrame(run)
  }

  const setPaused = (nextPaused: boolean) => {
    if (paused === nextPaused) return
    paused = nextPaused
    if (paused) pauseLoop()
    else wake()
  }

  const onVisibility = () => {
    const on = !document.hidden
    if (on === visible) return
    visible = on
    if (on) wake()
    else pauseLoop()
  }

  const seen =
    typeof IntersectionObserver === "undefined"
      ? null
      : new IntersectionObserver(
          (entries) => {
            const on = entries[entries.length - 1]?.isIntersecting ?? true
            if (on === inViewport) return
            inViewport = on
            if (on) wake()
            else pauseLoop()
          },
          { rootMargin: "64px" },
        )

  seen?.observe(root)
  if (typeof document !== "undefined") {
    document.addEventListener("visibilitychange", onVisibility)
  }
  for (const type of WAKERS) root.addEventListener(type, wake, { passive: true })
  wake()

  return {
    wake,
    setPaused,
    stop() {
      stopped = true
      pauseLoop()
      seen?.disconnect()
      if (typeof document !== "undefined") {
        document.removeEventListener("visibilitychange", onVisibility)
      }
      for (const type of WAKERS) root.removeEventListener(type, wake)
    },
  }
}

export function useFrameLoop() {
  const ref = React.useRef<FrameLoop | null>(null)
  React.useEffect(() => {
    ref.current?.wake()
  })
  return ref
}

const REDUCED = "(prefers-reduced-motion: reduce)"

function subscribeReduced(cb: () => void) {
  if (typeof window === "undefined" || !window.matchMedia) return () => {}
  const mq = window.matchMedia(REDUCED)
  mq.addEventListener("change", cb)
  return () => mq.removeEventListener("change", cb)
}

const readReduced = () =>
  typeof window !== "undefined" && !!window.matchMedia && window.matchMedia(REDUCED).matches

export function useReducedMotion(): boolean {
  return React.useSyncExternalStore(subscribeReduced, readReduced, () => false)
}

export const lerp = (a: number, b: number, t: number) => a + (b - a) * t
export const clamp = (v: number, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v))
export const progress = (v: number, from: number, to: number) =>
  to === from ? 1 : clamp((v - from) / (to - from))
