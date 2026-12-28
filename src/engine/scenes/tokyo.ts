import { CW, K, lerp, noise, SH, smooth } from "../core"
import { createBankPainter, createPainter, type DynamicDrawContext, M, type ScenePreset } from "./types"

/**
 * Tokyo — Real Single Vantage Point:
 * Odaiba Marine Park (台场海滨公园) looking north across Tokyo Bay toward the Rainbow Bridge
 * (彩虹大桥), Tokyo Tower (东京塔), and the Minato/Shibaura waterfront skyline.
 */
const SHORE = 74
const TOWER_U = 39

/**
 * Tokyo Tower (东京塔, 333m) — classic curved Eiffel-inspired lattice silhouette with
 * Main Deck, Top Deck, and tall red-white banded spire in the central sky corridor (ux = 52).
 */
function drawTokyoTower(p: ReturnType<typeof createPainter>, centerU: number, baseU: number) {
  const cx = Math.round(centerU * K)
  const yBase = Math.round(baseU * K)
  const yDeck1 = Math.round(47 * K)
  const yDeck2 = Math.round(31 * K)
  const ySpireBase = Math.round(25 * K)
  const yTip = Math.round(13 * K)

  // Slender broadcast antenna mast with alternating international-orange & white bands!
  for (let y = yTip; y <= ySpireBase; y++) {
    const isOrange = Math.floor((y - yTip) / 5) % 2 === 0
    p.put(cx, y, M.METAL, isOrange ? 2.15 : 2.55, 0)
    if (isOrange) p.tint(cx, y, 0.95, 0.9)
  }

  // Upper & lower curved lattice tower legs (authentic international-orange & white bands)
  for (let y = ySpireBase; y < yBase; y++) {
    const t = (y - ySpireBase) / Math.max(1, yBase - ySpireBase)
    const halfW = Math.max(1, Math.round(1.6 + Math.pow(t, 1.95) * 15))
    const innerArch = t > 0.68 ? Math.round(((t - 0.68) / 0.32) * 8.5) : 0
    const isOrangeBand = Math.floor((y - ySpireBase) / 10) % 2 === 1

    for (let dx = -halfW; dx <= halfW; dx++) {
      if (Math.abs(dx) < innerArch) continue
      const x = cx + dx
      const isLeg = Math.abs(dx) >= halfW - 1
      const isCross =
        (y - ySpireBase) % 7 === 0 ||
        ((dx + y) % 5 + 5) % 5 === 0 ||
        ((dx - y) % 5 + 5) % 5 === 0

      if (isLeg || isCross) {
        const isLit = (y - ySpireBase) % 6 === 0 && Math.abs(dx) <= halfW
        if (isLit && isLeg) {
          p.put(x, y, M.GLASS, 0.65)
          p.tint(x, y, isOrangeBand ? 0.96 : 0.25, 1.0)
        } else {
          p.put(x, y, M.METAL, isOrangeBand ? 1.85 : 2.45, dx < 0 ? -0.45 : 0.55)
          p.tint(x, y, isOrangeBand ? 0.96 : 0.15, isOrangeBand ? 0.85 : 0.45)
        }
      }
    }
  }

  // Main Deck (two-story observation box) & Top Deck
  p.rect(cx - 8, yDeck1 - 2, 17, 5, M.WALL, 1.9, -0.2)
  for (let dx = -6; dx <= 6; dx += 2) p.put(cx + dx, yDeck1, M.GLASS, 0.55)
  p.rect(cx - 5, yDeck2 - 2, 11, 4, M.WALL, 2.0, -0.2)
  for (let dx = -3; dx <= 3; dx += 2) p.put(cx + dx, yDeck2, M.GLASS, 0.55)
}

/**
 * Rainbow Bridge (彩虹大桥) — iconic twin white suspension towers, parabolic main cables,
 * vertical suspenders, and double-deck span crossing Tokyo Bay.
 */
function drawRainbowBridge(p: ReturnType<typeof createPainter>, shoreU: number) {
  const towerL = Math.round(23 * K)
  const towerR = Math.round(92 * K)
  const deckY = Math.round((shoreU - 6.5) * K)
  const towerTop = Math.round(45 * K)
  const waterY = Math.round(shoreU * K)

  // Horizontal double-deck roadway across the entire bay
  p.rect(0, deckY, CW, 3, M.WALL, 2.05, 0)
  p.rect(0, deckY + 3, CW, 1, M.SIDE, 0.8, 0)
  for (let x = 3; x < CW - 2; x += 6) {
    p.put(x, deckY - 1, M.GLASS, 0.5)
  }

  // Twin suspension towers (classic white steel portal frames with crossbeams)
  for (const tx of [towerL, towerR]) {
    // Pier foundation into Tokyo Bay
    p.rect(tx - 6, deckY + 3, 13, waterY - deckY - 2, M.SIDE, 1.15, 0)
    // Twin vertical legs
    p.rect(tx - 5, towerTop, 3, deckY - towerTop + 3, M.WALL, 2.25, -0.45)
    p.rect(tx + 3, towerTop, 3, deckY - towerTop + 3, M.WALL, 1.85, 0.45)
    // Upper and mid horizontal crossbeams
    p.rect(tx - 5, towerTop + 2, 11, 3, M.METAL, 2.3, 0)
    p.rect(tx - 5, towerTop + 16, 11, 3, M.METAL, 2.15, 0)
    // Subtle tower night beacons
    p.put(tx - 4, towerTop - 1, M.GLASS, 0.5)
    p.put(tx + 4, towerTop - 1, M.GLASS, 0.5)
  }

  // Main suspension catenary cables + fine vertical suspender ropes
  const cableY = (x: number): number => {
    if (x >= towerL && x <= towerR) {
      const f = (x - towerL) / (towerR - towerL)
      const sag = 4 * f * (1 - f)
      return Math.round(lerp(towerTop + 2, deckY - 2, sag))
    }
    if (x < towerL) {
      const f = x / Math.max(1, towerL)
      return Math.round(lerp(deckY, towerTop + 2, f * f))
    }
    const f = (CW - x) / Math.max(1, CW - towerR)
    return Math.round(lerp(deckY, towerTop + 2, f * f))
  }

  for (let x = 0; x < CW; x++) {
    const cy = cableY(x)
    p.put(x, cy, M.METAL, 2.25, 0)
    p.put(x, cy + 1, M.METAL, 1.8, 0)
    // Iconic Rainbow Bridge illuminated cable beads at night!
    if (x % 7 === 0) p.put(x, cy - 1, M.GLASS, 0.55)
    // Vertical suspender cables
    if (x % 5 === 0 && cy < deckY - 2 && Math.abs(x - towerL) > 6 && Math.abs(x - towerR) > 6) {
      for (let y = cy + 2; y < deckY; y++) {
        p.put(x, y, M.METAL, 1.35, 0)
      }
    }
  }
}

function buildLand() {
  const p = createPainter()

  // 1. Minato / Shibaura / Shiodome waterfront skyline behind the Rainbow Bridge (uy >= 45)
  const skyline: Array<[number, number, number, number]> = [
    [2, 7, 54, 601],
    [11, 7, 48, 602],
    [20, 6.5, 52, 603],
    [34, 6.5, 49, 604],
    [42, 6, 53, 605],
    [60, 7, 47, 606],
    [69, 6.5, 51, 607],
    [78, 7, 46, 608],
    [87, 6, 54, 609],
    [98, 7, 49, 610],
    [107, 6.5, 52, 611],
    [116, 7, 50, 612],
    [125, 6.5, 55, 613],
    [133, 5, 59, 614],
  ]
  for (const [ux, uw, topY, seed] of skyline) {
    p.tower({
      ux,
      uw,
      topY,
      baseY: SHORE,
      seed,
      toneFront: 1.68,
      toneSide: 1.05,
      winStepX: 3,
      winStepY: 4,
      winDensity: 0.56,
      crown: seed % 3 === 0 ? "stepped" : "flat",
    })
  }

  // 2. Hero 1: Tokyo Tower in its authentic Odaiba position just right of the left bridge pylon (ux = 39)
  drawTokyoTower(p, TOWER_U, SHORE)

  // 3. Hero 2: Rainbow Bridge spanning across Tokyo Bay in the midground
  drawRainbowBridge(p, SHORE)

  // 4. Tokyo Bay water
  p.fillWater(SHORE)

  return { mat: p.mat, base: p.base, turn: p.turn, accent: p.accent, accentGlow: p.accentGlow }
}

/** Coastal Japanese black pine bough framing Odaiba Marine Park. */
function drawPineBough(b: ReturnType<typeof createBankPainter>, side: "left" | "right") {
  const dir = side === "left" ? 1 : -1
  const tx = (side === "left" ? 3 : 135) * K
  const y0 = 104 * K
  b.line(tx, y0, tx + dir * 12, y0 - 26, 4)
  b.line(tx + dir * 10, y0 - 22, tx + dir * 28, y0 - 27, 2)
  for (const [ox, oy, rx, ry] of [
    [14, -29, 12, 4],
    [27, -28, 10, 3.5],
    [5, -34, 10, 4],
  ] as Array<[number, number, number, number]>) {
    const cx = tx + dir * ox
    const cy = y0 + oy
    for (let dy = -ry; dy <= ry; dy++) {
      for (let dx = -rx; dx <= rx; dx++) {
        if ((dx * dx) / (rx * rx) + (dy * dy) / (ry * ry) <= 1 + (noise(cx + dx, cy + dy) - 0.5) * 0.45) {
          b.set(cx + dx, cy + dy)
        }
      }
    }
  }
}

function buildBank() {
  const b = createBankPainter()
  b.fillBottom((u) => 105.0 - smooth(28, -6, u) * 3.8 - smooth(112, 144, u) * 3.8 + (noise(u / 6, 6) - 0.5) * 0.6)
  b.railing(Math.round(100.4 * K), 16, 14 * K, 124 * K)
  drawPineBough(b, "left")
  drawPineBough(b, "right")
  return b.bank
}

/** Pulsing aviation beacon atop Tokyo Tower + warm Tokyo Tower night glow. */
function drawSkyDynamic(ctx: DynamicDrawContext) {
  const { tone, lamp, t } = ctx
  if (lamp < 0.25) return
  const cx = Math.round(TOWER_U * K)
  const tipY = Math.round(13 * K)
  const pulse = 0.5 + 0.5 * Math.sin(t * 2.9)
  if (pulse > 0.4) {
    tone[tipY * CW + cx] = 3.2
    tone[(tipY + 1) * CW + cx] = Math.max(tone[(tipY + 1) * CW + cx] as number, 2.7)
  }
}

/** Traditional Tokyo Bay Yakatabune (屋形船) lantern boat gliding past Odaiba. */
function drawWaterDynamic(ctx: DynamicDrawContext) {
  const { tone, t, night, lamp, rain, wind, sto, waterY } = ctx
  const bx = Math.round(((28 + t * 1.6) % 154 - 16) * K)
  const bob = Math.max(rain, wind) > 0.4 && Math.sin(t * 5.235) > 0 ? 1 : 0
  const by = waterY + 11 * K + bob

  const roof = lerp(1.9, 0.85, Math.max(night, sto * 0.5))
  const hull = lerp(0.55, 0.22, night)
  const lantern = lerp(0.9, 3.2, lamp)

  const put = (x: number, y: number, v: number) => {
    if (x >= 0 && x < CW && y >= waterY && y < SH) tone[y * CW + x] = v
  }
  // Low Japanese gabled roof + glowing lantern eaves
  for (let x = 4; x < 24; x++) put(bx + x, by, roof)
  for (let x = 3; x < 25; x++) put(bx + x, by + 1, x % 3 === 0 ? lantern : roof * 0.7)
  for (let x = 1; x < 27; x++) put(bx + x, by + 2, hull)
  for (let x = 3; x < 25; x++) put(bx + x, by + 3, hull * 0.6)

  for (let j = 0; j < 3; j++) {
    for (let x = 3 + j; x < 25 - j; x++) {
      const sway = Math.round(Math.sin(t * 5.2 + x * 0.6 + j) * 1.2)
      const rx = bx + x + sway
      const ry = by + 4 + j
      if (rx >= 0 && rx < CW && ry >= waterY && ry < SH) {
        if (lamp > 0.4 && x % 3 === 0 && j < 2) {
          tone[ry * CW + rx] = Math.max(tone[ry * CW + rx] as number, 2.5 - j * 0.45)
        } else {
          tone[ry * CW + rx] = Math.min(tone[ry * CW + rx] as number, 0.55 + j * 0.25)
        }
      }
    }
  }
}

export const tokyoScene: ScenePreset = {
  id: "tokyo",
  nameZh: "东京",
  nameEn: "Tokyo",
  taglineZh: "台场海滨公园 · 彩虹大桥 · 东京塔",
  taglineEn: "Odaiba · Rainbow Bridge · Tokyo Tower",
  spot: { hex: "e64526", nightHex: "ff6f3c", mode: "both" },
  shoreY: SHORE,
  hasWater: true,
  buildLand,
  buildBank,
  drawSkyDynamic,
  drawWaterDynamic,
}
