import { clamp, CW, hash, K, lerp, noise, SH, smooth, unit } from "../core"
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
 * Beijing — True Eye-Level Elevation & Architectural Proportion of the Forbidden City Northwest
 * Corner Tower (故宫西北角楼 · 纯正人眼平视形态与四角飞檐):
 * Key eye-level visual hallmarks matching the reference photo:
 * 1. Flat, broad, shallow-pitched roofs (NO tall tent-like bird's-eye roof planes!) separated by
 *    crisp dark dougong eaves shadows so the vertical vermilion halls stand tall & stately.
 * 2. Wide, stately L-shaped GREY-tiled VERMILION-column corner pavilion (宽幅曲尺角亭, ~86px wide)
 *    with a low graceful concave tile roof (~11px tall) vs. tall vermilion colonnade (~13px tall),
 *    and unmistakable upturned FLYING EAVES (四角飞檐) flaring sharply at all outer & front corners!
 * 3. Layered Northwest Corner Tower with three sleek, densely stacked golden roof tiers bristling
 *    with prominent upturned wing-eave tips above a tall vermilion palace hall and grey crenelated wall.
 */
const CORNER_U = 53
const SHORE_APEX = 74.0

/** Gentle eye-level V-shaped waterline (protrudes cleanly at CORNER_U without looking top-down). */
function shoreAt(ux: number): number {
  if (ux >= CORNER_U) {
    const f = clamp((ux - CORNER_U) / (138 - CORNER_U), 0, 1)
    return SHORE_APEX - f * 2.8
  }
  const f = clamp((CORNER_U - ux) / CORNER_U, 0, 1)
  return SHORE_APEX - f * 2.0
}

/** Draws a lush, billowing Beijing weeping willow / scholar-tree cluster (垂柳与国槐树冠). */
function drawWillowCluster(
  p: ReturnType<typeof createPainter>,
  cxU: number,
  topU: number,
  baseU: number,
  rxU: number,
  seed: number,
  droopBias = 0,
) {
  const cx = Math.round(cxU * K)
  const yTop = Math.round(topU * K)
  const yBot = Math.round(baseU * K)
  const rx = rxU * K
  const ry = Math.max(4, (yBot - yTop) * 0.56)
  const cy = yTop + ry

  for (let y = yTop - 3; y <= yBot; y++) {
    for (let x = Math.round(cx - rx - 4); x <= Math.round(cx + rx + 4); x++) {
      const dx = (x - cx) / Math.max(1, rx)
      const dy = (y - cy) / Math.max(1, ry)
      const edgeNoise = (noise(x * 0.14 + seed, y * 0.14 + seed * 0.7) - 0.5) * 0.52
      if (dx * dx + dy * dy <= 1.0 + edgeNoise && y <= yBot) {
        const sunFace = lerp(0.2, 0.58, clamp((dx + 1) * 0.5, 0, 1))
        const dapple = (noise(x * 0.35 + seed, y * 0.32) - 0.5) * 0.32
        const topLight = dy < -0.25 ? 0.18 : 0
        p.put(x, y, M.TREE, clamp(sunFace + dapple + topLight, 0.08, 0.85), clamp(dx * 0.7, -1, 1))
      }
    }
  }

  for (let x = Math.round(cx - rx * 0.92); x <= Math.round(cx + rx * 0.92); x += 2) {
    const dx = (x - cx) / Math.max(1, rx)
    if (Math.abs(dx) > 0.95) continue
    const strandTop = Math.round(cy + (hash(x, seed) - 0.3) * ry * 0.55)
    const strandBot = Math.min(yBot, Math.round(yBot - hash(x * 3, seed + 5) * 4))
    for (let y = strandTop; y <= strandBot; y++) {
      const sway = Math.round(Math.sin(y * 0.22 + x * 0.3) * 0.6 + droopBias * ((y - strandTop) / 14))
      if ((y + x) % 3 !== 0) {
        p.put(x + sway, y, M.TREE, 0.22 + hash(x, y) * 0.24, dx * 0.4)
      }
    }
  }
}

/**
 * Draws a SLEEK, EYE-LEVEL imperial golden roof tier (平视扁薄飞檐层):
 * Deliberately shallow in vertical thickness (6..8px) with wide sweeping concave silhouette,
 * dramatic upturned wing-eave tips (飞翘翼角), and a crisp dark dougong eaves shadow underneath!
 */
function drawEyeLevelGoldenRoof(
  p: ReturnType<typeof createPainter>,
  cx: number,
  yTop: number,
  height: number,
  topLeftW: number,
  botLeftW: number,
  topRightW: number,
  botRightW: number,
  opts?: { lift?: number; rightDrop?: number; leftDrop?: number; ornament?: boolean; frontBeak?: boolean },
) {
  const liftAmt = opts?.lift ?? 9.5
  const rightDrop = opts?.rightDrop ?? 1.8
  const leftDrop = opts?.leftDrop ?? 0.9

  for (let j = 0; j < height; j++) {
    const t = j / Math.max(1, height - 1)
    const curve = Math.pow(t, 1.38)
    const lw = Math.round(lerp(topLeftW, botLeftW, curve))
    const rw = Math.round(lerp(topRightW, botRightW, curve))

    for (let dx = -lw; dx <= rw; dx++) {
      const x = cx + dx
      const isRight = dx >= 0
      const wingW = isRight ? Math.max(1, rw) : Math.max(1, lw)
      const f = Math.abs(dx) / wingW
      const isTip = isRight ? dx >= rw - 1 : dx <= -lw + 1

      // Gentle eye-level convergence (near-tall, far-low)
      const perspDrop = Math.round(f * (isRight ? rightDrop : leftDrop))
      // Crisp, graceful upturned flying eaves flaring upward along the outer 38% of the roof
      const eaveLift =
        t > 0.45 && f > 0.58
          ? Math.round(Math.pow((f - 0.58) / 0.42, 1.25) * (t - 0.35) * liftAmt)
          : 0
      const py = yTop + j + perspDrop - eaveLift

      const isRidge = j === 0 && (isRight ? dx <= topRightW + 1 : dx >= -topLeftW - 1)
      const isCenterHip = Math.abs(dx) <= 1 && j > 0
      const isOuterHip = Math.abs(dx - (isRight ? rw : -lw)) <= 1 && j > 0
      const isRib = Math.abs(dx) % 3 === 0 && !isRidge && !isTip && !isCenterHip

      // Deep dark dougong eaves shadow band directly below the thin flat eye-level eave line!
      if (j === height - 1 && !isTip) {
        p.put(x, py + 1, M.SIDE, 0.25, 0)
        p.put(x, py + 2, M.SIDE, 0.38, 0)
      }

      let tone = isRight ? lerp(2.3, 1.72, f * 0.45) : lerp(1.5, 1.02, f * 0.45)
      if (isRib) tone -= 0.22
      if (isRidge || isCenterHip) tone = 2.52
      else if (isOuterHip) tone = isRight ? 2.32 : 1.85
      else if (isTip) tone = isRight ? 2.25 : 1.72

      p.put(x, py, isRight ? M.ROOF : M.SIDE, clamp(tone, 0.55, 2.55), isRight ? 0.8 : -0.75)
      p.tint(
        x,
        py,
        isRidge || isCenterHip || isTip ? 0.98 : isRight ? 0.94 : 0.8,
        isRidge || isCenterHip ? 0.92 : isRight ? 0.74 : 0.52,
        1,
      )
    }
  }

  // Extra razor-sharp upturned corner tip pixels (飞檐翅尖) poking delicately into the sky!
  const leftTipY = yTop + height - 1 + Math.round(leftDrop) - Math.round(0.65 * liftAmt)
  const rightTipY = yTop + height - 1 + Math.round(rightDrop) - Math.round(0.65 * liftAmt)
  for (const [tx, ty, dir] of [
    [cx - botLeftW - 1, leftTipY - 1, -1],
    [cx + botRightW + 1, rightTipY - 1, 1],
  ]) {
    p.put(tx, ty, M.ROOF, 2.38, dir * 0.8)
    p.tint(tx, ty, 0.96, 0.85, 1)
    p.put(tx + dir, ty - 1, M.ROOF, 2.48, dir * 0.8)
    p.tint(tx + dir, ty - 1, 0.96, 0.88, 1)
  }

  // Optional protruding front corner flying eave beak facing straight out toward the viewer
  if (opts?.frontBeak) {
    const by = yTop + height - 1
    p.put(cx, by + 1, M.ROOF, 2.52, 0)
    p.put(cx - 1, by, M.ROOF, 2.35, -0.3)
    p.put(cx + 1, by, M.ROOF, 2.48, 0.3)
    p.tint(cx, by + 1, 0.98, 0.92, 1)
  }

  if (opts?.ornament) {
    for (const [rx, ry] of [
      [cx - topLeftW, yTop + Math.round(leftDrop * 0.3)],
      [cx + topRightW, yTop + Math.round(rightDrop * 0.4)],
    ]) {
      p.put(rx, ry - 1, M.ROOF, 2.5, 0)
      p.put(rx, ry - 2, M.ROOF, 2.35, 0)
      p.tint(rx, ry - 1, 0.96, 0.9, 1)
      p.tint(rx, ry - 2, 0.94, 0.85, 1)
    }
  }
}

/** Compact eye-level projecting gable triangle (歇山山花面) nestled cleanly between thin roof tiers. */
function drawAngledGable(
  p: ReturnType<typeof createPainter>,
  cx: number,
  yPeak: number,
  height: number,
  leftHalfW: number,
  rightHalfW: number,
  sunlit: boolean,
) {
  for (let j = 0; j < height; j++) {
    const t = j / Math.max(1, height - 1)
    const lw = Math.max(1, Math.round(leftHalfW * t))
    const rw = Math.max(1, Math.round(rightHalfW * t))
    for (let dx = -lw; dx <= rw; dx++) {
      const x = cx + dx
      const y = yPeak + j
      const isBarge = dx <= -lw + 1 || dx >= rw - 1
      if (isBarge) {
        p.put(x, y, M.ROOF, sunlit ? 2.45 : 1.92, sunlit ? 0.6 : -0.6)
        p.tint(x, y, 0.96, 0.86, 1)
      } else if (j === height - 1) {
        p.put(x, y, sunlit ? M.WALL : M.SIDE, sunlit ? 1.55 : 1.05, 0)
        p.tint(x, y, 0.92, 0.3, 2)
      } else {
        const pattern = (dx + j) % 2 === 0 ? 0.14 : -0.08
        p.put(x, y, sunlit ? M.WALL : M.SIDE, (sunlit ? 1.18 : 0.74) + pattern, sunlit ? 0.45 : -0.45)
        p.tint(x, y, sunlit ? 0.94 : 0.8, 0.24, 2)
      }
    }
  }
  p.put(cx, yPeak - 1, M.ROOF, 2.52, 0)
  p.tint(cx, yPeak - 1, 0.96, 0.9, 1)
}

/**
 * Draws a stately eye-level 3/4 corner palace story:
 * Crisp vertical vermilion facade with a prominent central corner pillar, broader shaded left face,
 * and foreshortened sunlit right face tapering gently downward toward the eye-level horizon.
 */
function drawCornerStory(
  p: ReturnType<typeof createPainter>,
  cx: number,
  yTop: number,
  yBot: number,
  leftW: number,
  rightW: number,
  bayLeft: number,
  bayRight: number,
  rightDrop = 1.6,
) {
  for (let dx = -leftW; dx <= rightW; dx++) {
    const x = cx + dx
    const isRight = dx >= 0
    const wingW = isRight ? Math.max(1, rightW) : Math.max(1, leftW)
    const f = Math.abs(dx) / wingW
    const topDrop = Math.round(f * (isRight ? rightDrop : rightDrop * 0.45))
    const botDrop = Math.round(f * (isRight ? rightDrop * 0.4 : rightDrop * 0.2))
    const colTop = yTop + topDrop
    const colBot = yBot + botDrop
    const absDx = Math.abs(dx)
    const bay = isRight ? bayRight : bayLeft
    const isCornerPillar = absDx <= 1
    const isPillar = isCornerPillar || absDx === wingW || absDx % bay === 0

    for (let y = colTop; y < colBot; y++) {
      const isDougong = y <= colTop + 1
      if (isDougong) {
        const bracket = absDx % 2 === 0
        p.put(x, y, M.SIDE, bracket ? (isRight ? 1.42 : 0.95) : 0.35, isRight ? 0.4 : -0.4)
        if (bracket) p.tint(x, y, 0.72, 0.24, 2)
        continue
      }
      const isWin = !isPillar && y >= colTop + 2 && y <= colBot - 2 && absDx % bay >= 1
      if (isWin) {
        p.put(x, y, M.GLASS, isRight ? 0.56 : 0.42)
        p.tint(x, y, 0.34, 0.92, 1)
      } else {
        const shade = isCornerPillar
          ? 1.94
          : isRight
            ? isPillar
              ? 1.74
              : 1.56
            : isPillar
              ? 1.2
              : 0.98
        p.put(x, y, isRight ? M.WALL : M.SIDE, shade, isRight ? 0.68 : -0.68)
        p.tint(x, y, isRight ? 0.96 : 0.84, 0.28, 2)
      }
    }
  }
}

/**
 * Draws the complete EYE-LEVEL Forbidden City Northwest Corner ensemble:
 * Shallow, wide, sleek horizontal roof profiles + dramatic upturned corner flying eaves on both
 * the wide L-shaped foreground pavilion AND the triple-tiered Northwest Corner Tower above!
 */
function drawCornerEnsemble(p: ReturnType<typeof createPainter>) {
  const cx = Math.round(CORNER_U * K)

  // --- LAYER 1: Weathered GREY crenelated Forbidden City defensive walls folding at 90° ---
  const wallTopAt = (x: number) => {
    const ux = unit(x)
    if (ux >= CORNER_U) {
      const f = clamp((ux - CORNER_U) / (138 - CORNER_U), 0, 1)
      return Math.round((50.2 + f * 4.8) * K)
    }
    const f = clamp((CORNER_U - ux) / CORNER_U, 0, 1)
    return Math.round((50.2 + f * 3.8) * K)
  }

  for (let x = 0; x < CW; x++) {
    const isRight = x >= cx
    const wTop = wallTopAt(x)
    const yWater = Math.round(shoreAt(unit(x)) * K)
    const isCornerEdge = Math.abs(x - cx) <= 1
    for (let y = wTop - 2; y < yWater; y++) {
      if (y < wTop) {
        const step = isRight ? 3 : 4
        const merlon = Math.floor(Math.abs(x - cx) / step) % 2 === 0
        if (!merlon) continue
        p.put(x, y, isRight ? M.WALL : M.SIDE, isRight ? 1.88 : 1.24, isRight ? 0.55 : -0.55)
        continue
      }
      const course = y % 4 === 0 ? -0.13 : 0
      const brick = ((x >> 2) + (y >> 2)) % 3 === 0 ? -0.09 : 0.06
      const baseL = isCornerEdge ? 1.88 : isRight ? 1.62 : 0.98
      p.put(x, y, isRight ? M.WALL : M.SIDE, clamp(baseL + course + brick, 0.58, 1.92), isRight ? 0.65 : -0.62)
    }
  }

  // --- LAYER 2: Eye-Level Northwest Corner Tower (tall vermilion hall + sleek densely-stacked flying-eave tiers!) ---
  // Tall, proud VERMILION main lower hall clearly visible above the grey crenelated wall (uy = 42.5..51)
  drawCornerStory(p, cx, Math.round(42.8 * K), Math.round(51.2 * K), 21, 16, 5, 4, 1.8)

  // Tier 1: Sleek, thin (height = 8px) eye-level sweeping golden eave + side wing flying eaves!
  drawEyeLevelGoldenRoof(p, cx, Math.round(39.0 * K), 8, 15, 31, 12, 24, {
    lift: 10.5,
    rightDrop: 2.0,
    leftDrop: 1.0,
    ornament: true,
    frontBeak: true,
  })
  // Side projecting porch wings with crisp upturned flying tips
  drawEyeLevelGoldenRoof(p, cx - 18, Math.round(40.0 * K), 6, 3, 13, 2, 9, { lift: 9.0, rightDrop: 0.6, leftDrop: 1.0 })
  drawEyeLevelGoldenRoof(p, cx + 14, Math.round(40.6 * K), 6, 2, 8, 3, 11, { lift: 9.5, rightDrop: 1.5, leftDrop: 0.5 })
  // Pair of compact 3/4 gables flanking the corner ridge
  drawAngledGable(p, cx - 7, Math.round(38.8 * K), 6, 7, 5, false)
  drawAngledGable(p, cx + 6, Math.round(39.2 * K), 6, 4, 6, true)

  // Tier 2: Crisp dark eaves shadow + compact vermilion gallery + thin sweeping Tier 2 golden roof (height = 7px)
  drawCornerStory(p, cx, Math.round(34.6 * K), Math.round(39.2 * K), 14, 11, 4, 3, 1.4)
  drawEyeLevelGoldenRoof(p, cx, Math.round(31.2 * K), 7, 9, 23, 7, 18, {
    lift: 10.5,
    rightDrop: 1.8,
    leftDrop: 0.9,
    ornament: true,
    frontBeak: true,
  })
  drawAngledGable(p, cx - 5, Math.round(31.2 * K), 5, 5, 4, false)
  drawAngledGable(p, cx + 4, Math.round(31.5 * K), 5, 4, 5, true)

  // Tier 3: Compact upper lantern story + sleek pyramidal golden crown (height = 7px) + gilt-bronze finial
  drawCornerStory(p, cx, Math.round(28.4 * K), Math.round(31.4 * K), 7, 5, 3, 3, 0.8)
  drawEyeLevelGoldenRoof(p, cx, Math.round(25.0 * K), 7, 1, 13, 1, 11, {
    lift: 9.5,
    rightDrop: 1.2,
    leftDrop: 0.6,
    frontBeak: true,
  })
  const yFinial = Math.round(22.6 * K)
  p.line(cx, yFinial, cx, Math.round(25.2 * K), M.METAL, 2.55, 2, 0)
  p.disc(cx, yFinial + 2, 1.3, M.METAL, 2.6, 0)
  for (let y = yFinial; y <= yFinial + 4; y++) {
    for (let dx = -1; dx <= 1; dx++) p.tint(cx + dx, y, 0.98, 0.95, 1)
  }

  // --- LAYER 3: Lush weeping willow groves framing the wide pavilion & receding embankments ---
  drawWillowCluster(p, 4, 46.5, 67.8, 9.0, 11, -0.3)
  drawWillowCluster(p, 15, 49.0, 68.2, 8.5, 23, -0.1)
  drawWillowCluster(p, 25, 54.0, 68.5, 6.2, 37, 0.1)
  // Right iconic tall weeping willows hugging the outer wall just beyond the wider pavilion right wing!
  drawWillowCluster(p, 87, 45.5, 67.5, 9.0, 51, 0.35)
  drawWillowCluster(p, 99, 47.2, 67.0, 10.0, 63, 0.3)
  drawWillowCluster(p, 112, 49.0, 66.8, 9.5, 77, 0.2)
  drawWillowCluster(p, 125, 47.8, 66.5, 10.2, 89, 0.15)
  drawWillowCluster(p, 136, 48.8, 66.2, 8.5, 97, 0.1)

  // --- LAYER 4: WIDE, EYE-LEVEL L-shaped Corner Pavilion (宽幅平视灰瓦红柱曲尺角亭 + 四角飞檐!) ---
  // Notice the authentic eye-level elevation ratio matching the photo:
  // - Wide horizontal stretch: leftSpan = 44px, rightSpan = 42px (total width ~86px!)
  // - Tall stately vermilion colonnade: ~13px high (uy = 60.8..67.6)
  // - Low, graceful concave grey-tile roof: ONLY ~10..11px tall (uy = 55.2..60.8) — ZERO top-down tent look!
  // - Prominent upturned FLYING EAVES (四角飞檐) flaring sharply at both outer wing tips AND the front corner!
  const pavCornerX = cx
  const leftSpan = 44
  const rightSpan = 42
  const pavRidgeCenter = Math.round(54.8 * K)
  const pavEaveCenter = Math.round(60.6 * K)
  const pavBaseCenter = Math.round(67.6 * K)

  // 4a. Wide, stately rhythmic VERMILION colonnade (taller than the low eye-level roof!)
  for (let x = pavCornerX - leftSpan + 5; x <= pavCornerX + rightSpan - 5; x++) {
    const isRight = x >= pavCornerX
    const wingSpan = isRight ? rightSpan : leftSpan
    const f = Math.abs(x - pavCornerX) / wingSpan
    const colBot = Math.round(pavBaseCenter - f * (isRight ? 0.8 : 0.5))
    const colTop = Math.round(pavEaveCenter + 1 + f * (isRight ? 2.2 : 1.1))

    const relX = Math.abs(x - pavCornerX)
    const isCornerPost = relX <= 1
    const pillarStep = isRight ? (f > 0.55 ? 4 : 5) : 6
    const isPillar = isCornerPost || relX % pillarStep === 0
    const isRailRow = (y: number) => y === colBot - 3 || y === colBot - 1
    const isLintel = (y: number) => y <= colTop + 1

    for (let y = colTop; y < colBot; y++) {
      if (isLintel(y)) {
        // Dark underside eave shadow + painted vermilion crossbeam
        p.put(x, y, M.SIDE, y === colTop ? 0.3 : isRight ? 1.28 : 0.92, isRight ? 0.5 : -0.5)
        if (y > colTop) p.tint(x, y, 0.85, 0.22, 2)
      } else if (isPillar) {
        const shade = isCornerPost ? 1.94 : isRight ? 1.78 : 1.16
        p.put(x, y, isRight ? M.WALL : M.SIDE, shade, isRight ? 0.62 : -0.58)
        p.tint(x, y, isRight ? 0.96 : 0.85, 0.28, 2)
      } else if (isRailRow(y)) {
        p.put(x, y, isRight ? M.WALL : M.SIDE, isRight ? 1.52 : 0.98, 0)
        p.tint(x, y, 0.88, 0.22, 2)
      } else {
        const isLantern = y >= colTop + 3 && y <= colTop + 5 && relX % 10 === 2
        if (isLantern) {
          p.put(x, y, M.GLASS, 0.5)
          p.tint(x, y, 0.16, 0.94, 1)
        } else {
          p.put(x, y, M.SIDE, isRight ? 0.44 : 0.3, 0)
        }
      }
    }
  }

  // 4b. Low, sleek eye-level GREY clay-tile roof (~11px tall, 86px wide) with dramatic FOUR-CORNER FLYING EAVES!
  for (let x = pavCornerX - leftSpan; x <= pavCornerX + rightSpan; x++) {
    const isRight = x >= pavCornerX
    const wingSpan = isRight ? rightSpan : leftSpan
    const f = Math.abs(x - pavCornerX) / wingSpan

    // Long, low horizontal main ridge on both wings before sweeping gracefully down to the outer flying eaves
    const hipCutoff = isRight ? 0.66 : 0.7
    // Gentle eye-level downward convergence along the receding right & left ridge lines
    const ridgeY = pavRidgeCenter + f * (isRight ? 3.2 : 1.6)
    const eaveBaseY = pavEaveCenter + 1 + f * (isRight ? 2.2 : 1.1)

    // Smooth concave sweep from hip ridge down to the flaring outer corner eave
    const topY =
      f < hipCutoff
        ? Math.round(ridgeY)
        : Math.round(lerp(ridgeY, eaveBaseY - 2, Math.pow((f - hipCutoff) / (1 - hipCutoff), 0.9)))

    // Prominent upturned FLYING EAVES (飞檐翘角) at BOTH outer corners (f > 0.72) AND protruding front center corner!
    const outerLift = f > 0.72 ? Math.round(Math.pow((f - 0.72) / 0.28, 1.35) * 4.8) : 0
    const frontCornerLift = f < 0.1 ? Math.round((1 - f / 0.1) * 1.5) : 0
    const botY = Math.round(eaveBaseY - outerLift + (f < 0.06 ? 1 : 0))
    const finalTopY = Math.min(botY, topY - Math.round(outerLift * 0.45) - frontCornerLift)

    for (let y = finalTopY; y <= botY; y++) {
      const vt = (y - finalTopY) / Math.max(1, botY - finalTopY)
      const isCornerHip = Math.abs(x - pavCornerX) <= 1 // Sharp 3D corner crease ridge
      const isTopRidge = y <= finalTopY + 1 && f < hipCutoff
      const isOuterHip = f >= hipCutoff && y <= finalTopY + 1
      const isEaveEdge = y === botY
      const isTileRib = (x + Math.round(vt * 2)) % 3 === 0

      // Authentic dark-grey clay-tile pavilion roof (soft natural 3D fold, NEVER washed-out pale white or knife-cut seam!)
      let shade = isRight ? lerp(1.78, 1.38, vt) : lerp(1.26, 0.94, vt)
      if (isTileRib && !isTopRidge && !isOuterHip) shade -= 0.18
      if (isCornerHip || isTopRidge || isOuterHip) shade = isRight ? 2.12 : 1.72
      if (isEaveEdge) shade = isRight ? 0.96 : 0.66

      p.put(x, y, isRight ? M.ROOF : M.SIDE, clamp(shade, 0.5, 2.2), isRight ? 0.55 : -0.5)
      if (isCornerHip || isTopRidge || isOuterHip) {
        p.tint(x, y, 0.42, 0.14, 3)
      }
    }
  }

  // Crisp flying-eave corner wing tips (角亭左右飞檐尖翘起 + 正中前飞檐翘尖) extending cleanly into the sky!
  const leftWingTipX = pavCornerX - leftSpan - 1
  const leftWingTipY = Math.round(pavEaveCenter + 1 + 1.1 - 4.8)
  const rightWingTipX = pavCornerX + rightSpan + 1
  const rightWingTipY = Math.round(pavEaveCenter + 1 + 2.2 - 4.8)
  for (const [tx, ty, dir, lit] of [
    [leftWingTipX, leftWingTipY, -1, false],
    [rightWingTipX, rightWingTipY, 1, true],
  ] as Array<[number, number, number, boolean]>) {
    p.put(tx, ty, lit ? M.ROOF : M.SIDE, lit ? 2.42 : 1.88, dir * 0.8)
    p.tint(tx, ty, 0.55, 0.15, 3)
    p.put(tx + dir, ty - 1, lit ? M.ROOF : M.SIDE, lit ? 2.5 : 1.98, dir * 0.8)
    p.tint(tx + dir, ty - 1, 0.62, 0.18, 3)
    p.put(tx + dir * 2, ty - 2, M.ROOF, lit ? 2.48 : 2.05, dir * 0.8)
    p.tint(tx + dir * 2, ty - 2, 0.62, 0.18, 3)
    // Dark bracket shadow tucked right beneath the upturned flying tip
    p.put(tx, ty + 1, M.SIDE, 0.45, 0)
  }
  // Subtle forward-pointing flying eave finial at the sharp center front corner of the L-pavilion
  p.put(pavCornerX, pavEaveCenter + 2, M.ROOF, 2.48, 0)
  p.put(pavCornerX - 1, pavEaveCenter + 1, M.ROOF, 2.22, -0.4)
  p.put(pavCornerX + 1, pavEaveCenter + 1, M.ROOF, 2.45, 0.4)
  p.tint(pavCornerX, pavEaveCenter + 2, 0.6, 0.16, 3)

  // --- LAYER 5: Eye-level pale granite moat embankment with gentle V-shaped corner into Tongzi River ---
  for (let x = 0; x < CW; x++) {
    const ux = unit(x)
    const isRight = x >= pavCornerX
    const yWater = Math.round(shoreAt(ux) * K)
    const dist = Math.abs(ux - CORNER_U)
    const recede = clamp(dist / (isRight ? 85 : 53), 0, 1)

    const parapetTop = Math.round((67.3 - recede * 0.2) * K)
    const stoneTop = Math.round((69.2 - recede * 0.6) * K)

    for (let y = parapetTop; y < stoneTop; y++) {
      const isCap = y === parapetTop
      const shade = isCap ? (isRight ? 1.92 : 1.56) : isRight ? 1.46 : 1.12
      p.put(x, y, isRight ? M.WALL : M.SIDE, shade, isRight ? 0.4 : -0.4)
    }

    for (let y = stoneTop; y < yWater; y++) {
      const course = (y - stoneTop) % 3 === 0 ? -0.16 : 0
      const jointStep = isRight ? 6 : 8
      const joint = (x + (y % 6 < 3 ? 0 : 3)) % jointStep === 0 ? -0.14 : 0
      // Softly transitioned sunlit granite embankment (NO harsh vertical knife-edge split at center!)
      const cornerBlend = smooth(0, 6, Math.abs(x - pavCornerX))
      const baseStone = isRight ? lerp(1.88, 2.08, cornerBlend) : lerp(1.84, 1.62, cornerBlend)
      const shade = baseStone + course + joint
      p.put(x, y, isRight ? M.WALL : M.SIDE, clamp(shade, 1.05, 2.24), isRight ? 0.45 : -0.42)
      p.tint(x, y, isRight ? 0.82 : 0.68, 0.14, 3)
    }

    if (yWater > 1) {
      const iLip = (yWater - 1) * CW + x
      p.base[iLip] = Math.min(p.base[iLip] as number, 0.45)
    }

    for (let y = yWater; y < SH; y++) {
      p.put(x, y, M.WATER, 1, 0)
    }
  }
}

function buildLand() {
  const p = createPainter()
  drawCornerEnsemble(p)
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
  b.fillBottom(
    (u) => 105.6 - smooth(18, -6, u) * 0.9 - smooth(122, 146, u) * 0.9 + (noise(u / 12, 14) - 0.5) * 0.2,
    2,
  )
  return b.bank
}

/**
 * Authentic Tongzi River North Bank photographic foreground (Dual-side asymmetric framing!):
 * - Left hero framing (ux = 0..40): prominent perspective-receding Beijing carved bluestone canal
 *   balustrade (3 faceted stone望柱 posts shrinking in perspective + openwork carved stone panels
 *   letting the moat water shimmer through) + airy deep-jade weeping willow boughs & long hanging
 *   tendrils framing the upper-left corner (uy = 44..94, well clear of the central Corner Tower!).
 * - Right balancing framing (ux = 104..138): gentle rising bluestone embankment corner, matching
 *   stone post edge, and softer secondary willow wisps wrapping the right frame into a cohesive lens.
 */
function buildForeground() {
  const f = createForegroundPainter()

  // 1. Low sunlit bluestone embankment ledge anchoring the bottom (slightly higher at left & right corners)
  f.fillLedge(
    (u) =>
      105.0 -
      smooth(44, -4, u) * 5.8 -
      smooth(104, 144, u) * 3.8 +
      (noise(u / 11, 14) - 0.5) * 0.3,
    FG.STONE,
    0.86,
    0.48,
    2,
  )
  for (let x = 14; x < CW - 10; x += 22) {
    f.put(x, Math.round(105.8 * K), FG.STONE, 0.28, 0)
  }

  // 2. Left perspective-receding Forbidden City carved bluestone balustrade (ux = 0..38)
  const railEnd = Math.round(37 * K)
  for (let x = 0; x <= railEnd; x++) {
    const t = x / railEnd // 0 = near left edge (tallest), 1 = receding into middle-left bank
    const yTop = Math.round(lerp(88.5 * K, 98.2 * K, Math.pow(t, 0.92)))
    const yMid = Math.round(lerp(94.0 * K, 101.2 * K, t))
    const yBot = Math.round(lerp(99.5 * K, 104.2 * K, t))
    // Top carved stone handrail (寻杖)
    f.put(x, yTop, FG.STONE, 0.94, -0.4)
    f.put(x, yTop + 1, FG.STONE, 0.72, 0.1)
    f.put(x, yTop + 2, FG.STONE, 0.4, 0.5)
    // Slender middle carved stone crossbar (华板横棂) — leaves wide airy gaps above & below!
    f.put(x, yMid, FG.STONE, 0.72, -0.25)
    f.put(x, yMid + 1, FG.STONE, 0.42, 0.35)
    // Lower stone curb plinth (地栿)
    f.put(x, yBot, FG.STONE, 0.82, -0.3)
    f.put(x, yBot + 1, FG.STONE, 0.52, 0.2)
    f.put(x, yBot + 2, FG.STONE, 0.36, 0.4)
  }
  // Openwork carved balustrade vertical balusters (between the 3 main stone posts)
  for (const bxU of [9.5, 13.5, 22.5, 26.5, 31.5]) {
    const bx = Math.round(bxU * K)
    const t = bx / railEnd
    const yTop = Math.round(lerp(88.5 * K, 98.2 * K, Math.pow(t, 0.92))) + 3
    const yBot = Math.round(lerp(99.5 * K, 104.2 * K, t))
    f.rect(bx, yTop, 2, Math.max(2, yBot - yTop), FG.STONE, 0.68, -0.3)
    f.rect(bx + 2, yTop, 1, Math.max(2, yBot - yTop), FG.STONE, 0.38, 0.55)
  }
  // 3 perspective-scaled faceted bluestone newel posts (青石雕花望柱: near -> mid -> far)
  for (const [ux, w, capH] of [
    [3.5, 8, 5],
    [18.0, 6, 4],
    [34.5, 5, 3],
  ]) {
    const px = Math.round(ux * K)
    const t = clamp(px / railEnd, 0, 1)
    const py = Math.round(lerp(88.5 * K, 98.2 * K, Math.pow(t, 0.92))) - capH
    // Carved lotus/cloud finial cap
    f.rect(px + 2, py - 2, Math.max(2, w - 4), 2, FG.STONE, 0.96, -0.45)
    f.rect(px + 1, py, w - 2, 2, FG.STONE, 0.9, -0.35)
    f.rect(px, py + 2, w, 2, FG.STONE, 0.82, -0.2)
    const litW = Math.ceil(w * 0.6)
    for (let y = py + 4; y < SH; y++) {
      for (let dx = 0; dx < w; dx++) {
        const isLit = dx < litW
        f.put(px + dx, y, FG.STONE, isLit ? 0.8 : 0.42, isLit ? -0.6 : 0.65)
      }
    }
  }

  // 3. Right balancing bluestone embankment corner post & short balustrade tail (ux = 114..138)
  const rStart = Math.round(115 * K)
  for (let x = rStart; x < CW; x++) {
    const t = (x - rStart) / (CW - rStart) // 0 = inner end, 1 = right frame edge
    const yTop = Math.round(lerp(100.8 * K, 94.8 * K, t))
    const yBot = Math.round(lerp(104.5 * K, 101.8 * K, t))
    f.put(x, yTop, FG.STONE, 0.88, 0.35)
    f.put(x, yTop + 1, FG.STONE, 0.6, -0.2)
    f.put(x, yBot, FG.STONE, 0.74, 0.3)
    if ((x - rStart) % 9 === 4) {
      f.rect(x, yTop + 2, 2, Math.max(2, yBot - yTop - 2), FG.STONE, 0.56, 0.3)
    }
  }
  // Right framing bluestone post near extreme right corner (ux = 132)
  const rpx = Math.round(132 * K)
  const rpy = Math.round(92.0 * K)
  f.rect(rpx + 1, rpy - 2, 4, 2, FG.STONE, 0.92, 0.4)
  f.rect(rpx, rpy, 6, 2, FG.STONE, 0.84, 0.25)
  for (let y = rpy + 2; y < SH; y++) {
    for (let dx = 0; dx < 6; dx++) {
      const isLit = dx >= 2
      f.put(rpx + dx, y, FG.STONE, isLit ? 0.78 : 0.44, isLit ? 0.6 : -0.6)
    }
  }

  // 4. Airy, graceful deep-jade weeping willow framing curtains (NO floating diagonal brown sticks!)
  const leftWillows: Array<[number, number, number]> = [
    [1.5, 45, 38],
    [4.2, 47, 36],
    [7.2, 49, 34],
    [10.2, 51, 31],
    [13.4, 53, 27],
    [16.8, 55, 23],
    [20.2, 57, 18],
    [23.6, 59, 13],
    [26.5, 61, 8],
  ]
  for (const [ux, topU, lenU] of leftWillows) {
    const x0 = Math.round(ux * K)
    const y0 = Math.round(topU * K)
    const steps = Math.round(lenU * K)
    for (let s = 0; s < steps; s++) {
      const frac = s / Math.max(1, steps)
      const sway = Math.round(Math.sin(s * 0.14 + ux) * 1.6 + frac * 3.2)
      const py = y0 + s
      if (s % 3 !== 2) {
        const sLit = 0.44 + (s % 4 === 0 ? 0.34 : 0.08) + hash(x0, py) * 0.14
        f.put(x0 + sway, py, FG.LEAF, clamp(sLit, 0.25, 0.9), -0.4)
        if (s % 5 === 1 && frac < 0.85) {
          f.put(x0 + sway + (s % 2 === 0 ? 1 : -1), py + 1, FG.LEAF, 0.72, -0.5)
        }
      }
    }
  }

  // Right balancing willow wisps (ux = 118..138, uy = 62..92, clear of temperature & ZERO floating stick!)
  const rightWillows: Array<[number, number, number]> = [
    [136.5, 62, 27],
    [133.2, 64, 24],
    [129.8, 66, 21],
    [126.2, 68, 17],
    [122.4, 70, 14],
    [118.5, 72, 10],
  ]
  for (const [ux, topU, lenU] of rightWillows) {
    const x0 = Math.round(ux * K)
    const y0 = Math.round(topU * K)
    const steps = Math.round(lenU * K)
    for (let s = 0; s < steps; s++) {
      const frac = s / Math.max(1, steps)
      const sway = Math.round(Math.sin(s * 0.15 + ux) * 1.4 - frac * 2.5)
      const py = y0 + s
      if (s % 3 !== 2) {
        const sLit = 0.48 + (s % 4 === 0 ? 0.32 : 0.06) + hash(x0, py) * 0.12
        f.put(x0 + sway, py, FG.LEAF, clamp(sLit, 0.26, 0.9), 0.4)
        if (s % 6 === 2 && frac < 0.82) {
          f.put(x0 + sway - 1, py + 1, FG.LEAF, 0.74, 0.5)
        }
      }
    }
  }

  return { mat: f.mat, shade: f.shade, turn: f.turn, glow: f.glow }
}

/** Warm imperial golden floodlight wash across the Corner Tower & wide L-colonnade lanterns at night. */
function drawSkyDynamic(ctx: DynamicDrawContext) {
  const { tone, spot, spotSlot, H, t, night, mist } = ctx
  const glowGate = smooth(0.28, 0.85, Math.max(night, smooth(18.2, 19.3, H))) * (1 - mist * 0.4)
  if (glowGate < 0.06) return

  const cx = Math.round(CORNER_U * K)
  const shimmer = 0.88 + 0.12 * Math.sin(t * 2.2)

  for (const [lx, ly] of [
    [cx - 16, Math.round(46.0 * K)],
    [cx, Math.round(46.2 * K)],
    [cx + 12, Math.round(46.8 * K)],
    [cx - 10, Math.round(36.8 * K)],
    [cx, Math.round(36.8 * K)],
    [cx + 8, Math.round(37.2 * K)],
    [cx, Math.round(29.8 * K)],
    [cx - 30, Math.round(63.8 * K)],
    [cx - 16, Math.round(63.8 * K)],
    [cx - 4, Math.round(63.8 * K)],
    [cx + 10, Math.round(64.0 * K)],
    [cx + 22, Math.round(64.4 * K)],
    [cx + 32, Math.round(64.8 * K)],
  ]) {
    const i = ly * CW + lx
    tone[i] = Math.max(tone[i] as number, 2.72 * shimmer)
    spot[i] = Math.max(spot[i] as number, 1.48 * glowGate * shimmer)
    spotSlot[i] = 1
  }
}

export const beijingScene: ScenePreset = {
  id: "beijing",
  nameZh: "北京",
  nameEn: "Beijing",
  taglineZh: "故宫西北角楼 · 曲尺游廊 · 筒子河",
  taglineEn: "Forbidden City Corner Tower · Colonnade · Tongzi Moat",
  spotColors: [
    { hex: "dea834", nightHex: "ffcb5c", mode: "both" },
    { hex: "c43a2f", nightHex: "d64b3b", mode: "pigment" },
    { hex: "ede6d6", nightHex: "cfc7b6", mode: "pigment" },
  ],
  fgColors: {
    stone: "a8a499",
    leaf: "527854",
  },
  shoreY: SHORE_APEX,
  shoreAt,
  hasWater: true,
  buildLand,
  buildBank,
  buildForeground,
  drawSkyDynamic,
}
