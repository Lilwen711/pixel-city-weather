import { clamp, CW, hash, K, lerp, noise, SH, smooth } from "../core"
import {
  createBankPainter,
  createForegroundPainter,
  createPainter,
  type DynamicDrawContext,
  FG,
  M,
  type ScenePreset,
} from "./types"

/**
 * Hefei — Real Single Vantage Point (Swan Lake south shore beach looking north toward Civic District):
 * - Hero Center-Left (ux = 34 & ux = 50): Anhui Radio & TV Centre (301m sculpted diagonal-cut tower)
 *   and Hefei Landi Twin Towers (置地广场双子塔) in crisp cool silver-blue glass (Slot 1 + Slot 2 warm lights).
 * - Hero Right Waterfront (ux = 74..132, cleanly below top-right temp!): Hefei Grand Theatre
 *   (合肥大剧院) — iconic flowing silvery-white twin water-drop shell domes reflected across Swan Lake (Slot 3)!
 * - Photographic Foreground: Swan Lake signature warm golden-sand beach & angled timber boardwalk
 *   on the bottom-left + overhanging lakeside willow & reeds + granite viewing ledge on the right!
 */
const SHORE = 73
const TV_TOWER_U = 35

/** Anhui Radio & TV Centre (301m) & Civic District Twin Towers in cool silver-blue glass. */
function drawCivicSkyline(p: ReturnType<typeof createPainter>, baseU: number) {
  const yBase = Math.round(baseU * K)

  // 1. Anhui Radio & TV Centre (ux = 35, iconic sloped glass blade crown + slender spire)
  const cx = Math.round(TV_TOWER_U * K)
  const yTop = Math.round(16.5 * K)
  p.line(cx - 2, Math.round(11 * K), cx - 2, yTop + 4, M.METAL, 2.4, 1, 0)
  for (let y = yTop; y < yBase; y++) {
    const t = (y - yTop) / Math.max(1, yBase - yTop)
    const hw = Math.round(lerp(6.5, 9.5, Math.pow(t, 0.7)))
    for (let dx = -hw; dx <= hw; dx++) {
      // Iconic diagonal sculpted slice along top crown
      if (y < yTop + 14 && dx > -hw + Math.round(((y - yTop) / 14) * hw * 2)) continue
      const x = cx + dx
      const isLeft = dx < 1
      const isRib = Math.abs(dx) === hw || dx === 1 || Math.abs(dx) % 4 === 0
      if (isRib) {
        p.put(x, y, M.METAL, isLeft ? 2.38 : 1.55, isLeft ? -0.5 : 0.6)
        p.tint(x, y, isLeft ? 0.58 : 0.3, y < yTop + 18 ? 0.88 : 0.25, 1)
      } else if (y % 3 === 1 && hash(x * 7 + 5, y * 11) < 0.58) {
        p.put(x, y, M.GLASS, 0.45)
        p.tint(x, y, 0, 0.85, 2)
      } else {
        p.put(x, y, isLeft ? M.WALL : M.SIDE, isLeft ? 2.02 : 1.2, isLeft ? -0.55 : 0.62)
        if (isLeft) p.tint(x, y, 0.38, 0, 1)
      }
    }
  }

  // 2. Swan Lake Twin Corporate Towers (ux = 51 & ux = 62) with sleek sloped glass crowns
  for (const [uCenter, topU, slopeDir] of [
    [51, 27, 1],
    [62, 30, -1],
  ]) {
    const tcx = Math.round(uCenter * K)
    const ty0 = Math.round(topU * K)
    const hw = 7
    for (let y = ty0; y < yBase; y++) {
      for (let dx = -hw; dx <= hw; dx++) {
        if (y < ty0 + 8 && ((slopeDir > 0 && dx > hw - (ty0 + 8 - y)) || (slopeDir < 0 && dx < -hw + (ty0 + 8 - y)))) continue
        const x = tcx + dx
        const isLeft = dx < 1
        if (Math.abs(dx) === hw || dx === 1) {
          p.put(x, y, M.METAL, isLeft ? 2.32 : 1.48, isLeft ? -0.5 : 0.6)
          p.tint(x, y, 0.48, y < ty0 + 12 ? 0.8 : 0.2, 1)
        } else if (y % 3 === 1 && hash(x * 5 + uCenter, y * 13) < 0.56) {
          p.put(x, y, M.GLASS, 0.45)
          p.tint(x, y, 0, 0.82, 2)
        } else {
          p.put(x, y, isLeft ? M.WALL : M.SIDE, isLeft ? 1.94 : 1.18, isLeft ? -0.5 : 0.6)
        }
      }
    }
  }
}

/**
 * Hefei Grand Theatre (合肥大剧院) — Iconic flowing sculptural silvery-white water-drop shell
 * arches hugging Swan Lake's north waterfront (ux = 74..132, cleanly below top-right temp!).
 */
function drawHefeiGrandTheatre(p: ReturnType<typeof createPainter>, shoreU: number) {
  const x0 = Math.round(74 * K)
  const x1 = Math.round(132 * K)
  const yBase = Math.round(shoreU * K)

  // Three undulating organic sculptural silver-white wave shells (large opera shell + concert shell + entrance wave)
  for (let x = x0; x <= x1; x++) {
    const f = (x - x0) / Math.max(1, x1 - x0)
    const wave1 = Math.sin(clamp(f / 0.52, 0, 1) * Math.PI) * 18.5
    const wave2 = Math.sin(clamp((f - 0.36) / 0.48, 0, 1) * Math.PI) * 14.5
    const wave3 = Math.sin(clamp((f - 0.72) / 0.28, 0, 1) * Math.PI) * 8.0
    const hShell = Math.max(wave1, wave2, wave3, 3.0)
    const yTop = Math.round(yBase - hShell)

    for (let y = yTop; y < yBase; y++) {
      const vt = (y - yTop) / Math.max(1, yBase - yTop)
      const isRim = y <= yTop + 1
      const isGlassAtrium = vt > 0.56 && y < yBase - 2 && Math.abs(Math.sin(f * Math.PI * 3)) > 0.35 && x % 3 !== 0
      const rib = (x + Math.round(vt * 6)) % 6 === 0
      if (isGlassAtrium) {
        p.put(x, y, M.GLASS, 0.5)
        p.tint(x, y, 0.15, 0.92, 2) // Warm golden theatre foyer glow reflected in Swan Lake at night!
      } else if (isRim) {
        // Crisp dark-silver architectural ridge contrast by day + restrained moonlight edge at night (no white-lips glare!)
        p.put(x, y, M.METAL, y === yTop ? 1.05 : 2.38, (f - 0.5) * 0.6)
        p.tint(x, y, y === yTop ? 0.35 : 0.78, y === yTop ? 0.25 : 0.42, 3)
      } else {
        const shade = rib ? 1.18 : lerp(2.18, 1.38, vt)
        p.put(x, y, rib ? M.SIDE : M.ROOF, clamp(shade, 0.95, 2.35), (f - 0.5) * 0.6)
        p.tint(x, y, rib ? 0.28 : 0.58, rib ? 0.12 : 0.22, 3)
      }
    }
  }
}

function buildLand() {
  const p = createPainter()

  // Supporting Swan Lake Civic District skyline
  for (const [ux, uw, topY, seed] of [
    [1, 6.5, 48, 1401],
    [9, 7, 44, 1402],
    [18, 6.5, 41, 1403],
    [25.5, 6, 46, 1404],
    [127, 6.5, 56, 1405],
  ]) {
    p.tower({ ux, uw, topY, baseY: SHORE, seed, toneFront: 1.7, toneSide: 1.08, winDensity: 0.54 })
  }

  drawCivicSkyline(p, SHORE)
  drawHefeiGrandTheatre(p, SHORE)

  // Swan Lake north shore greenery & soft warm waterfront promenade lamps
  for (let ux = 1; ux < 74; ux += 3.5) {
    p.disc(Math.round(ux * K), Math.round((SHORE - 1.8) * K), 1.4 * K, M.TREE, 0.3 + hash(ux, 7) * 0.2)
  }
  p.urect(0, SHORE - 1.2, 138, 1.2, M.WOOD, 0.65, 0)
  for (let ux = 4; ux < 135; ux += 7) {
    const x = Math.round(ux * K)
    const y = Math.round((SHORE - 1.8) * K)
    p.put(x, y, M.GLASS, 0.48)
    p.tint(x, y, 0, 0.85, 2)
  }

  p.fillWater(SHORE)

  return {
    mat: p.mat,
    base: p.base,
    turn: p.turn,
    accent: p.accent,
    accentGlow: p.accentGlow,
    accentSlot: p.accentSlot,
  }
}

function buildBank() {
  const b = createBankPainter()
  b.fillBottom((u) => 104.8 - smooth(48, -6, u) * 5.2 - smooth(104, 144, u) * 4.0, 2)
  return b.bank
}

/**
 * Authentic Hefei Swan Lake South Shore photographic foreground:
 * - Left hero framing (ux = 0..54): Swan Lake's beloved golden lakeside sand-bar & angled warm
 *   timber viewing boardwalk + tall lakeside emerald reeds & overarching weeping willow curtains
 * - Right balancing framing (ux = 104..138): smooth granite lakeside viewing terrace & lush lakeside
 *   emerald shrubs framing the Grand Theatre cleanly!
 */
function buildForeground() {
  const f = createForegroundPainter()

  // 1. Warm pale-sand & stone Swan Lake beach edge across bottom
  f.fillLedge(
    (u) =>
      104.8 -
      smooth(54, -6, u) * 4.4 -
      smooth(100, 144, u) * 4.8 +
      (noise(u / 10, 23) - 0.5) * 0.45,
    FG.STONE,
    0.86,
    0.5,
    2,
  )

  // 2. Left angled warm-timber Swan Lake boardwalk deck (ux = 0..46)
  const deckEnd = Math.round(46 * K)
  for (let x = 0; x < deckEnd; x++) {
    const t = x / deckEnd
    const yt = Math.round(lerp(94.8 * K, 105.0 * K, Math.pow(t, 0.92)))
    for (let y = yt; y < SH; y++) {
      const d = y - yt
      const seam = d > 2 && (y % 4 === 0 || (x + y * 2) % 21 === 0)
      f.put(x, y, FG.WOOD, d <= 1 ? 0.9 : seam ? 0.32 : 0.66 - d * 0.015, d <= 1 ? -0.35 : -0.15)
    }
  }

  // Tall Swan Lake lakeside reeds & golden plume grass framing the left boardwalk (clean open sky!)
  for (const [ux, baseUy, hU, lean, plume] of [
    [2.5, 95.2, 15, 3.2, true],
    [7.0, 96.5, 13, 2.8, true],
    [12.0, 97.6, 11, 2.4, false],
    [25.5, 100.5, 12, 3.2, true],
    [30.5, 101.8, 14, 3.6, true],
    [36.0, 103.0, 10.0, 2.6, true],
  ] as Array<[number, number, number, number, boolean]>) {
    const x0 = ux * K
    const y0 = baseUy * K
    const steps = Math.round(hU * K)
    for (let s = 0; s <= steps; s++) {
      const frac = s / Math.max(1, steps)
      const isTip = plume && frac > 0.78
      f.put(x0 + lean * K * frac * frac, y0 - s, isTip ? FG.ACCENT : FG.LEAF, isTip ? 0.88 : 0.46 + frac * 0.36, -0.35)
    }
  }

  // 3. Right Swan Lake modern curved granite viewing pier & architectural lakeside lantern (ZERO generic round shrubs!)
  for (const [startU, y0U, y1U] of [
    [98, 103.6, 98.4],
    [114, 100.2, 94.2],
  ]) {
    const x0 = Math.round(startU * K)
    for (let x = x0; x < CW; x++) {
      const yt = Math.round(lerp(y0U * K, y1U * K, (x - x0) / Math.max(1, CW - x0)))
      for (let y = yt; y < SH; y++) {
        const d = y - yt
        f.put(x, y, FG.STONE, d < 2 ? 0.9 : d === 2 ? 0.35 : 0.55, d < 2 ? -0.3 : 0.4)
      }
    }
  }
  const rRail = Math.round(104 * K)
  for (let x = rRail; x < CW; x++) {
    const t = (x - rRail) / (CW - rRail)
    const yt = Math.round(lerp(102.2 * K, 94.2 * K, t))
    const ry = yt - Math.round(lerp(6, 11, t))
    f.put(x, ry, FG.WOOD, 0.84, 0.3)
    f.put(x, ry + 1, FG.WOOD, 0.48, -0.2)
    if ((x - rRail) % 11 === 5) f.rect(x, ry + 2, 2, Math.max(2, yt - ry - 2), FG.WOOD, 0.56, 0.25)
  }
  const slx = Math.round(128 * K)
  const sly = Math.round(95 * K)
  f.rect(slx - 2, sly - 16, 4, 20, FG.WOOD, 0.58, -0.25)
  f.rect(slx - 3, sly - 18, 6, 4, FG.ACCENT, 0.92, 0, 1.0)
  f.rect(slx - 4, sly - 19, 8, 1, FG.STONE, 0.92, 0)

  return { mat: f.mat, shade: f.shade, turn: f.turn, glow: f.glow }
}

/** Pulsing aviation beacon atop Anhui Radio & TV Centre at night. */
function drawSkyDynamic(ctx: DynamicDrawContext) {
  const { tone, spot, spotSlot, H, t, night, mist } = ctx
  const glowGate = smooth(0.25, 0.85, Math.max(night, smooth(18.3, 19.3, H))) * (1 - mist * 0.4)
  if (glowGate < 0.08) return
  const pulse = 0.5 + 0.5 * Math.sin(t * 2.8)
  if (pulse > 0.35) {
    const i = Math.round(11 * K) * CW + Math.round(TV_TOWER_U * K) - 2
    tone[i] = Math.max(tone[i] as number, 2.7 + pulse * 0.5)
    spot[i] = Math.max(spot[i] as number, 1.55 * glowGate)
    spotSlot[i] = 1
  }
}

export const hefeiScene: ScenePreset = {
  id: "hefei",
  nameZh: "合肥",
  nameEn: "Hefei",
  taglineZh: "政务天鹅湖 · 合肥大剧院 · 广电中心",
  taglineEn: "Swan Lake · Hefei Grand Theatre · TV Centre",
  // Slot 1: Civic towers cool silver-blue glass; Slot 2: Warm golden interior lights; Slot 3: Grand Theatre silver-white shells
  spotColors: [
    { hex: "9ec6e2", nightHex: "78dcff", mode: "both" },
    { hex: "efb95c", nightHex: "ffcd68", mode: "emissive" },
    { hex: "e6edf4", nightHex: "f2f8ff", mode: "both" },
  ],
  fgColors: {
    stone: "c6bc9e", // Authentic Swan Lake warm golden-sand beach & stone!
    leaf: "4e7b56",
    wood: "98704c",
    accent: "d4ba78",
    accentNight: "7e6e48",
    accentEmissive: false,
  },
  shoreY: SHORE,
  hasWater: true,
  buildLand,
  buildBank,
  buildForeground,
  drawSkyDynamic,
}
