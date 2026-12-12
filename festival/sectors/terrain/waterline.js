import * as T from 'three'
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
  bed.grid(channel, 3, (z, i) => water([275, 302, coast(z) - 5][i], z, i ? 0x347d86 : 0x65b3a5))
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

function wreck(base) {
  const hull = new Surface()
  // Două fragmente de bordaj cu înălțimi diferite la ruptură. Un capăt
  // scufundat, coaste dezvelite și goluri în locul punții continue.
  const plates = [0x7d392b, 0xa14b2d, 0x97442a, 0x743228, 0xc36a3c, 0x8c4234]
  const sections = [
    [[-65, 1.4, 8], [-58, 5.7, 7.7], [-48, 8.3, 7.2], [-38, 8.9, 5.3],
      [-29, 9.1, 5.2], [-22, 9.1, 3.5], [-15, 9, 5], [-9, 8.9, 1.3], [-6, 8.7, 1]],
    [[2, 8.8, .85], [7, 9, 4.2], [16, 9, 4.9], [25, 9, 4.8], [35, 8.6, 2.8],
      [39, 8, 3.2], [45, 7.6, .9], [58, 6.5, 1.8], [63, 5, 2], [66, 2.1, .6]]
  ]
  for (const part of sections) {
    for (const side of [-1, 1]) {
      const edge = (i, top) => {
        const [z, w, h] = part[i]
        return [side * (w - (top ? 0 : 1.1)), top ? h + .42 * Math.sin(z + side) : -2, z]
      }
      for (let i = 1; i < part.length; i++) {
        const strip = [edge(i-1, false), edge(i, false), edge(i, true), edge(i-1, true)]
        hull.quad(...strip.map(p => hull.add(...p, plates[i % plates.length])))
        const [x, y, z] = strip[2]
        hull.box(x, -.7, z, .33, y + 1.15, .41, 0x582e26)
        if (i % 3) hull.box(0, y - .25, z, 2 * Math.abs(x), .28, .54, 0x75392a)
      }
    }
  }
  hull.loft([[0,-1,-64.5,2,1.5], [0,8,-65,3,1.4]], 0x874631)
  hull.box(0, 6.6, -51, 12, .28, 12, 0x933f25)
  hull.box(0, -.62, 18, 15, 5.2, 18, 0x482f2b)
  for (let i = 0; i < 3; i++) {
    const y = 4.58 + 2.35 * i
    hull.box(0, y, 17, 15 - 2*i, .4, 13 - i, 0x8b4430)
    hull.box(0, y + .4, 17, 12 - 2*i, 1.95, 10 - i, 0x592f28)
    for (let j = -2; j <= 2; j++) {
      hull.box(0, y + 1.04, 17 + 1.42*j, 12.2 - 2*i, .78, .93, 0x261e20)
    }
  }
  hull.box(0, 11.63, 17, 9, .4, 9, 0xab5a36)
  hull.loft([[0, 12, 19, 3.7, 4.3], [.36, 16, 20, 3.1, 3.7]], 0x763528)
  hull.loft([[0, 6.8, -49, .6, .6], [1.5, 16.8, -47, .24, .24]], 0x6a362d)
  const ship = hull.mesh(base, 'Epava Evangelia', new T.MeshStandardMaterial({
    vertexColors: true, metalness: .24, roughness: .83, side: T.DoubleSide
  }))
  ship.rotation.y = -.29
  ship.position.set(718, seaLevel, 163)
}

export function coastline(base, rng) {
  wreck(base)
  const blocks = new Surface(), stones = []
  // Tronsoane interpretate. Amplasarea nu descrie stadiul șantierului.
  for (const [z, endX, endZ] of [[188, 646, 149], [598, 393, 624], [1195, 371, 1170],
    [1950, 628, 1962], [2465, 776, 2516]]) {
    const start = coast(z) - 10
    const n = Math.ceil((endX - start) / 8)
    const points = Array.from({length: n + 1}, (_, i) => i / n)
    blocks.grid(points, 4, (t, i) => {
      const edge = i === 0 || i === 3
      return [T.MathUtils.lerp(start, endX, t), seaLevel + (edge ? -.7 : 1.2),
        T.MathUtils.lerp(z, endZ, t) + [6, 2, -2, -6][i], edge ? 0x686459 : 0xc6b699]
    })
    for (let j = 0; j < n * 3; j++) {
      const t = j / (n * 3)
      stones.push([T.MathUtils.lerp(start, endX, t), seaLevel + .4,
        T.MathUtils.lerp(z, endZ, t) + (j % 2 ? 3 : -3), 3 + rng(), 1 + .9*rng(),
        1.85 + rng(), rng() > .5 ? 0x94897b : 0x787777, rng()*2])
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
