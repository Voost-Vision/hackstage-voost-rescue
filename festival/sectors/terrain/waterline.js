import * as T from 'three'
import {wreck} from './wreck.js'
import {Surface, instance, texture} from './mesh.js'
import {channel, coast, lagoon, rows, seaLevel, section} from './sections.js'

export function lake(base, rng) {
  const bed = new Surface(), banks = new Surface()
  const samples = rows.filter(z => z >= lagoon[0][0] && z <= lagoon.at(-1)[0])
  const water = (x, z, tone) => [x, seaLevel, z, tone, x / 43, z / 35]
  bed.grid(samples, 5, (z, i) => {
    const x = T.MathUtils.lerp(section(lagoon, z), section(lagoon, z, 2), i / 4)
    return water(x, z, [0x73c1ac, 0x348b8b, 0x297487, 0x347d86, 0x65b3a5][i])
  })
  // Un canal între nisip și oglinda lacului. Ultimul rând intră sub valuri.
  bed.grid(channel, 4, (z, i) => {
    const p = water([275, 302, coast(z)-5, coast(z)-3][i], z, i ? 0x347d86 : 0x65b3a5)
    if (i === 3) p[1] -= .61
    return p
  })
  const ripples = texture(128, (i, j) => {
    const c = 213 + rng() * 24 + 14 * Math.sin(j * .92 + Math.sin(i * .15))
    return [c, c, c + 6]
  })
  const material = new T.MeshStandardMaterial({vertexColors: true, map: ripples,
    roughness: .36, metalness: .08, emissive: 0x08363e})
  bed.mesh(base, 'Lacul Costinești și canalul', material)
  // Maluri în două pante, cu fâșie deschisă la nivelul apei.
  for (const sign of [-1, 1]) {
    const parts = sign < 0 ? [samples] :
      [samples.filter(z => z <= channel[0]), samples.filter(z => z >= channel[1])]
    for (const part of parts) {
      banks.grid(part, 4, (z, j) => {
        const i = sign > 0 ? j : 3 - j
        const x = section(lagoon, z, sign > 0 ? 2 : 1)
        return [x + sign * [0, 3, 10, 12][i], [seaLevel, -5.9, -.6, 0][i], z,
          [0xc1aa78, 0x849664, 0x647d51, 0xafb482][i]]
      })
    }
  }
  for (const [i, z] of [samples[0], samples.at(-1)].entries()) {
    const x = section(lagoon, z)
    banks.wall([x + (i ? 13 : -12), seaLevel, z], [x + (i ? -12 : 13), seaLevel, z],
      -seaLevel, 0x859752)
  }
  for (const z of channel) {
    const end = coast(z)
    banks.box((275 + end) / 2, seaLevel - .3, z, end - 275, 7.5, 1.65, 0xbaad97)
    banks.box((275 + end) / 2, .2, z, end - 275, .23, 1.92, 0xe7daca)
  }
  // Taluzul se întâlnește cu peretele canalului deasupra apei.
  banks.mesh(base, 'Malurile lacului și cheiurile', new T.MeshLambertMaterial({
    vertexColors: true, side: T.DoubleSide
  }))
  return power => { material.emissiveIntensity = .1 + .26 * power }
}

export function coastline(base, rng) {
  wreck(base)
  const blocks = new Surface(), stones = []
  // Axe în grila studioului, după TCI din 10 iulie. La plaja centrală
  // există și un braț transversal. Cele 285 de pietre păstrează seria RNG.
  const piers = [
    [coast(190)-10,190,765,433,61], [coast(577)-10,577,342,606,10],
    [coast(1211)-10,1211,576,1164,56], [coast(1874)-10,1874,675,1800,43],
    [613,1819,635,1956,22,.12], [coast(2092)-10,2092,812,1958,50],
    [coast(2563)-10,2563,973,2468,43]
  ]
  for (const [x,z,endX,endZ,count,lower=0] of piers) {
    const length = Math.hypot(endX-x, endZ-z)
    const dx = (endX-x)/length, dz = (endZ-z)/length
    const n = Math.ceil(length/20)
    const points = Array.from({length: n + 1}, (_, i) => i / n)
    points.push(1 + 6/length)
    // Miez deschis de piatră, taluz de anrocamente și capăt scufundat.
    blocks.grid(points, 6, (t,i) => {
      const rough = Math.sin(t*length*.28 + x + i)
      const offset = [9,5.5,2.1,-2.1,-5.5,-9][i] + .56*rough
      const h = t > 1 ? -1.5 : [-1.5,.87,1.32,1.32,.87,-1.5][i] - lower + .04*rough
      const color = [0x545450,0x93908a,0xe3d5bc,0xe3d5bc,0xaaa193,0x545450][i]
      return [x+t*length*dx-offset*dz, seaLevel+h, z+t*length*dz+offset*dx, color]
    })
    for (let j = 0; j < count; j++) {
      const d = (j+.5)*length/count, side = j%2 ? 5 : -5
      stones.push([x+d*dx-side*dz, seaLevel+.45, z+d*dz+side*dx,
        4 + rng(), 1 + .9*rng(), 2.45 + rng(), rng() > .5 ? 0xb5afa3 : 0x857f79, rng()*2])
    }
  }
  blocks.mesh(base, 'Diguri din anrocamente')
  const boulders = instance(base, 'Pietrele digurilor', new T.OctahedronGeometry(1),
    new T.MeshLambertMaterial(), stones)
  const updateLake = lake(base, rng)
  return (power, detail) => {
    updateLake(power)
    boulders.visible = detail
  }
}
