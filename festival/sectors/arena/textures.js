import * as T from 'three'

const tau = 2 * Math.PI
const clamp = x => Math.min(1, Math.max(0, x))
const wave = x => 0.5 + 0.5 * Math.cos(tau * x)

// Funcționează și la montarea decorului fără DOM. Originea este jos la stânga.
function paint(name, size, pixel, repeat = false) {
  const data = new Uint8ClampedArray(4 * size * size)
  for (let j = 0; j < size; j++) {
    for (let i = 0; i < size; i++) {
      const [r, g, b, a = 255] = pixel((i + 0.5) / size, (j + 0.5) / size, i, j)
      data.set([r, g, b, a], 4 * (j * size + i))
    }
  }
  const map = new T.DataTexture(new Uint8Array(data.buffer), size, size)
  map.name = name
  map.colorSpace = T.SRGBColorSpace
  map.generateMipmaps = true
  map.minFilter = T.LinearMipmapLinearFilter
  map.magFilter = T.LinearFilter
  if (repeat) map.wrapS = map.wrapT = T.RepeatWrapping
  map.needsUpdate = true
  return map
}

export function paving(rng) {
  const shades = Array.from({ length: 64 }, () => 21 * rng())
  return paint('Andezit și calcar', 256, (u, v, i, j) => {
    const row = Math.floor(8 * v)
    const col = (8 * u + (row % 2) / 2) % 8
    const joint = j % 32 === 0 || (i + 16 * (row % 2)) % 32 === 0
    const k = shades[8 * row + Math.floor(col)] + rng() * 12 - (joint ? 49 : 0)
    return [183 + k, 177 + k, 169 + k]
  }, true)
}

export function feather() {
  return paint('Penumbra', 96, (u, v) => {
    const k = clamp(1 - Math.hypot(u - 0.5, v - 0.5) * 2)
    return [255, 255, 255, 255 * k * k * (3 - 2 * k)]
  })
}

// Două familii de filamente se întâlnesc pe marginea unei eclipse.
export function eclipse() {
  return paint('Arenă · Eclipsă', 512, (u, v) => {
    const x = 2 * u - 1, y = 2 * v - 1
    const r = Math.hypot(x, y), a = Math.atan2(y, x) / tau
    const petal = wave(a * 14 + r * 2.8)
    const iris = wave(a * 36 - r * 4 + petal * 0.27)
    const fire = wave(5 * a + r) * wave(2 * a - 0.3)
    const rim = clamp(1 - 14 * Math.abs(r - 0.405))
    const threads = (0.25 + 0.5 * petal + 0.75 * iris ** 5) * clamp(6 * (r - 0.39)) * clamp(2.4 * (1 - r))
    const arcs = wave(9 * r + 0.18 * petal) ** 18 * clamp(5 * (r - 0.36))
    const light = threads + arcs + 1.7 * rim
    const core = clamp(1 - r * 2.7) * wave(4 * r - a * 4) ** 7
    return [6 + light * (24 + 230 * fire) + core * 73 + rim * 180,
      12 + light * (211 - fire * 164) + core * 25, 30 + light * 238 + core * 140]
  })
}

// Aceeași desfășurată pe cele trei benzi. Secvență proprie, cu treceri lente
// între albastrul de concert, chihlimbar și albul văzut în recapitulări.
export function cascades() {
  return paint('Arenă · Ploaie de lumină', 256, (u, v) => {
    const a = wave(14 * v + 3 * u + 0.15 * wave(4 * u - 3 * v))
    const b = wave(9 * v - 7 * u)
    const glint = a ** 9 * (0.35 + wave(5 * v - u)) + 0.75 * b ** 18
    const gold = clamp(1.6 - 7 * Math.abs(v - 0.665))
    const white = clamp(1.45 - 11 * Math.abs(v - 0.85))
    const blue = [7 + 94 * glint ** 3, 25 + 58 * a + 163 * glint, 90 + 96 * a + 201 * glint]
    const flame = [255, 116 + 92 * wave(3 * u + v) + 77 * glint, 55 + 141 * a]
    return blue.map((c, i) => (c + gold * (flame[i] - c)) * (1 - white) + 252 * white)
  }, true)
}

export function sunset() {
  return paint('Scena Centrală · Maree', 512, (u, v, i, j) => {
    // Trei regiuni UV separate pentru fundal, monitoarele late și portalul luminos.
    if (v >= 0.63) {
      const t = (v - 0.63) / 0.37
      const ribbon = wave(4 * u + 0.85 * t + 0.31 * wave(2 * t - u))
      const ember = wave(6 * u - 0.8 * t + 0.37 * ribbon)
      const glow = 0.57 * ribbon + 0.4 * ember + 0.29 * (1 - t)
      return [206 + 105 * glow, 22 + 179 * glow, 32 + 71 * glow ** 4]
    }
    if (v >= 0.49) {
      const line = wave(51 * v + 0.05 * wave(6 * u))
      const gleam = line ** 3 * (0.32 + 0.92 * wave(17 * u + 4 * v))
      return [42 + 245 * gleam, 41 + 207 * gleam, 84 + 136 * gleam]
    }
    const x = u - 0.5, y = v * 2 - 0.295
    const distance = Math.hypot(x * 3.07, y - 0.165)
    const sun = clamp(1 - 5 * distance)
    const grain = 4 * Math.sin(i * 2.6 + j * 7.1)
    if (y > 0) {
      const disc = distance < 0.246 && (y > 0.16 || (y * 23) % 1 > 0.21 - 0.6 * y)
      const dusk = clamp(1 - 1.5 * y - 0.6 * Math.abs(x) + 0.53 * sun)
      const haze = 0.22 * wave(8 * y + wave(2 * x) * 0.38) ** 6
      if (disc) return [255, 146 + y * 260, 41 + y * 197]
      const hill = 0.29 * Math.abs(x) * (1 + 0.34 * Math.sin(x * 41) + 0.18 * Math.sin(x * 87))
      if (y < hill) return [24 + 80 * y, 22 + y * 97, 61 + y * 191]
      const flare = wave(6 * distance + wave(10 * x) * 0.18) ** 4
      return [98 + 234 * (dusk + haze) + grain, 24 + 116 * dusk + 73 * flare, 65 + 74 * y + grain]
    }
    const ripple = wave(46 * y + wave(7 * x + 3 * y) * 0.3 + wave(71 * y))
    const path = clamp(1 - Math.abs(x + 0.035 * Math.sin(j * 3.2)) * (10 + 12 * y))
    const light = (0.22 + ripple ** 5) * (1 + y * 2.1)
    return [11 + light * (159 + 224 * path), 29 + light * (16 + 169 * path), 67 + light * 86 + grain]
  })
}
