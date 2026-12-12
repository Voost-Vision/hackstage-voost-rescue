import * as T from 'three'
import {Surface, texture, instance} from './mesh.js'
import {channel, coast, lagoon, lip, rows, seaLevel, section} from './sections.js'
const {sin, cos} = Math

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
  const west = Math.max(0, -850 - x)
  const far = Math.max(0, -z - 1550, z - 4600)
  return Math.min(west / 550, 1) * (9 + 6 * sin(x / 133 + z / 230) + 5 * cos(z / 103)) +
    Math.min(1, (far + Math.max(0, west - 1100)) / 1300) *
      (54 + 36 * cos(z / 263 + x / 415) + 18 * sin(z / 97 - x / 159))
}

export function land(parent, rng) {
  const grass = new Surface(), farms = new Surface()
  const inland = [-5600, -3840, -3100, -2610, -2170, -1840, -1500, -1250, -1040,
    -850, -720, -620, -540, -470, -405, -345]
  const color = new T.Color(), haze = new T.Color(0xacc4d5), ochre = new T.Color(0xe4c28a)
  farms.grid(rows.filter((z, i) => z <= -1550 || z >= 3700 || i % 6 === 0), inland.length, (z, i) => {
    const x = inland[i]
    return [x, i === inland.length - 1 ? 0 : relief(x, z), z, color.setHex(0xffffff).lerp(haze,
      T.MathUtils.smoothstep(-x, 1350, 3800)), (x + .28 * z) / 1410, (z - .28 * x) / 1410]
  })
  // Each cross section ends on the high, level lip above the beach.
  const plateau = (z, t) => -345 + (lip(z) + 345) * t
  farms.grid(rows.filter(z => z <= -600), 19, (z, i) => {
    const x = plateau(z, i/18)
    const high = relief(x, z) * Math.sin(i / 18 * Math.PI)
    return [x, high, z, 0xf0f0dc, (x + .28 * z) / 1410, (z - .28 * x) / 1410]
  })
  function ground(x, z, t) {
    const dry = .45 + .22 * sin(z / 67 + x / 39) + .13 * cos(x / 57 - z / 15) + .2 * rng()
    const high = relief(x, z) * sin(t * Math.PI)
    const warp = sin(x / 44 + z / 15) + .35 * cos(z / 8.1)
    return [x, high, z, color.setHex(0x9aab70).lerp(ochre, dry),
      (x + z * .27) / 7.7 + .39 * warp, (z - x * .27) / 7.7 + .29 * cos(x / 39 - z / 14)]
  }
  // Cele două jumătăți de platou lasă liberă albia lacului și a canalului.
  const north = lagoon[0][0], south = lagoon.at(-1)[0]
  for (const part of [rows.filter(z => z >= -600 && z <= north), rows.filter(z => z >= south)]) {
    const steps = part[0] === south ? 6 : 14
    grass.grid(part, steps + 1, (z, i) => ground(plateau(z, i / steps), z, i / steps))
  }
  const banks = rows.filter(z => z >= north && z <= south)
  grass.grid(banks, 9, (z, i) => ground(-345 + (section(lagoon, z) - 12 + 345) * i / 8, z, 0))
  for (const part of [banks.filter(z => z <= channel[0]), banks.filter(z => z >= channel[1])]) {
    grass.grid(part, 3, (z, i) => ground(T.MathUtils.lerp(section(lagoon, z, 2) + 12, lip(z), i / 2), z, 0))
  }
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
  // În centru faleza coboară până la o plajă lată, cu o treaptă de nisip
  // aproape plană în jurul Obeliscului. Revenim la profilul înalt spre golf.
  const drySand = new T.Color(0xf1ce9b), paleSand = new T.Color(0xffe6ba)
  const sand = [[0, 0], [.12, 0], [.29, 0], [.36, -.48], [.47, -1.65], [.57, -2.72],
    [.67, -3.76], [.78, -4.92], [.89, -6.03], [.96, -6.73], [1, seaLevel]]
  function point(z, i) {
    const [dx, y, tone] = profile[i]
    const cliff = i > 0 && i < 8
    const start = lip(z), width = coast(z) - start
    const rise = T.MathUtils.smoothstep(z, 1490, 1820) * (1 - T.MathUtils.smoothstep(z, 2310, 2580))
    const bay = T.MathUtils.smoothstep(z, 2750, 3000) * (1 - T.MathUtils.smoothstep(z, 3660, 3930))
    const rockX = start + width * (1 + dx / 65) + (cliff ? 4 * sin(z / 27) + sin(z / 8) : 0)
      + (i > 0 && i < 8 ? bay * Math.min(i * 2, 8) : 0)
    const x = i > 10 ? coast(z) + dx : T.MathUtils.lerp(rockX, start + width * sand[i][0], rise)
    const rockY = y + (cliff ? .26 * sin(z / 12) + (i <= 3 ? 5.4 * bay : 0) : 0)
    const elevation = i > 10 ? y : T.MathUtils.lerp(rockY, sand[i][1], rise)
    const marbling = cliff ? .88 + .09 * cos(z / 11) + .13 * rng() : 1
    color.setHex(tone)
    if (i < 9) color.lerp(i < 2 ? drySand : paleSand, rise)
    return [x, elevation, z, color.multiplyScalar(marbling), (x + .42 * z) / 12, (z + elevation * 1.4) / 11]
  }
  for (const part of [rows.filter(z => z <= channel[0]), rows.filter(z => z >= channel[1])]) {
    beach.grid(part, profile.length, point)
  }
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
  return instance(parent, 'Blocuri de calcar', new T.OctahedronGeometry(1),
    new T.MeshLambertMaterial({flatShading: true}), rocks)
}
