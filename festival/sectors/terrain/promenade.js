import * as T from 'three'
import {Surface, instance, patches, texture} from './mesh.js'
import {coast, lagoon, lip, rows, section} from './sections.js'

function monument(parent) {
  const stone = new Surface()
  // Profilurile sunt trase în elevație, apoi extrudate. Cele două picioare
  // continuă deasupra arcelor. Fiecare aripă are două semiluni concentrice.
  function band(side, steps, depth, cut) {
    const faces = [[], [], [], []]
    const tones = [0xfff9ed, 0xeadfc9, 0xf6f1e4, 0xd7c9b3]
    for (let i = 0; i <= steps; i++) {
      const [[a, y], [b, h]] = cut(i/steps)
      const row = [[side*a,y,depth/2], [side*b,h,depth/2],
        [side*b,h,-depth/2], [side*a,y,-depth/2]]
      // Normale comune de-a lungul arcului și muchii ferme între fețe.
      for (let k = 0; k < 4; k++) {
        const color = tones[k]
        const current = [row[k], row[(k+1)%4]].map(([x,y,z]) =>
          stone.add(x,y,z,color,(x+z)/2,y/19))
        if (i) stone.quad(...faces[k], current[1], current[0])
        faces[k] = current
      }
      if (!i || i === steps) stone.quad(...row.map(p => stone.add(...p,0xe5d9c7)))
    }
  }
  for (const sign of [-1, 1]) {
    band(sign, 24, 1.70, t => {
      const q = 2*t-1
      const x = .02 + q*q*1.77
      const y = .28 + t*18.22
      return [[x,y],[x+.72,y-.67*t**12]]
    })
    for (const [start, radius, rise, width, depth] of [[.72,2.1,3.83,.41,2.2],[1.1,1.45,1.74,.26,4.7]]) {
      band(sign, 16, depth, t => {
        const a = (2*t-1)*1.32
        const reach = 1 - Math.cos(a)
        const x = start + radius*reach/(1-Math.cos(1.32))
        const y = 9.25 + rise*Math.sin(a)
        return [[x,y],[x+width*Math.cos(a),y-width*Math.sin(a)]]
      })
    }
  }
  stone.box(0, -.2, 0, 15, .41, 12, 0xb69d81)
  stone.box(0, .21, 0, 12, .07, 9, 0xe7d8bb)
  const limestone = texture(64, (i,j) => {
    const c = 245 + 6*Math.sin(i*53+j*23) - (j === 24 || j === 37 ? 21 : 0)
    return [c,c,c]
  })
  const material = new T.MeshStandardMaterial({vertexColors: true, roughness: .78,
    map: limestone, emissiveMap: limestone, side: T.DoubleSide, emissive: 0xffe6be})
  const obelisk = stone.mesh(parent, 'Obelisc pe plaja centrală', material)
  // Surface.mesh mută coordonatele în spațiul părintelui. Aici rotim local.
  obelisk.geometry.translate(...parent.position.toArray())
  obelisk.position.set(343, 0, 2010).sub(parent.position)
  obelisk.rotation.y = 1.08
  return material
}

function terraces(walk, glow, lamps, pools) {
  const paint = [0x317582, 0xb44b40, 0xd89549, 0x337974]
  for (const [j, z] of [1440, 1510, 1560, 1610, 1650, 1705, 1750, 1790, 1830, 1863,
    1890, 1920, 1950, 1982, 2120, 2150, 2180, 2210, 2240, 2270, 2300, 2330, 2360].entries()) {
    const x = lip(z) - 27
    if (z >= 1900 && x - 10 < section(lagoon, z, 2) + 22) continue
    walk.box(x, 0, z, 17, .24, 21, 0xae8868)
    walk.box(x - 4.7, .24, z, 7.2, 3.9, 19, 0xe6c79c)
    walk.box(x - 1, .84, z, .42, 2.8, 17.5, 0x26485a)
    walk.box(x - 3.1, 4.14, z, 12.2, .4, 20, paint[j % 4])
    glow.box(x + 3, 4.2, z, .16, .21, 20, j % 3 ? 0xffae59 : 0x54f1f0)
    for (const side of [-1, 1]) {
      lamps.push([x + 7, 1.95, z + side * 8, .19, 3.5, .19, 0x543a35])
      lamps.push([x + 4.3, 3.71, z + side * 4.5, 7, .16, 8.6, side > 0 ? 0xffe4ae : paint[j % 4]])
      lamps.push([x + 4.3, .67, z + side * 4.5, 2.7, .88, 1.7, 0xe4cdb0])
    }
    pools.push([x + 11, .26, z, 19, 1, 23, 0xff814b])
  }
}

function parasols(parent) {
  const canvas = new T.ConeGeometry(1, 1, 8, 1, true)
  const caps = [], poles = [], shade = []
  const colors = [0xf8e2b2, 0xe27154, 0x4ab4b1, 0xfff0d7, 0xe4b55f]
  for (let z = 1826; z < 2310; z += 8) {
    if (Math.abs(z - 2010) < 20 || Math.abs(z - 2050) < 18 || z % 48 < 8) continue
    for (let j = 0; j < 5; j++) {
      const x = lip(z) + (coast(z) - lip(z)) * (.072 + j * .045)
      caps.push([x, 2.24, z, 2.2, .75, 2.2, colors[(j + Math.floor(z / 48)) % 5]])
      poles.push([x, 1.19, z, .09, 2.75, .09, 0x98603f])
      shade.push([x, .04, z, 7, 1, 7, 0x453123])
    }
  }
  return [
    instance(parent, 'Umbrele de plajă', canvas, new T.MeshLambertMaterial({side: T.DoubleSide}), caps),
    instance(parent, 'Tije de lemn', new T.CylinderGeometry(.5, .5, 1, 3, 1, true), new T.MeshLambertMaterial(), poles),
    patches(parent, 'Umbră pe nisip', shade)
  ]
}

export function promenade(parent) {
  const paving = new Surface(), stone = new Surface(), light = new Surface()
  const poles = [], fixtures = [], pools = []
  const route = rows.filter(z => z >= 420 && z <= 2800)
  const bands = [-15, -14.4, -11.8, -11.4, -5.2, -4.8, -2.6, -2]
  paving.grid(route, bands.length, (z, i) => {
    const bridge = Math.max(0, 1 - Math.abs(z - 2050) / 40)
    return [lip(z) + bands[i], .094 + .83 * bridge, z,
      [0x92674e, 0xdfb783, 0xf2dab1, 0xb08f76, 0xb08f76, 0xf4debc, 0xffedc6, 0x946752][i],
      bands[i] / 6, z / 6]
  })
  const tile = texture(64, (x, y) => {
    const c = (y % 4 === 0 || (x + (y & 4)) % 8 === 0) ? 185 : 236 + 9 * Math.sin(x + y * 5)
    return [c, c, c]
  })
  paving.mesh(parent, 'Promenadă și pod', new T.MeshLambertMaterial({map: tile, vertexColors: true}))
  // Tăblierul și parapetele podului au aceleași secțiuni ca pavajul.
  const span = route.filter(z => z >= 2010 && z <= 2090)
  for (const dx of [-15, -2]) {
    stone.grid(span, 2, (z, i) => [lip(z)+dx, .09 + .83*(1 - Math.abs(z-2050)/40) + i*1.14, z, 0xb9987e])
    light.grid(span, 2, (z, i) => [lip(z)+dx + (i-.5)*.4, 1.25 + .83*(1-Math.abs(z-2050)/40), z, 0xffba70])
  }
  stone.grid(span, 2, (z, i) => [lip(z) - 2 - 13*i, -.42 + .83*(1 - Math.abs(z-2050)/40), z, 0x775f4d])
  for (let z = 445; z < 2795; z += 22) {
    if (Math.abs(z - 2050) < 44) continue
    const x = lip(z) - 4
    poles.push([x, 2.35, z, .18, 4.7, .18, 0x364653])
    fixtures.push([x, 4.78, z, .77, .77, .77, 0xffcd86])
    pools.push([x - 3, .14, z, 16, 1, 21, 0xffac5b])
  }
  terraces(stone, light, poles, pools)
  for (const x of [340.5, 345.5]) {
    for (const z of [2006.5, 2013.5]) {
      fixtures.push([x, .38, z, .65, .34, .65, 0xfff0c4])
      pools.push([x, .30, z, 7, 1, 7, 0xffbd78])
    }
  }
  stone.mesh(parent, 'Terase și parapete', new T.MeshLambertMaterial({vertexColors: true, side: T.DoubleSide}))
  const strip = light.mesh(parent, 'Contururi chihlimbar', new T.MeshBasicMaterial({vertexColors: true}))
  const posts = instance(parent, 'Mobilier și felinare', new T.BoxGeometry(), new T.MeshLambertMaterial(), poles)
  const bulbs = instance(parent, 'Globuri de pe faleză', new T.OctahedronGeometry(.6), new T.MeshBasicMaterial(), fixtures)
  const halos = patches(parent, 'Lumină pe promenadă', pools, true)
  const symbol = monument(parent)
  const umbrellas = parasols(parent)
  return (power, near, detail) => {
    posts.visible = bulbs.visible = near
    strip.material.color.setScalar(.52 + 2.6 * power)
    bulbs.material.color.setScalar(.66 + 4.5 * power)
    symbol.emissiveIntensity = power * .44
    halos.visible = near && power > .01
    halos.material.opacity = .64 * power
    for (const mesh of umbrellas) mesh.visible = detail
  }
}
