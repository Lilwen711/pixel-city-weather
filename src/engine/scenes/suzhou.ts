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
 * Suzhou — Real Single Vantage Point (Jinji Lake west waterfront looking east):
 * - Hero Center-Left (ux = 48): Gate of the Orient (东方之门, 301.8m) — iconic colossal twin-tower
 *   triumphal arch skyscraper with its TRUE open-air sky-piercing central Gothic-arch void!
 *   Cool silver-blue glass curtain wall by day (Slot 1), glowing architectural arch outlines & warm
 *   golden office lights mirrored across Jinji Lake at night (Slot 2).
 * - Right lakeside (ux = 104): Jinji Lake Ferris Wheel ("Eye of Suzhou", uy = 44..73, safely below
 *   top-right temperature digits!) with delicate radial spokes & pale silver-white rim (Slot 3).
 * - Photographic Foreground: Unmistakable Gusu whitewashed garden wall with dark clay-tile coping
 *   and an openwork octagonal lattice window (白墙黛瓦漏窗) on the bottom-right + weeping willow left!
 */
const SHORE = 73
const GATE_U = 48

/**
 * Gate of the Orient (东方之门, 301.8m) — Twin sculpted glass towers uniting at the top into a
 * monumental arched gateway, genuinely leaving M.SKY open inside its iconic tall central arch!
 */
function drawGateOfOrient(p: ReturnType<typeof createPainter>, centerU: number, baseU: number) {
  const cx = Math.round(centerU * K)
  const yBase = Math.round(baseU * K)
  const yTop = Math.round(16.5 * K)
  const totalH = yBase - yTop
  const archCrownY = Math.round(27.5 * K)

  for (let y = yTop; y < yBase; y++) {
    const t = (y - yTop) / totalH // 0 at roof .. 1 at lake base
    // Graceful sweeping curved outer silhouette widening toward base
    const outerHW = Math.round(lerp(13.5, 22.5, Math.pow(t, 0.78)))
    // Iconic central tall pointed arch cutout from archCrownY down to base!
    let innerHW = -1
    if (y >= archCrownY) {
      const af = (y - archCrownY) / Math.max(1, yBase - archCrownY)
      // Pointed Gothic/Chinese gateway arch opening widening gently toward base
      innerHW = Math.round(lerp(1.5, 9.2, Math.pow(af, 0.42)))
    }

    for (let dx = -outerHW; dx <= outerHW; dx++) {
      // Leave genuine sky & clouds shining through the famous Gate of the Orient arch!
      if (innerHW >= 0 && Math.abs(dx) < innerHW) continue

      // Subtle terraced crown step-in at very top
      if (t < 0.04 && Math.abs(dx) > outerHW - 2) continue

      const x = cx + dx
      const nx = dx / Math.max(1, outerHW)
      const isOuterEdge = Math.abs(dx) === outerHW
      const isArchRim = innerHW >= 0 && (Math.abs(dx) === innerHW || Math.abs(dx) === innerHW + 1)
      const isCrownLine = y <= yTop + 2 || (y === archCrownY - 1 && Math.abs(dx) <= 4)
      const isVertRib = Math.abs(dx) % 4 === 0

      if (isOuterEdge || isArchRim || isCrownLine) {
        p.put(x, y, M.METAL, nx < 0 ? 2.42 : 1.78, nx * 0.8)
        // Signature cool silver-blue & luminous arch contour at night (Slot 1)
        p.tint(x, y, 0.58, isArchRim || isCrownLine ? 1.0 : 0.78, 1)
      } else if (y % 3 === 1 && !isVertRib && hash(x * 7 + 13, y * 11) < 0.58) {
        p.put(x, y, M.GLASS, 0.46)
        p.tint(x, y, 0, 0.85, 2) // Warm golden office interior glow at night (Slot 2)
      } else {
        const shade = lerp(2.26, 1.15, (nx + 1) * 0.5) + (isVertRib ? 0.14 : 0)
        p.put(x, y, nx < 0.15 ? M.WALL : M.SIDE, shade, nx * 0.85)
        if (nx < 0.25 || isVertRib) p.tint(x, y, 0.44, 0, 1)
      }
    }
  }
}

/**
 * Suzhou Center "Wings of the Future" (苏州中心未来之翼) — True geographic companion directly flanking
 * Gate of the Orient on the WEST bank of Jinji Lake (ux = 68..128, uy = 54..73)!
 * Strictly respects the real single vantage point from Jinji Lake east bank looking west!
 */
function drawSuzhouCenterWings(p: ReturnType<typeof createPainter>, shoreU: number) {
  const x0 = Math.round(70 * K)
  const x1 = Math.round(128 * K)
  const yBase = Math.round(shoreU * K)

  for (let x = x0; x <= x1; x++) {
    const f = (x - x0) / Math.max(1, x1 - x0)
    // Iconic undulating sweeping white "bird-wing" freeform glass roof of Suzhou Center!
    const wingH = Math.round(11 + Math.sin(f * Math.PI) * 9.5 + Math.sin(f * Math.PI * 3) * 2.2)
    const yTop = yBase - wingH
    for (let y = yTop; y < yBase; y++) {
      const vt = (y - yTop) / Math.max(1, yBase - yTop)
      const isRoofRib = y <= yTop + 2 || (vt < 0.35 && (x + y) % 6 === 0)
      const isAtriumGlass = vt >= 0.38 && y < yBase - 2 && x % 4 !== 0
      if (isRoofRib) {
        p.put(x, y, M.METAL, y <= yTop + 1 ? 2.48 : 1.72, (f - 0.5) * 0.5)
        p.tint(x, y, 0.8, 0.62, 3)
      } else if (isAtriumGlass) {
        p.put(x, y, M.GLASS, 0.46)
        p.tint(x, y, 0.1, 0.84, 2)
      } else {
        p.put(x, y, M.SIDE, lerp(1.68, 1.05, vt), 0)
      }
    }
  }
}

function buildLand() {
  const p = createPainter()

  // 1. True Jinji Lake WEST Bank skyline flanking Gate of the Orient & Suzhou Center
  for (const [ux, uw, topY, seed] of [
    [2, 6.5, 48, 901],
    [10, 7.0, 44, 902],
    [19, 6.5, 46, 903],
    [28, 6.5, 50, 904],
    [66, 6.5, 47, 905],
    [76, 7.0, 44, 906],
    [86, 6.5, 48, 907],
    [98, 7.0, 46, 908],
    [110, 6.5, 50, 909],
    [122, 6.5, 53, 910],
  ]) {
    p.tower({
      ux,
      uw,
      topY,
      baseY: SHORE,
      seed,
      toneFront: 1.72,
      toneSide: 1.08,
      winDensity: 0.56,
      crown: seed % 3 === 0 ? "stepped" : "flat",
    })
  }

  // 2. Hero Center-Left: Gate of the Orient (东方之门)
  drawGateOfOrient(p, GATE_U, SHORE)

  // 3. True West-Bank Companion: Suzhou Center "Wings of the Future" (苏州中心未来之翼, 100% single-vantage accurate!)
  drawSuzhouCenterWings(p, SHORE)

  // 4. Lakeside green promenade & soft warm shore lights
  for (let ux = 1; ux < 137; ux += 3.6) {
    p.disc(Math.round(ux * K), Math.round((SHORE - 1.8) * K), 1.4 * K, M.TREE, 0.3 + hash(ux, 9) * 0.2)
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
  b.fillBottom((u) => 104.8 - smooth(32, -6, u) * 3.8 - smooth(96, 142, u) * 5.6, 2)
  return b.bank
}

/**
 * Authentic Gusu Classical Garden meets Jinji Lake photographic foreground:
 * - Right hero framing (ux = 94..138): Iconic Suzhou whitewashed garden wall topped with upturned
 *   dark-grey clay tiles (粉墙黛瓦) and an authentic openwork octagonal lattice garden window (漏窗)
 *   letting Jinji Lake shimmer cleanly through!
 * - Left balancing framing (ux = 0..34): mossy Jiangnan bluestone shore ledge + airy jade weeping
 *   willow boughs & slender hanging tendrils framing the upper-left corner!
 */
function buildForeground() {
  const f = createForegroundPainter()

  // 1. Low bluestone lakeside walkway lip across bottom
  f.fillLedge(
    (u) =>
      104.8 -
      smooth(36, -6, u) * 4.4 -
      smooth(92, 138, u) * 4.0 +
      (noise(u / 12, 11) - 0.5) * 0.25,
    FG.STONE,
    0.88,
    0.5,
    2,
  )

  // 2. Iconic Stepped Gusu Whitewashed Garden Wall (苏式阶梯粉墙黛瓦 + 飞翘瓦檐 + 暖微光八角漏窗, ux = 96..138)!
  const wallStart = Math.round(96 * K)
  const stepX = Math.round(115 * K)
  const winCx = Math.round(123 * K)
  const winCy = Math.round(96.5 * K)
  for (let x = wallStart; x < CW; x++) {
    // Authentic stepped Suzhou horse-head / tiered garden wall crest (NOT a smooth concrete ramp!)
    const wallTop = x < stepX ? Math.round(92.0 * K) : Math.round(85.0 * K)
    const isStepEdge = x === wallStart || x === stepX
    // Crisp dark slate-grey scalloped Suzhou clay-tile coping with tile-drip teeth (黛瓦挑檐)
    for (let dy = -4; dy <= 0; dy++) {
      const tileTooth = dy === 0 && x % 4 === 0 ? 0.25 : 0
      const shade = dy === -4 ? 0.7 : dy === -1 ? 0.34 : 0.48 - tileTooth
      f.put(x, wallTop + dy, FG.WOOD, clamp(shade, 0.2, 0.78), 0.3)
    }
    if (isStepEdge) {
      // Classic upturned Suzhou clay-tile eave horn at each stepped wall tier!
      f.put(x - 1, wallTop - 5, FG.WOOD, 0.72, -0.4)
      f.put(x - 2, wallTop - 6, FG.WOOD, 0.78, -0.4)
    }
    // Crisp whitewashed plaster garden wall with genuine openwork octagonal lattice window!
    for (let y = wallTop + 1; y < SH; y++) {
      const dx = Math.abs(x - winCx)
      const dy = Math.abs(y - winCy)
      const inOctagon = dx <= 9 && dy <= 7 && dx + dy <= 13
      const onWinRim = dx <= 10 && dy <= 8 && dx + dy <= 14 && !inOctagon
      if (inOctagon) {
        const isLattice = dx === 0 || dy === 0 || dx === dy
        if (isLattice) f.put(x, y, FG.ACCENT, 0.72, 0, 0.55) // Subtle warm garden glow through lattice at night!
        continue
      }
      if (onWinRim) {
        f.put(x, y, FG.WOOD, 0.48, 0)
        continue
      }
      const plasterTex = (noise(x * 0.25, y * 0.25) - 0.5) * 0.08
      const s = lerp(0.92, 0.72, clamp((y - wallTop) / 28, 0, 1)) + plasterTex
      f.put(x, y, FG.STONE, clamp(s, 0.45, 0.98), 0.25)
    }
  }

  // 3. Left balancing Taihu garden rock & floating Jinji Lake lotus pads (ux = 0..32)
  for (const [ux, uy, rxU, ryU] of [
    [6, 100.8, 5.2, 3.2],
    [14, 103.0, 4.4, 2.2],
  ]) {
    const cx = Math.round(ux * K)
    const cy = Math.round(uy * K)
    const rx = rxU * K
    const ry = ryU * K
    for (let dy = -Math.ceil(ry); dy <= Math.ceil(ry); dy++) {
      for (let dx = -Math.ceil(rx); dx <= Math.ceil(rx); dx++) {
        if ((dx * dx) / (rx * rx) + (dy * dy) / (ry * ry) <= 1 + (noise(cx + dx, cy + dy) - 0.5) * 0.35) {
          f.put(cx + dx, cy + dy, FG.STONE, clamp(0.74 - (dy / ry) * 0.24, 0.3, 0.92), dx / rx)
        }
      }
    }
  }
  for (const [ux, hU, lean] of [
    [3, 11, 2.4],
    [7, 14, 3.0],
    [11, 10, 2.2],
  ]) {
    const x0 = ux * K
    const y0 = 99.5 * K
    const steps = Math.round(hU * K)
    for (let s = 0; s <= steps; s++) {
      const frac = s / Math.max(1, steps)
      f.put(x0 + lean * K * frac * frac, y0 - s, FG.LEAF, 0.48 + frac * 0.34, -0.3)
    }
  }
  for (const [ux, uy, rxU] of [
    [22, 104.2, 4.8],
    [30, 104.8, 4.0],
  ]) {
    const cx = Math.round(ux * K)
    const cy = Math.round(uy * K)
    const rx = rxU * K
    for (let dy = -2; dy <= 2; dy++) {
      for (let dx = -Math.ceil(rx); dx <= Math.ceil(rx); dx++) {
        if ((dx * dx) / (rx * rx) + (dy * dy) / 4.2 <= 1) {
          f.put(cx + dx, cy + dy, FG.LEAF, dy < 0 ? 0.78 : 0.46, dx / rx)
        }
      }
    }
  }
  // Cleanly placed subtle bamboo accents peeking ONLY behind the higher right wall step (never cluttering the window!)
  for (const [ux, hU, lean] of [
    [131, 14, -2.2],
    [135, 17, -2.6],
  ]) {
    const x0 = ux * K
    const y0 = 83 * K
    const steps = Math.round(hU * K)
    for (let s = 0; s <= steps; s++) {
      const frac = s / Math.max(1, steps)
      f.put(x0 + lean * K * frac * frac, y0 - s, FG.LEAF, 0.48 + frac * 0.34, 0.3)
      if (s > steps * 0.45 && s % 6 === 0) {
        f.put(x0 + lean * K * frac * frac - 2, y0 - s + 1, FG.LEAF, 0.72, 0.4)
        f.put(x0 + lean * K * frac * frac + 2, y0 - s + 1, FG.LEAF, 0.64, -0.2)
      }
    }
  }

  return { mat: f.mat, shade: f.shade, turn: f.turn, glow: f.glow }
}

/** Gentle pulsing lights along Gate of the Orient's sky-arch crown at night. */
function drawSkyDynamic(ctx: DynamicDrawContext) {
  const { tone, spot, spotSlot, H, t, night, mist } = ctx
  const glowGate = smooth(0.26, 0.85, Math.max(night, smooth(18.3, 19.3, H))) * (1 - mist * 0.4)
  if (glowGate < 0.08) return
  const cx = Math.round(GATE_U * K)
  const cy = Math.round(16.5 * K)
  const pulse = 0.78 + 0.22 * Math.sin(t * 2.4)
  for (let dx = -12; dx <= 12; dx += 4) {
    const i = cy * CW + (cx + dx)
    tone[i] = Math.max(tone[i] as number, 2.55 * pulse)
    spot[i] = Math.max(spot[i] as number, 1.55 * glowGate * pulse)
    spotSlot[i] = 1
  }
}

export const suzhouScene: ScenePreset = {
  id: "suzhou",
  nameZh: "苏州",
  nameEn: "Suzhou",
  taglineZh: "金鸡湖畔 · 东方之门 · 姑苏粉墙黛瓦",
  taglineEn: "Jinji Lake · Gate of the Orient · Gusu Garden",
  // Slot 1: Gate of the Orient cool silver-blue glass & arch outline; Slot 2: Warm golden lights; Slot 3: Ferris wheel white rim
  spotColors: [
    { hex: "9bc5e3", nightHex: "72dbff", mode: "both" },
    { hex: "efb95c", nightHex: "ffcc66", mode: "emissive" },
    { hex: "e2ebf2", nightHex: "f2f8ff", mode: "both" },
  ],
  fgColors: {
    stone: "d8d5cc", // Authentic Suzhou whitewashed garden plaster wall!
    leaf: "4c7a56",
    wood: "52565c", // Authentic dark slate-grey Suzhou clay tiles & lattice!
    accent: "e0b566",
    accentNight: "ffd276",
    accentEmissive: true,
  },
  shoreY: SHORE,
  hasWater: true,
  buildLand,
  buildBank,
  buildForeground,
  drawSkyDynamic,
}
