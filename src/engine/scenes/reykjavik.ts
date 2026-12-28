import { clamp, CW, fbm, hash, K, noise, ridge, SH, smooth, unit } from "../core"
import { createBankPainter, createPainter, type DynamicDrawContext, M, type ScenePreset } from "./types"

/**
 * Reykjavik — Real Single Vantage Point (Left hillside church / Right Mt. Esja & open bay):
 * Hallgrímskirkja rises on the left hillcrest (ux = 36), stepping down into colorful Old Harbour
 * Nordic homes while snow-capped flat-topped Mount Esja commands the right horizon across Faxaflói Bay.
 */
const SHORE = 73
const CHURCH_U = 36

// Mount Esja (埃斯亚山) dominating the right horizon across Faxaflói Bay
const MOUNT_ESJA = ridge([
  -10, 62, 16, 56, 44, 53, 66, 49, 82, 41, 104, 40.5, 122, 43, 136, 54, 150, 61,
])

/**
 * Hallgrímskirkja (哈尔格林姆斯教堂, 74.5m) — Iceland's expressionist masterpiece inspired by
 * hexagonal basalt lava columns stepping symmetrically up to the central bell-tower spire (ux = 53).
 */
function drawHallgrimskirkja(p: ReturnType<typeof createPainter>, centerU: number, baseU: number) {
  const cx = Math.round(centerU * K)
  const yBase = Math.round(baseU * K)

  // Symmetrical basalt-organ stepped concrete wings climbing smoothly into the central spire!
  const columnHeights = [
    // [dxOffsetCellsFromCenter, columnHeightUnits] — mirrored left & right!
    [24, 9],
    [21, 13],
    [18, 17.5],
    [15, 22.5],
    [12, 28],
    [9, 34],
    [6, 41],
  ] as const

  for (const [off, hU] of columnHeights) {
    const h = Math.round(hU * K)
    const colTop = yBase - h
    for (const side of [-1, 1]) {
      const colCenter = cx + side * off
      for (let y = colTop; y < yBase; y++) {
        for (let w = -1; w <= 1; w++) {
          const x = colCenter + w
          const isFluteShadow = w === side
          const isCap = y <= colTop + 1
          if (isCap) {
            p.put(x, y, M.ROOF, 2.55, 0)
          } else {
            p.put(
              x,
              y,
              side < 0 ? M.WALL : M.SIDE,
              side < 0 ? (isFluteShadow ? 1.82 : 2.35) : isFluteShadow ? 1.05 : 1.52,
              side * 0.55,
            )
          }
        }
      }
    }
  }

  // Central monumental clock-bell tower rising to uy = 19 + steep Nordic spire to uy = 13.5
  const towerTop = Math.round(21.5 * K)
  for (let y = towerTop; y < yBase; y++) {
    for (let dx = -5; dx <= 5; dx++) {
      const x = cx + dx
      const isLeft = dx <= 0
      // Tall narrow Gothic lancet portal & warm glowing bell-tower windows
      const isLancet = Math.abs(dx) <= 1 && y >= towerTop + 8 && y <= yBase - 8 && (y - towerTop) % 5 !== 0
      const isClock = Math.hypot(dx, y - (towerTop + 5)) <= 2.3
      if (isClock || isLancet) {
        p.put(x, y, M.GLASS, 0.46)
      } else {
        const rib = Math.abs(dx) === 5 || Math.abs(dx) === 3
        p.put(
          x,
          y,
          isLeft ? M.WALL : M.SIDE,
          isLeft ? (rib ? 2.45 : 2.15) : rib ? 1.45 : 1.18,
          isLeft ? -0.5 : 0.55,
        )
      }
    }
  }

  // Steep pyramidal Nordic spire + cross finial
  const spireTop = Math.round(14.5 * K)
  for (let y = spireTop; y < towerTop; y++) {
    const f = (y - spireTop) / Math.max(1, towerTop - spireTop)
    const hw = Math.max(0, Math.round(f * 5))
    for (let dx = -hw; dx <= hw; dx++) {
      p.put(cx + dx, y, M.ROOF, dx <= 0 ? 2.2 : 1.35, dx <= 0 ? -0.5 : 0.5)
    }
  }
  p.line(cx, spireTop - 5, cx, spireTop, M.METAL, 2.5, 1, 0)
  p.line(cx - 2, spireTop - 3, cx + 2, spireTop - 3, M.METAL, 2.5, 1, 0)
}

/** Cozy Nordic pitched-gable timber house along Reykjavik's Old Harbour. */
function drawNordicHouse(
  p: ReturnType<typeof createPainter>,
  ux: number,
  uw: number,
  topY: number,
  baseY: number,
  seed: number,
) {
  const x0 = Math.round(ux * K)
  const w = Math.round(uw * K)
  const y0 = Math.round(topY * K)
  const y1 = Math.round(baseY * K)
  const mid = x0 + Math.floor(w / 2)
  const gableH = Math.round(w * 0.52)

  // Steep Nordic pitched roof & gable
  for (let j = 0; j < gableH; j++) {
    const hw = Math.round((j / Math.max(1, gableH - 1)) * (w / 2))
    for (let dx = -hw; dx <= hw; dx++) {
      const isEave = Math.abs(dx) >= hw - 1
      p.put(mid + dx, y0 + j, isEave ? M.ROOF : M.WALL, isEave ? 0.65 : 1.92, dx < 0 ? -0.4 : 0.4)
    }
  }
  // Clapboard walls & warm glowing Nordic windows
  for (let y = y0 + gableH; y < y1; y++) {
    for (let x = x0; x < x0 + w; x++) {
      const isWin =
        y >= y0 + gableH + 3 &&
        y <= y1 - 3 &&
        (y - y0 - gableH) % 5 <= 2 &&
        (x - x0) % 5 >= 2 &&
        (x - x0) % 5 <= 3 &&
        hash(x + seed, y) < 0.78
      if (isWin) p.put(x, y, M.GLASS, 0.48)
      else p.put(x, y, x < mid ? M.WALL : M.SIDE, x < mid ? 1.85 : 1.25, x < mid ? -0.35 : 0.4)
    }
  }
}

function buildLand() {
  const p = createPainter()

  // 1. Mount Esja (snow-dusted volcanic basalt plateau mountain across Faxaflói Bay)
  for (let x = 0; x < CW; x++) {
    const ux = unit(x)
    const far = MOUNT_ESJA(ux) + (noise(ux / 3.4, 15) - 0.5) * 2.1
    const slope = (MOUNT_ESJA(ux + 3) - MOUNT_ESJA(ux - 3)) / 6
    for (let y = 0; y < SHORE * K; y++) {
      const uy = unit(y)
      if (uy >= far) {
        const d = uy - far
        const rib = (noise((ux + uy * 0.4) / 1.4, uy / 5) - 0.5) * 0.7
        const gully = (fbm(ux / 5, uy / 8) - 0.5) * 0.65
        // Permanent snow streaks along the plateau summit & basalt ledges
        const snowCap = d < 6 + (noise(ux / 2.2, 41) - 0.5) * 5
        p.put(
          x,
          y,
          M.FAR,
          snowCap ? 2.45 + rib * 0.3 : 1.42 + d * 0.015 + gully * 0.4 + rib * 0.4,
          clamp(slope * 1.4 + gully + rib * 0.6, -1, 1),
        )
      }
    }
  }

  // 2. Old Harbour colorful gabled Nordic houses spreading across the right waterfront
  drawNordicHouse(p, 2, 10, 60, SHORE, 1101)
  drawNordicHouse(p, 13, 10, 58.5, SHORE, 1102)
  drawNordicHouse(p, 54, 11, 59, SHORE, 1103)
  drawNordicHouse(p, 66, 10, 60.5, SHORE, 1104)
  drawNordicHouse(p, 77, 12, 58.5, SHORE, 1105)
  drawNordicHouse(p, 90, 10, 61, SHORE, 1106)
  drawNordicHouse(p, 101, 11, 59.5, SHORE, 1107)
  drawNordicHouse(p, 113, 11, 61.5, SHORE, 1108)

  // Small iconic harbour lighthouse beacon on far right breakwater
  p.urect(129, 61, 3.2, 12, M.WALL, 2.25, -0.3)
  p.urect(128.5, 59.5, 4.2, 1.8, M.ROOF, 0.7, 0)
  p.urect(129.6, 61.5, 2.0, 2.0, M.GLASS, 0.6)

  // 3. Hero: Hallgrímskirkja on the left hillside (ux = 36)
  drawHallgrimskirkja(p, CHURCH_U, SHORE)

  // Rocky Icelandic harbour seawall
  p.urect(0, SHORE - 1.3, 138, 1.3, M.WOOD, 0.55, 0)

  // 4. Faxaflói Bay frigid North Atlantic waters
  p.fillWater(SHORE)

  return { mat: p.mat, base: p.base, turn: p.turn }
}

function buildBank() {
  const b = createBankPainter()
  // Dramatic jagged black basalt lava coastline framing Faxaflói Bay
  b.fillBottom(
    (u) =>
      105.5 -
      smooth(36, -6, u) * 7.8 -
      smooth(104, 144, u) * 7.2 +
      (noise(u / 3.2, 29) - 0.5) * 3.0 +
      (noise(u / 1.1, 31) - 0.5) * 1.1,
  )
  // Minimal Nordic timber mooring posts on the left jetty edge
  for (const ux of [18, 25, 32]) {
    b.rect(Math.round(ux * K), Math.round(97.5 * K), 3, SH - Math.round(97.5 * K))
  }
  return b.bank
}

/**
 * Icelandic Easter Egg: Flowing Aurora Borealis (北极光) shimmering curtains rippling across
 * the sky on clear/partly-cloudy Reykjavik nights — and automatically reflecting in Faxaflói Bay!
 */
function drawSkyDynamic(ctx: DynamicDrawContext) {
  const { tone, mat, night, sto, t, waterY } = ctx
  const auroraPower = smooth(0.45, 0.85, night) * clamp(1 - sto * 1.45, 0, 1)
  if (auroraPower < 0.04) return

  // Two sinuous northern-lights ribbons undulating slowly across the sky
  for (let x = 0; x < CW; x++) {
    const ux = unit(x)
    // Skip behind the top-left city label & top-right numeral corner gently
    const fadeTopText = ux > 74 ? 0.65 : 1.0
    const wave1 = 29 + Math.sin(ux * 0.055 + t * 0.42) * 7.5 + Math.sin(ux * 0.12 - t * 0.28) * 3.2
    const wave2 = 38 + Math.cos(ux * 0.048 - t * 0.35 + 1.2) * 6.5 + Math.sin(ux * 0.09 + t * 0.5) * 2.8
    const ray = 0.55 + 0.45 * Math.sin(ux * 0.48 + t * 1.35 + Math.sin(ux * 0.15) * 2.5)

    for (let y = 10 * K; y < Math.min(waterY, 54 * K); y++) {
      const i = y * CW + x
      if ((mat[i] as number) !== M.SKY) continue
      const uy = unit(y)

      // Vertical curtain rays fade softly upward from each glowing lower horizon edge
      const dy1 = wave1 - uy
      const c1 = dy1 >= 0 && dy1 < 18 ? Math.exp(-dy1 / 6.5) * smooth(0, 2.2, dy1) : 0
      const dy2 = wave2 - uy
      const c2 = dy2 >= 0 && dy2 < 14 ? Math.exp(-dy2 / 5.2) * smooth(0, 2.0, dy2) * 0.72 : 0

      const glow = (c1 + c2) * ray * auroraPower * fadeTopText * 1.75
      if (glow > 0.03) {
        tone[i] = clamp((tone[i] as number) + glow * 0.65, 0, 3.18)
        // Iconic emerald-green Aurora Borealis spot ink — automatically reflects into Faxaflói Bay!
        ctx.spot[i] = Math.max(ctx.spot[i] as number, glow * 1.15)
      }
    }
  }
}

export const reykjavikScene: ScenePreset = {
  id: "reykjavik",
  nameZh: "雷克雅未克",
  nameEn: "Reykjavik",
  taglineZh: "法赫萨湾 · 哈尔格林姆斯教堂 · 埃斯亚雪山与极光",
  taglineEn: "Faxaflói Bay · Hallgrímskirkja · Mt. Esja & Aurora",
  spot: { hex: "32d98c", nightHex: "4effa8", mode: "emissive" },
  shoreY: SHORE,
  hasWater: true,
  buildLand,
  buildBank,
  drawSkyDynamic,
}
