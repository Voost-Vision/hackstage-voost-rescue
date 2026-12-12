import * as T from 'three'
import {Surface, texture, patches} from './mesh.js'
import {blocks, avenues, boulevard} from './roads.js'

// Eight storeys by eight bays. The two maps agree on shutters and dark rooms.
export function facade(rng) {
  const rooms = Array.from({length: 64}, () => rng())
  function pane(i, j, lit) {
    const room = rooms[(i >> 5) + 8 * (j >> 5)]
    const x = i % 32, y = j % 32
    const glass = x > 5 && x < 26 && y > 7 && y < 26 && x !== 14 && x !== 15
    const blind = y > (room < .3 ? 17 : 24)
    if (lit) {
      if (!glass || blind || room < .38) return [0, 0, 0]
      return room > .9 ? [156, 211, 255] : room < .61 ? [238, 128, 71] : [255, 202, 132]
    }
    if (glass) {
      if (blind) return [155, 164, 171]
      return y > 9 ? [67 + room * 22, 94 + y, 122 + y] : [45, 59, 73]
    }
    if (y === 2 || (x > 3 && x < 28 && y === 6)) return [151, 148, 143]
    return (x < 2) ? [221, 213, 200] : [249, 246, 239]
  }
  return new T.MeshLambertMaterial({
    vertexColors: true, map: texture(256, (i, j) => pane(i, j, false)),
    emissiveMap: texture(256, (i, j) => pane(i, j, true)), emissive: 0xffffff,
    emissiveIntensity: 0
  })
}

function roof(batch, x, y, z, w, d, h, color) {
  const ridge = y + h, half = d / 2 + .47
  for (const sign of [-1, 1]) {
    const a = x - sign * (w / 2 + .47), b = 2 * x - a
    const edge = z + sign * half
    batch.quad(batch.add(a, y, edge, color), batch.add(b, y, edge, color),
      batch.add(b, ridge, z, color), batch.add(a, ridge, z, color))
    batch.indices.push(batch.add(b, y, edge, color), batch.add(b, y, 2 * z - edge, color),
      batch.add(b, ridge, z, 0xd4b185))
  }
}

export function town(parent, rng) {
  const facades = facade(rng)
  const walls = new Surface(), roofs = new Surface(), balconies = new Surface()
  const stucco = [0xffe6c1, 0xe9a789, 0xebd2a4, 0xfff8ea, 0xb9d3d5, 0xf3d9bd, 0xddd4c6]
  const tiles = [0xa05039, 0xc7684b, 0xac563f, 0x80504a, 0x686570, 0xbd805f]
  const shade = [], gardens = new Surface(), details = new Surface()
  function yard(x, z, w, d, tone) {
    gardens.grid([z - d / 2, z + d / 2], 2, (pz, side) => {
      const px = x + w * (side - .5)
      return [px, .011, pz, tone, px / 11, pz / 11]
    })
  }
  function frontage(x, z, w, floors, color) {
    const entrance = x + w * .23
    details.wall([entrance + 1.5, 0, z - .05], [entrance - 1.5, 0, z - .05], 2.85, 0x594d48)
    details.wall([entrance + 1.1, 0, z - .07], [entrance - 1.1, 0, z - .07], 2.62, 0x253640)
    details.box(entrance, 2.77, z - .61, 3.8, .19, 1.31, color)
    // Canvas canopies with a shaded front valance.
    const left = x - w * .45, right = x + w * .07
    details.quad(details.add(left, 2.12, z - 1.5, color), details.add(left, 2.94, z, color),
      details.add(right, 2.94, z, color), details.add(right, 2.12, z - 1.5, color))
    details.wall([right, 1.90, z - 1.5], [left, 1.90, z - 1.5], .22, color)
    if (floors > 1) {
      details.box(x, 3.12, z - .48, .91 * w, .19, 1.1, 0xefe9de)
      details.wall([x + .45 * w, 3.2, z - 1.03], [x - .45 * w, 3.2, z - 1.03], .64, 0x80999d)
    }
  }
  function house(x, z, w, d, floors, hotel) {
    const h = 3.13 * floors
    const color = stucco[Math.floor(stucco.length * rng())]
    const uv = Math.floor(rng() * 8) / 8
    if (z < 545 && !hotel) frontage(x, z - d / 2, w, floors, rng() < .6 ? 0x37787b : 0xb95142)
    for (const sign of [-1, 1]) {
      const a = [x - sign * w / 2, 0, z + sign * d / 2]
      const b = [x + sign * w / 2, 0, z + sign * d / 2]
      const c = [x + sign * w / 2, 0, z - sign * d / 2]
      walls.wall(a, b, h, color, uv, 0, Math.round(w / 3.5) / 8, floors / 8)
      walls.wall(b, c, h, color, 0, uv, Math.round(d / 3.45) / 8, floors / 8)
    }
    if (hotel || rng() > .78) {
      if (hotel || z < 545) {
        roofs.box(x, h, z, w + .8, .48, d + .8, 0xd9cdbf)
        roofs.box(x - w * .17, h + .48, z, w * .36, 1.8, d * .45, 0xa59f99)
      } else {
        roofs.grid([z-d/2, z+d/2], 2, (pz, i) => [x + w*(i-.5), h, pz, 0xd9cdbf])
      }
      if (hotel && z < 775) {
        for (let k = 1; k < floors; k++) {
          balconies.box(x, k * 3.13, z - d / 2 - .48, w, .29, 1.64, 0xfff9f0)
        }
        balconies.box(x - .25 * w, 0, z - d / 2 - .92, 1.55, h, .98, 0x517883)
      }
    } else {
      roof(roofs, x, h, z, w, d, 1.3 + .095 * d, tiles[Math.floor(tiles.length * rng())])
    }
    shade.push([x, .024, z, w * 2.45, 1, d * 2.45, 0x1d1923])
  }

  for (let k = 1; k < blocks.length; k++) {
    const from = blocks[k - 1], to = blocks[k]
    const count = Math.floor((to - from) / 30)
    for (let row = 0; row < count; row++) {
      const z = from + (row + .5) * (to - from) / count
      const end = boulevard(z + 15)
      const active = avenues.filter(x => boulevard(to) > x + 23)
      for (let i = 0; i < active.length; i++) {
        const last = i === active.length - 1
        const left = active[i] + 8, right = (last ? end - 3 : active[i + 1]) - 8
        const plots = Math.floor((right - left) / 25)
        if (plots <= 0) continue
        const step = (right - left) / plots
        for (let j = 0; j < plots; j++) {
          const paved = rng() < .6
          yard(left + (j + .5) * step, z, step - .65, (to - from) / count - 2,
            paved ? 0xd4c4a8 : 0x99ae69)
          if (rng() < .12 && j > 0 && j < plots - 1) continue
          const hotel = last && j === plots - 1 && (rng() < .65 || k === 2)
          const x = left + (j + .5) * step + (rng() - .5) * 2.5
          const floors = hotel ? 5 + Math.floor(rng() * 6) : 1 + Math.floor(3.75 * rng())
          house(x, z + (rng() - .5) * 2.5, step * (.54 + rng() * .32),
            (hotel ? 16 : 12) + rng() * 7, floors, hotel)
        }
      }
    }
  }
  // Volume joase în loturi discontinue, între drumul de coastă și faleză.
  for (let z = -171; z <= 189; z+=36) {
    for(let i=0;i<3;i++){
      const x=313+36*i
      if((z < -110 && !i) || rng()<.41 || i===2 && z>100) continue
      yard(x,z,34,32,rng()>.57?0xb5b378:0xc9bb9a)
      if(rng()>.22)house(x,z+3,14+rng()*9,12+rng()*7,1+Math.floor(rng()*3),false)
    }
  }
  const paving = texture(128, (i, j) => {
    const l = 215 + 8 * Math.cos(i * .15) + rng() * 26 - ((i % 8 && j % 8) ? 0 : 25)
    return [l, l, l]
  })
  gardens.mesh(parent, 'Curți și grădini', new T.MeshLambertMaterial({map: paving, vertexColors: true})).receiveShadow = true
  const stairs = details.mesh(parent, 'Intrări și copertine')
  walls.mesh(parent, 'Fațade și ferestre', facades)
  roofs.mesh(parent, 'Șarpante și terase')
  const near = balconies.mesh(parent, 'Balcoane și brise-soleil')
  const shadows = patches(parent, 'Contactul clădirilor', shade)
  return (power, detail) => {
    near.visible = detail
    stairs.visible = detail
    shadows.material.opacity = .66 - .29 * power
    facades.emissiveIntensity = .95 * power
  }
}

// Distant farmyards break the horizon beyond the northern campsite.
export function farmyards(parent) {
  const yards = new Surface(), shade = []
  for (const [x, z, count] of [[-172, -680, 3], [152, -991, 2], [518, -765, 2]]) {
    for (let i = 0; i < count; i++) {
      const px = x + 24 * i
      const r = i ? 6.2 : 8.5
      const height = i ? 13 : 20
      for (let j = 0; j < 12; j++) {
        const a = j * Math.PI / 6, b = a + Math.PI / 6
        const first = [px + r * Math.cos(a), 0, z - r * Math.sin(a)]
        const next = [px + r * Math.cos(b), 0, z - r * Math.sin(b)]
        yards.wall(first, next, height, j % 2 ? 0xddd4c6 : 0xbeb9b1)
        yards.indices.push(yards.add(first[0], height, first[2], 0x87919b),
          yards.add(next[0], height, next[2], 0x87919b), yards.add(px, height + 3, z, 0xcbcac3))
      }
      shade.push([px, .018, z, r * 5, 1, r * 5, 0x28251e])
    }
    for (const offset of [26, 47]) {
      yards.box(x + 10, 0, z + offset, 74, 6, 16, 0xd1bea2)
      roof(yards, x + 10, 6, z + offset, 74, 16, 3, offset === 26 ? 0x99523e : 0x576a75)
      shade.push([x + 10, .018, z + offset, 146, 1, 42, 0x28251e])
    }
  }
  yards.mesh(parent, 'Silozuri și magazii')
  patches(parent, 'Umbre pe câmp', shade)
}
