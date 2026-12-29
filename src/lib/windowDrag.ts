import type * as React from "react"

const isTauri = typeof window !== "undefined" && "__TAURI_INTERNALS__" in window
const isWindows = typeof navigator !== "undefined" && /Windows/i.test(navigator.userAgent)

type TauriInvoke = <T = unknown>(cmd: string, args?: Record<string, unknown>) => Promise<T>
type NativeStartDrag = () => Promise<void>

let cachedInvoke: TauriInvoke | null = null
let cachedNativeDrag: NativeStartDrag | null = null
let activeCleanup: (() => void) | null = null
let nextDragToken = 1

// Pre-warm Tauri drag bridge on desktop so the very first drag has zero dynamic-import latency
if (isTauri) {
  if (isWindows) {
    void import("@tauri-apps/api/core")
      .then((mod) => {
        cachedInvoke = mod.invoke as TauriInvoke
      })
      .catch(() => {})
  } else {
    void import("@tauri-apps/api/window")
      .then(({ getCurrentWindow }) => {
        cachedNativeDrag = () => getCurrentWindow().startDragging()
      })
      .catch(() => {})
  }
}

/**
 * Window drag bridge:
 * - Windows: custom drag bypassing Win32 native move loop (prevents Aero Snap & mixed-DPI jumps).
 * - macOS / Linux (incl. Wayland): native Tauri startDragging() so OS compositor handles movement.
 */
export function startWindowDrag(e: React.PointerEvent<HTMLElement>) {
  if (!isTauri || e.button !== 0) return
  e.preventDefault()

  if (!isWindows) {
    if (cachedNativeDrag) {
      void cachedNativeDrag().catch(() => {})
    } else {
      void import("@tauri-apps/api/window")
        .then(({ getCurrentWindow }) => {
          cachedNativeDrag = () => getCurrentWindow().startDragging()
          return cachedNativeDrag()
        })
        .catch(() => {})
    }
    return
  }

  // Guarantee no previous drag session leaks listeners
  activeCleanup?.()

  const el = e.currentTarget
  const pointerId = e.pointerId
  const token = nextDragToken++
  const sx = e.screenX
  const sy = e.screenY
  let lastX = sx
  let lastY = sy
  let ready = false
  let invoke: TauriInvoke | null = cachedInvoke
  let inflight = false
  let dirty = false
  let ended = false

  try {
    el.setPointerCapture(pointerId)
  } catch {
    // Listeners are attached to window, so drag still works cleanly even if pointer capture fails
  }

  const pump = () => {
    if (!ready || !invoke || inflight || !dirty || ended) return
    dirty = false
    inflight = true
    const dpr = window.devicePixelRatio || 1
    const fallbackDx = Math.round((lastX - sx) * dpr)
    const fallbackDy = Math.round((lastY - sy) * dpr)
    invoke("drag_window_step", { token, fallbackDx, fallbackDy })
      .catch(() => {})
      .finally(() => {
        inflight = false
        if (!ended && dirty) pump()
      })
  }

  const cleanup = () => {
    if (ended) return
    ended = true
    dirty = false
    if (activeCleanup === cleanup) activeCleanup = null
    window.removeEventListener("pointermove", onMove)
    window.removeEventListener("pointerup", onEnd)
    window.removeEventListener("pointercancel", onEnd)
    window.removeEventListener("blur", onAbort)
    document.removeEventListener("visibilitychange", onVisibility)
    el.removeEventListener("lostpointercapture", onEnd)
    try {
      if (el.hasPointerCapture(pointerId)) el.releasePointerCapture(pointerId)
    } catch {
      // ignore
    }
    if (invoke && ready) {
      void invoke("end_window_drag", { token }).catch(() => {})
    }
  }

  const onMove = (ev: PointerEvent) => {
    if (ended) return
    if (ev.pointerId !== pointerId) return
    if ((ev.buttons & 1) === 0) {
      cleanup()
      return
    }
    lastX = ev.screenX
    lastY = ev.screenY
    dirty = true
    pump()
  }

  const onEnd = (ev: PointerEvent) => {
    if (ev.pointerId !== pointerId) return
    cleanup()
  }

  const onAbort = () => {
    cleanup()
  }

  const onVisibility = () => {
    if (document.hidden) cleanup()
  }

  activeCleanup = cleanup
  window.addEventListener("pointermove", onMove)
  window.addEventListener("pointerup", onEnd)
  window.addEventListener("pointercancel", onEnd)
  window.addEventListener("blur", onAbort)
  document.addEventListener("visibilitychange", onVisibility)
  el.addEventListener("lostpointercapture", onEnd)

  const initDrag = async (fn: TauriInvoke) => {
    invoke = fn
    if (ended) return
    try {
      await fn("begin_window_drag", { token })
      ready = true
    } catch {
      cleanup()
      return
    }
    if (ended) {
      void fn("end_window_drag", { token }).catch(() => {})
    } else if (dirty) {
      pump()
    }
  }

  if (cachedInvoke) {
    void initDrag(cachedInvoke)
  } else {
    void import("@tauri-apps/api/core")
      .then((mod) => {
        cachedInvoke = mod.invoke as TauriInvoke
        return initDrag(cachedInvoke)
      })
      .catch(() => {
        cleanup()
      })
  }
}
