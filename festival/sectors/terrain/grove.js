import * as T from 'three'
import {coast} from './sections.js'
import {boulevard, blocks} from './roads.js'
import {Surface, instance, patches} from './mesh.js'

export function grove(parent, rng) {
  const foliage = [], branches = [], trunks = [], shadows = []
  const tones = [0x6d783a, 0x576933, 0x8c9042, 0x76804d, 0x4c643e, 0x61714c]
  function tree(x, z, size, tall = false) {
    if (z >= -480 && z <= -175 && x < 320) return
    if (x < -286 && z > 655 && z < 795) return
    const radius = size * (tall ? .12 : .38)
    const color = tall ? 0x455b3b : tones[Math.floor(rng() * tones.length)]
    const trunk = size * (tall ? .10 : .28)
    const y = (size + trunk) / 2
    foliage.push([x, y, z, radius, size - y, radius * .9, color, rng() * 6])
    trunks.push([x, y / 2, z, size * .023, y, size * .023, 0x795b43])
    if (!tall && size > 5.5 && Math.abs(z) < 730) {
      for (const sign of size > 7 ? [-1, 1] : [1]) {
        const r = radius * (.53 + .29 * rng())
        branches.push(foliage.length)
        foliage.push([x + sign * radius * .59, y - .5 + rng(), z - .3, r, r * .88,
          r * .95, color, rng() * 6])
      }
    }
    shadows.push([x, .018, z, radius * 4.4, 1, radius * 4.4, 0x13181c])
  }

  for (let z = -1110; z < 1410; z += 13 + rng() * 6) {
    // Two broken lines on opposite sides of the railway.
    if (rng() > .27) tree(-297 - 3 * rng(), z, 5 + rng() * 9, rng() < .32)
    if (rng() > .47) tree(-278, z + 6, 4 + rng() * 4)
    if (rng() < .6 && Math.abs(z) > 85 && Math.abs(z - 245) > 42) {
      tree(boulevard(z) + 10, z, 5 + 6 * rng(), true)
    }
  }
  for (let x = -258; x < 264; x += 8 + rng() * 7) {
    if (rng() < .8) tree(x, -486 - 2 * rng(), 6 + rng() * 9, rng() > .6)
    if (rng() < .68) tree(x, 222, 4 + 3 * rng())
  }
  for (const z of blocks.slice(1)) {
    for (let x = -251; x < boulevard(z + 9) - 13; x += 17 + rng() * 12) {
      if (Math.abs((x + 268) % 106 - 53) < 43) tree(x, z + 6.7, 4 + rng() * 6)
    }
  }
  // Scrub islands in the open ground beyond the coastal road.
  for (let i = 0; i < 44; i++) {
    const z = -1400 + rng() * 1530
    const width = coast(z + 25) - boulevard(z) - 112
    if (width < 10 || Math.abs(z) < 105) continue
    const x = boulevard(z) + 20 + width * rng()
    for (let j = 0; j < 5; j++) tree(x + rng() * 9, z + rng() * 17, 3 + rng() * 7)
  }

  // The head of the bluff has lower, salt-swept shrubs in broken groups.
  for (let i = 0; i < 62; i++) {
    const z = rng() * 1450 - 760
    const x = coast(z) - 53
    for (let j = 0; j < 4; j++) {
      const r = 1 + rng() * 2.8
      foliage.push([x + rng() * 7, .54, z + rng() * 6, r, r * .42, r * 1.21,
        tones[Math.floor(rng() * tones.length)], rng() * 6])
    }
  }
  // Păstrăm fiecare arbore. La densitate mare, coroanele îndepărtate pierd doar lobii secundari.
  if (foliage.length > 1630) {
    branches.sort((a,b) => Math.abs(foliage[b][2])-Math.abs(foliage[a][2]))
    const trim = new Set(branches.slice(0,foliage.length - 1630))
    let out = 0
    for (let i = 0; i < foliage.length; i++) if (!trim.has(i)) foliage[out++] = foliage[i]
    foliage.length = out
  }
  const crown = new T.OctahedronGeometry(1)
  const rgb = []
  const points = crown.getAttribute('position')
  for (let i = 0; i < points.count; i++) {
    const y = points.getY(i)
    const v = .81 + .47 * y
    rgb.push(v * (1 + y * .21), v, .87 * v)
    points.setX(i, points.getX(i) + y * .18)
  }
  crown.setAttribute('color', new T.Float32BufferAttribute(rgb, 3))
  crown.computeVertexNormals()
  const trees = []
  const wood = new T.MeshLambertMaterial(), leaves = new T.MeshLambertMaterial({vertexColors: true})
  const trunk = new T.CylinderGeometry(.63, 1, 1, 3, 1, true)
  for (const [label, min, max] of [['nord', -1600, 0], ['litoral', 0, 720], ['stațiune', 720, 1550]]) {
    const within = ([x, y, z]) => z >= min && z < max
    const canopy = instance(parent, 'Frunziș · ' + label, crown, leaves, foliage.filter(within))
    const stems = instance(parent, 'Trunchiuri · ' + label, trunk, wood, trunks.filter(within))
    trees.push({canopy, stems, min, max})
  }
  const shade = patches(parent, 'Umbră sub coroane', shadows)

  // Windblown tufts: three blades per clump, never on a reserved surface.
  const tufts = new Surface()
  for (let i = 0; i < 960; i++) {
    const z = rng() * 900 - 450
    const x = i % 2 ? -281 + rng() * 7 : boulevard(z) + 7 + rng() * 10
    if (z < -194 && x < 301) continue
    for (let j = 0; j < 3; j++) {
      const px = x + rng() * .2, pz = z + rng() * .4
      const w = .017 + rng() * .051
      tufts.indices.push(tufts.add(px - w, 0, pz, 0x706b3a), tufts.add(px + w, 0, pz + w, 0x978244),
        tufts.add(px + rng() * .25 - .055, .2 + rng() * .57, pz + rng() * .24, 0xf6d88c))
    }
  }
  const blades = tufts.mesh(parent, 'Ierburi de acostament',
    new T.MeshLambertMaterial({vertexColors: true, side: T.DoubleSide}))
  return (z, detail) => {
    blades.visible = detail && z < 630
    shade.visible = z < 1050
    for (const {canopy, stems, min, max} of trees) {
      canopy.visible = stems.visible = z >= min - 970 && z <= max + 800
    }
  }
}
