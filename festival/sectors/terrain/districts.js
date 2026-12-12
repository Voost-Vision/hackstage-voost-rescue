import * as T from 'three'
import {Surface, instance, patches} from './mesh.js'
import {boulevard, trackX} from './roads.js'
import {facade} from './town.js'
import {lagoon, lip, section} from './sections.js'

// Un modul de fațadă cu UV pe travei și etaje. Acoperișurile folosesc
// marginea opacă a texturii, ca să nu se aprindă odată cu ferestrele.
function moduleGeometry(hotel) {
  const block = new Surface()
  for (const sign of [-1, 1]) {
    const a = [-sign*.5, 0, sign*.5], b = [sign*.5, 0, sign*.5], c = [sign*.5, 0, -sign*.5]
    block.wall(a, b, 1, 0xffffff, 0, 0, hotel ? .75 : .625, hotel ? .75 : .25)
    block.wall(b, c, 1, 0xffffff, .25, 0, hotel ? 1.25 : .5, hotel ? .75 : .25)
    const p = (x, y, z) => block.add(x, y, z, hotel ? 0xb9ab9c : 0xad5642, .002, .12)
    const eave = sign*.52, apex = hotel ? 1 : 1.32
    block.quad(p(-eave, 1, eave), p(eave, 1, eave), p(eave, apex, 0), p(-eave, apex, 0))
    if (!hotel) block.indices.push(p(eave, 1, eave), p(eave, 1, -eave), p(eave, apex, 0))
  }
  return block.mesh(new T.Group(), '').geometry
}

function clear(x, z, halfWidth, halfDepth) {
  // Gabaritul fiecărui lot trebuie să încapă între străzi, apă și cale.
  const west = x - halfWidth, east = x + halfWidth
  if (east > -325 && z - halfDepth < 1516) return false
  if (east > -233 && west < -38 && z + halfDepth > 2050 && z - halfDepth < 2302) return false
  if (east > 128 && west < 220 && z + halfDepth > 2270 && z - halfDepth < 2390) return false
  if (east > 465 && z + halfDepth > 2460 && z - halfDepth < 2670) return false
  for (const p of [z-halfDepth, z, z+halfDepth]) {
    if (east > lip(p) - 48 || Math.abs(trackX(p)-x) < halfWidth+9) return false
    if (p < 1910 && east > boulevard(p)-12) return false
    if (p > 1875 && p < 2420 &&
        west < section(lagoon, p, 2)+29 && east > section(lagoon, p)-29) return false
  }
  return true
}

function southHotel(batch, trim, pool) {
  // Fațadă în trepte la sud. Silueta și bazinele sunt fictive.
  for (let k = 0; k < 3; k++) {
    const x = 533 + 9*k, z = 2531 + k*27, n = 6 + k
    for (const sign of [-1, 1]) {
      const a = [x - sign*10, 0, z + sign*13.5], b = [x + sign*10, 0, z + sign*13.5]
      const c = [x + sign*10, 0, z - sign*13.5]
      batch.wall(a, b, n*3.2, 0xffe6c6, 0, 0, .75, n/8)
      batch.wall(b, c, n*3.2, 0xd1e8e4, 0, 0, 1, n/8)
    }
    trim.box(x, n*3.2, z, 22, .45, 28, 0xe9ded2)
    for (let j = 1; j < n; j++) trim.box(x+10.7, j*3.2, z, 2.4, .45, 26.8, 0xfff2d5)
  }
  trim.box(496, 0, 2562, 42, .17, 74, 0xead8b8)
  pool.box(496, .17, 2562, 26, .12, 57, 0x28b2cf)
}

export function districts(town, streets, grove, rng) {
  const homes = [], hotels = [], crowns = [], trunks = [], shadows = []
  const roads = new Surface(), plots = new Surface(), station = new Surface()
  const facades = facade(rng), fronts = new Surface(), basins = new Surface()
  const palette = [0xffe9cf, 0xd5e5e5, 0xe8c5a5, 0xfff4e3, 0xffdfd1]
  function tree(x, z) {
    const r = 2.9 + rng()*2.9, h = 1.25*r
    crowns.push([x, h, z, r, h*.83, r, rng() < .5 ? 0x687d44 : 0x48664c, x])
    trunks.push([x, h/2, z, .24, h, .24, 0x684638])
  }
  const rectangle = (batch, x, z, w, d, h, color) =>
    batch.grid([z-d/2, z+d/2], 2, (pz, i) => [x + (i-.5)*w, h, pz, color])
  // Loturi discontinue la vest, vile, apoi fronturi mai înalte spre mare.
  const spacing = 106
  for (let z = 556; z < 3460; z += 120) {
    for (let x = -692; x < 565; x += spacing) {
      if (x < -520 && z < 920 || x < -420 && z > 3050 || z > 3210 && x < -100) continue
      if (clear(x + 53, z, 54, 4)) rectangle(roads, x+53, z, 108, 8, .066, 0x696970)
      if (clear(x, z+60, 4, 61)) rectangle(roads, x, z+60, 8, 122, .078, 0x666773)
      for (let col = 0; col < 3; col++) {
        for (let row = 0; row < 3; row++) {
          const px = x+20+col*33, pz = z+22+row*38
          if (!clear(px, pz, 16, 18)) continue
          const dense = px > -245 && pz < 2980
          // Decalajul pe loturi evită alinierea tuturor golurilor dintr-un cartier.
          const phase = ((px + 800)*.618 + pz*.414) % 1
          const hotel = dense && px > 0 && col === 2 && (rng() + phase) % 1 < .72
          rectangle(plots, px, pz, 32, 37, .014, rng() < .55 ? 0xa2a76e : 0xcbbba1)
          if ((rng() + phase) % 1 < (dense ? .26 : .5)) {
            tree(px, pz)
            continue
          }
          const w = 15 + rng()*8, d = hotel ? 28 : 13 + rng()*9
          const h = hotel ? 16 + rng()*7 : 5 + rng()*3
          const tone = palette[Math.floor(palette.length*rng())]
          const items = hotel ? hotels : homes
          items.push([px, 0, pz, w, h, d, tone])
          shadows.push([px, .034, pz, w*2.35, 1, d*2.18, 0x2d2336])
          if ((rng() + phase) % 1 > .69) tree(px-12, pz-14)
          if (dense && !hotel && rng() < .18) rectangle(basins, px+3, pz+13, 14, 4, .055, 0x54b8bf)
        }
      }
    }
  }
  // Fragmentul vechi al stațiunii, micul peron și piața cu arbori.
  rectangle(roads, -54, 2180, 132, 10, .066, 0x82736a)
  rectangle(plots, -71, 2123, 100, 86, .014, 0xcdb993)
  for (let z = 2088; z < 2168; z += 16) {
    for (const x of [-93, -32]) tree(x, z)
  }
  station.box(-126, 0, 2117, 9, .55, 116, 0xccbfaf)
  station.box(-113, 0, 2117, 14, 5, 40, 0xe5be93)
  station.box(-115, 5, 2117, 21, .45, 44, 0x985444)
  for (let z = 1910; z < 2390; z += 14) {
    const x = section(lagoon, z) - 21
    if (Math.abs(z - 2180) > 10) tree(x, z)
    if (z > 2115 && Math.abs(z - 2300) > 75) tree(section(lagoon, z, 2) + 21, z)
  }
  for (let z = 2700; z < 3590; z += 24) tree(lip(z) - 28, z)
  // Al doilea peron, la nord de Costinești Tabără.
  station.box(-293, 0, 723, 8, .53, 105, 0xbfb5ac)
  station.box(-304, 0, 723, 12, 4.8, 39, 0xe4c695)
  station.box(-302, 4.8, 723, 17, .45, 42, 0x984f42)
  southHotel(fronts, station, basins)
  const abbey = new Surface()
  abbey.box(1099, 0, 4498, 82, .18, 88, 0xcac29c)
  abbey.box(1099, .18, 4498, 28, 8, 13, 0xfff1de)
  abbey.loft([[1099,8,4498,30,15], [1099,12,4498,26,3]], 0x5b797d)
  for (const x of [1093, 1106]) {
    const h = x === 1093 ? 17 : 20
    abbey.box(x, 8, 4498, 7, h-8, 7, 0xffead0)
    abbey.loft([[x,h,4498,8,8], [x,h+3,4498,5.5,5.5], [x,h+5,4498,.5,.5]], 0x345968)
    abbey.box(x, h+5, 4498, .25, 2, .25, 0xeabd67)
    abbey.box(x, h+6.3, 4498, 1.4, .21, .22, 0xeabd67)
  }
  for (const z of [4467, 4529]) {
    abbey.box(1099, .18, z, 63, 5, 12, 0xe9dbc6)
    abbey.loft([[1099,5,z,65,13], [1099,8,z,57,1]], 0x90614b)
  }
  abbey.mesh(town, 'Sfânta Elena de la Mare · siluetă')
  fronts.mesh(town, 'Frontul de cazare din sud', facades)
  station.mesh(town, 'Peron, haltă și balcoane')
  const streetsMesh = roads.mesh(streets, 'Străzi în vest și în Schitu')
  const gardens = plots.mesh(town, 'Parcelele din stațiune')
  const water = basins.mesh(town, 'Bazine de vară')
  const house = moduleGeometry(false), crown = new T.OctahedronGeometry(1)
  const trunk = new T.CylinderGeometry(.8, 1, 1, 3, 1, true)
  const leaves = new T.MeshLambertMaterial()
  instance(town, 'Hoteluri cu terasă', moduleGeometry(true), facades, hotels)
  const groups = []
  for (const [label, from, to] of [['vest', 500, 1510], ['centru', 1510, 2440], ['sud', 2440, 3700]]) {
    const within = ([x, y, z]) => z >= from && z < to
    const villas = instance(town, 'Vile și pensiuni · ' + label, house, facades, homes.filter(within))
    const trees = instance(grove, 'Pâlcuri de arbori · ' + label, crown, leaves, crowns.filter(within))
    const stems = instance(grove, 'Trunchiuri din stațiune · ' + label, trunk, leaves, trunks.filter(within))
    groups.push({villas, trees, stems, from, to})
  }
  const shade = patches(town, 'Umbră între vile', shadows)
  return (power, eye, high) => {
    facades.emissiveIntensity = power * .97
    const aerial = eye.y > 485
    const near = eye.z > 420 || aerial || eye.x < -365
    streetsMesh.visible = gardens.visible = near
    water.visible = shade.visible = near && high && !aerial
    for (const {villas, trees, stems, from, to} of groups) {
      const dz = Math.max(from - eye.z, 0, eye.z - to)
      villas.visible = aerial || dz < 830
      trees.visible = stems.visible = high && dz < 365 && !aerial
    }
    shade.material.opacity = .54 - .25 * power
  }
}
