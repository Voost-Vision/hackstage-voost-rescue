import * as T from 'three'
import {Surface, texture, patches} from './mesh.js'
import {section} from './sections.js'

export const blocks = [213, 321, 429, 537, 675, 813, 951, 1089, 1227, 1365, 1510]
export const avenues = [-268, -162, -56, 50, 156]
const route = [
  [-1550, 332], [-800, 408], [-550, 332], [-190, 322], [-134, 278], [213, 278], [321, 295],
  [429, 245], [537, 182], [675, 150], [813, 132], [951, 118], [1089, 126],
  [1227, 147], [1365, 159], [1510, 179], [1650, 186], [1780, 207], [1860, 235], [1900, 280]
]

export const boulevard = z => section(route, z)
const railLine = [[-190, -285], [1400, -285], [1580, -270], [1790, -220], [2020, -154],
  [2140, -142], [2260, -177], [2430, -217], [2750, -217], [3150, -180], [3720, -60]]
export const trackX = z => section(railLine, z)

function asphalt(rng) {
  return texture(256, (i, j, u, v) => {
    const d = Math.abs(u - .5)
    let value = 75 + (rng() - .5) * 21 - 5 * Math.cos(u * 51)
    if (d > .401) value = 151 + (rng() - .5) * 28 - (j % 32 === 0 || i % 16 === 0 ? 37 : 0)
    if (Math.abs(d - .4) < .009) value = 191
    if (Math.abs(d - .363) < .006 || (d < .007 && v > .65)) return [219, 211, 176]
    return [value, value + 1, value + 3]
  })
}

export function rail(parent, rng) {
  const track = new Surface()
  const bed = texture(256, (i, j, u, v) => {
    const d = Math.abs(u - .5)
    const noise = (rng() - .5) * 58
    const l = 92 + noise
    if (d < .273 && (v * 8) % 1 < .4) {
      if (Math.abs(d - .146) < .026) return [51, 49, 45]
      return [l + 49, l + 42, l + 31]
    }
    return [l + 12, l + 5, l]
  })
  const cross = [[-2.55, .01], [-1.76, .27], [1.76, .27], [2.55, .01]]
  const lines = new Surface()
  // Nu folosim rezerva extinsă a campingului, nici pentru balast.
  for (const part of [[[-1550, -285], [-465, -285]], railLine]) {
    track.grid(part, 4, ([z, x], i) => [x + cross[i][0], cross[i][1], z, 0xffffff,
      (cross[i][0] + 2.55) / 5.1, z / 4.8])
    for (const offset of [-.7525, .7525]) {
      const railProfile = [[-.042, .27], [-.042, .465], [.042, .465], [.042, .27]]
      lines.grid(part, 4, ([z, x], i) => [x + offset + railProfile[i][0], railProfile[i][1],
        z, (i === 0 || i === 3) ? 0x69544b : 0xbeb9ad])
    }
  }
  track.mesh(parent, 'Balast și traverse', new T.MeshLambertMaterial({map: bed})).receiveShadow = true
  lines.mesh(parent, 'Șine', new T.MeshStandardMaterial({vertexColors: true, metalness: .36, roughness: .5}))
}

export function streets(parent, rng) {
  const roads = new Surface()
  function lane(points, width, height, east = false) {
    roads.grid(points, 2, ([x, z], i) => {
      const offset = (i - .5) * width
      return east ? [x, height, z - offset, 0xffffff, i, x / 9]
        : [x + offset, height, z, 0xffffff, i, z / 9]
    })
  }
  lane(route.map(([z, x]) => [x, z]), 12, .095)
  lane([[-316, -1550], [-316, -465]], 11, .069)
  lane([[-316, -190], [-316, 1510]], 11, .069)
  lane([[-268, -190], [-268, 213]], 8.5, .046)
  for (const z of blocks) {
    lane([[-271, z], [boulevard(z) - 4.7, z]], z === 213 ? 10 : 8, .061, true)
  }
  for (const x of avenues) {
    const end = blocks.filter(z => boulevard(z) > x + 23).at(-1)
    if (end > 213) lane([[x, 213], [x, end]], 7, .042)
  }
  roads.mesh(parent, 'Șosele și străzi', new T.MeshLambertMaterial({map: asphalt(rng)})).receiveShadow = true

  const masts = new Surface(), lenses = new Surface(), pools = []
  function light(x, z, alongX = false) {
    const y = 7.1 + rng() * .25
    masts.box(x, 0, z, .15, y, .15, 0x464956)
    masts.box(x + (alongX ? 0 : .78), y, z + (alongX ? .78 : 0),
      alongX ? .18 : 1.75, .14, alongX ? 1.75 : .18, 0x393e50)
    lenses.box(x + (alongX ? 0 : 1.5), y - .17, z + (alongX ? 1.5 : 0),
      alongX ? .46 : .98, .17, alongX ? .98 : .46, 0xffc288)
    pools.push([x + (alongX ? 0 : 4), .112, z + (alongX ? 4 : 0),
      alongX ? 22 : 14, 1, alongX ? 14 : 22, 0xffa758])
  }
  for (let z = -745; z < 1480; z += 37) {
    light(boulevard(z) - 5.4, z)
    if (z > -180 && z < 205) light(-272.6, z)
  }
  for (const z of [213, 429, 675, 951, 1227]) {
    for (let x = -245; x < boulevard(z) - 18; x += 44) light(x, z - 4.6, true)
  }
  masts.mesh(parent, 'Stâlpi de iluminat')
  const lamps = lenses.mesh(parent, 'Lămpi', new T.MeshBasicMaterial({vertexColors: true}))
  const amber = patches(parent, 'Lumină pe asfalt', pools, true)
  return power => {
    lamps.material.color.setScalar(.32 + 3.2 * power)
    amber.visible = power > .01
    amber.material.opacity = .64 * power
  }
}
