import * as T from 'three'
import {Surface, texture, instance} from './mesh.js'

// Interpreted headlands. The origin of the set is not a survey marker.
// Keep all sections (including foam and the inland verge) on these same rows.
const headlands = [
  [-5600, 1300], [-2900, 840], [-2400, 570], [-2010, 445], [-1740, 423],
  [-1580, 437], [-1390, 490], [-1210, 615], [-1000, 671], [-800, 702],
  [-590, 737], [-500, 717], [-400, 664], [-340, 606], [-240, 579], [-200, 568],
  [-80, 532], [0, 525], [110, 491], [200, 482], [266, 463], [311, 438],
  [400, 380], [470, 322], [545, 308], [638, 273], [740, 243], [840, 246],
  [990, 235], [1110, 234], [1300, 267], [1490, 290], [1610, 310], [1790, 362],
  [2020, 451], [2420, 632], [2600, 681], [3110, 607], [3560, 650],
  [3900, 920], [5600, 1350]
]
export const rows = [
  -5600, -4200, -3400, -2900, -2450, -2120, -1950, -1820, -1710, -1620, -1540,
  ...Array.from({length: 26}, (_, i) => -1500 + 36 * i),
  ...Array.from({length: 121}, (_, i) => -590 + i * 10),
  ...Array.from({length: 25}, (_, i) => 646 + 36 * i),
  1550, 1620, 1710, 1820, 1950, 2120, 2450, 2900, 3400, 3900, 4200, 5600
]
export const seaLevel = -7
const {sin, cos} = Math

export function coast(z) {
  const i = headlands.findIndex(p => p[0] >= z)
  if (i <= 0) return headlands[i === 0 ? 0 : headlands.length - 1][1]
  const [a, x] = headlands[i - 1]
  const [b, y] = headlands[i]
  return x + (y - x) * ((z - a) / (b - a)) + 3.6 * sin(z / 18) + .92 * sin(z / 9.8)
}

function groundMap(rng) {
  // Periodic value noise at four scales, with short strokes of dry grass.
  const values = Float32Array.from({length: 128 ** 2}, () => rng() - .5)
  function noise(x, z, n) {
    const ix = Math.floor(x *= n), iz = Math.floor(z *= n)
    const u = x - ix, v = z - iz
    const a = iz * 128, b = ((iz + 1) % n) * 128, j = (ix + 1) % n
    return (values[a + ix] * (1 - u) + values[a + j] * u) * (1 - v) +
      (values[b + ix] * (1 - u) + values[b + j] * u) * v
  }
  const map = texture(256, (i, j, x, z) => {
    const grass = noise(x, z, 16) + noise(x, z, 64) * .78
    const dust = noise(x, z, 32) * 26 + noise(x, z, 128) * 51 + (rng() - .5) * 64
    const straw = values[(j >> 1) * 128 + ((i + (j >> 1)) % 128)]
    const l = 215 + dust + grass * 25 + (straw > .38 ? 27 : 0)
    return [l, l + grass * 24, l - grass * 12]
  })
  // Remove low-frequency tile contrast before mip generation. At aerial
  // distances the colour should come from the landscape, not a repeating swatch.
  const data = new Uint8ClampedArray(map.image.data.buffer)
  for (let y = 0; y < 256; y += 8) {
    for (let x = 0; x < 256; x += 8) {
      for (let channel = 0; channel < 3; channel++) {
        const first = (y * 256 + x) * 4 + channel
        let mean = 0
        for (let j = 0; j < 8; j++) {
          for (let i = 0; i < 8; i++) mean += data[first + 1024 * j + 4 * i] / 64
        }
        for (let j = 0; j < 8; j++) {
          for (let i = 0; i < 8; i++) data[first + 1024 * j + 4 * i] += (217 - mean) * .87
        }
      }
    }
  }
  return map
}

function crops(rng) {
  const palette = [[134, 133, 71], [166, 142, 76], [100, 118, 68], [185, 156, 94],
    [147, 145, 83], [122, 128, 62], [155, 110, 67], [206, 178, 98]]
  const plots = Array.from({length: 9 * 5}, () => ({
    color: palette[Math.floor(rng() * palette.length)], cross: rng() < .32
  }))
  return texture(512, (i, j, u, v) => {
    const col = Math.floor(u * 9)
    const row = (v * 5 + col * .39) % 5
    const plot = plots[col * 5 + Math.floor(row)]
    const path = Math.min((u * 9 % 1) * 58, (row % 1) * 102)
    const band = plot.cross ? j : i
    const light = (rng() - .5) * 17 + 7 * cos(band * 2.4) + 4 * sin(band * .73)
      - (band % 14 < 2 ? 15 : 0) + 5 * sin(i * .05 + sin(j * .17))
    const [r, g, b] = path < .85 ? [204, 181, 133] : path < 2 ? [91, 100, 48] : plot.color
    return [r + light, g + light, b + light]
  })
}

function relief(x, z) {
  // No displacement in either reserved rectangle or on the transport corridor.
  const west = Math.max(0, -345 - x)
  const far = Math.max(0, Math.abs(z) - 1550)
  return Math.min(west / 550, 1) * (9 + 6 * sin(x / 133 + z / 230) + 5 * cos(z / 103)) +
    Math.min(1, (far + Math.max(0, west - 1100)) / 1300) *
      (54 + 36 * cos(z / 263 + x / 415) + 18 * sin(z / 97 - x / 159))
}

export function land(parent, rng) {
  const grass = new Surface(), farms = new Surface()
  const inland = [-5600, -3840, -3100, -2610, -2170, -1840, -1500, -1250, -1040,
    -850, -720, -620, -540, -470, -405, -345]
  const color = new T.Color(), haze = new T.Color(0xacc4d5), ochre = new T.Color(0xe4c28a)
  farms.grid(rows.filter((z, i) => Math.abs(z) >= 1550 || i % 6 === 0), inland.length, (z, i) => {
    const x = inland[i]
    return [x, i === inland.length - 1 ? 0 : relief(x, z), z, color.setHex(0xffffff).lerp(haze,
      T.MathUtils.smoothstep(-x, 1350, 3800)), (x + .28 * z) / 1410, (z - .28 * x) / 1410]
  })
  // Each cross section ends on the high, level lip above the beach.
  const plateau = (z, i) => -345 + (coast(z) - 65 + 345) * i / 18
  farms.grid(rows.filter(z => z <= -600), 19, (z, i) => {
    const x = plateau(z, i)
    const high = relief(x, z) * Math.sin(i / 18 * Math.PI)
    return [x, high, z, 0xf0f0dc, (x + .28 * z) / 1410, (z - .28 * x) / 1410]
  })
  grass.grid(rows.filter(z => z >= -600), 19, (z, i) => {
    const x = plateau(z, i)
    const dry = .45 + .22 * sin(z / 67 + x / 39) + .13 * cos(x / 57 - z / 15) + .2 * rng()
    const high = relief(x, z) * sin(i / 18 * Math.PI)
    const warp = sin(x / 44 + z / 15) + .35 * cos(z / 8.1)
    return [x, high, z, color.setHex(0x9aab70).lerp(ochre, dry),
      (x + z * .27) / 7.7 + .39 * warp, (z - x * .27) / 7.7 + .29 * cos(x / 39 - z / 14)]
  })
  const grain = groundMap(rng)
  for (const [grid, name, map] of [[grass, 'Platou și parcare', grain], [farms, 'Sole și coline', crops(rng)]]) {
    const mesh = grid.mesh(parent, name, new T.MeshLambertMaterial({vertexColors: true, map}))
    mesh.receiveShadow = true
  }

  // A low eroded bluff, bands of exposed clay, sand and a sloping wet apron.
  const beach = new Surface()
  const profile = [
    [-65, 0, 0xa2a76c], [-43, .35, 0xb6b073], [-34, .6, 0xaf9658],
    [-31, .3, 0xf6d29b], [-29, -2.7, 0xc98d5d], [-28, -3, 0x996949],
    [-25, -5.2, 0xd7ae7a], [-21, -5.85, 0xffe6b6], [-8, -6.5, 0xffe9bd],
    [-3, -6.78, 0xd3ac85], [0, seaLevel, 0xbe966b], [16, seaLevel - 2, 0x989263],
    [24, seaLevel - 5, 0x466469]
  ]
  beach.grid(rows, profile.length, (z, i) => {
    const [dx, y, tone] = profile[i]
    const cliff = i > 0 && i < 8
    const x = coast(z) + dx + (cliff ? 4 * sin(z / 27) + sin(z / 8) : 0)
    const marbling = cliff ? .88 + .09 * cos(z / 11) + .13 * rng() : 1
    return [x, y + (cliff ? .26 * sin(z / 12) : 0), z, color.setHex(tone).multiplyScalar(marbling),
      (x + .42 * z) / 12, (z + y * 1.4) / 11]
  })
  beach.mesh(parent, 'Faleză și nisip', new T.MeshLambertMaterial({map: grain, vertexColors: true})).receiveShadow = true

  const rocks = []
  for (let i = 0; i < 57; i++) {
    const bank = rng() * 2350 - 1150
    const water = rng() < .47
    for (let j = 0; j < 4; j++) {
      const z = bank + rng() * 15, size = .35 + 2.6 * rng() ** 2
      rocks.push([coast(z) + (water ? rng() * 13 : -21 + rng() * 4),
        water ? seaLevel - .18 : -6.1, z, size, size * (.33 + rng() * .52), size * .72,
        water ? 0x776b61 : 0xbd905e, rng() * 6])
    }
  }
  instance(parent, 'Blocuri de calcar', new T.IcosahedronGeometry(1),
    new T.MeshLambertMaterial({flatShading: true}), rocks)
}
