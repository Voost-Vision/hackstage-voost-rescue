import * as T from 'three'
import {Surface} from './mesh.js'

// Discuri, copertine și gradene pe arce de cerc. Y este cota de bază.
function arc(batch, x, y, z, inner, outer, h, start, end, steps, colors) {
  function at(i, r, dy, color) {
    const a = start + (end - start) * i / steps
    return batch.add(x + Math.sin(a)*r, y + dy, z + Math.cos(a)*r, color)
  }
  for (let i = 0; i < steps; i++) {
    const color = colors[i % colors.length]
    batch.quad(at(i, inner, h, color), at(i+1, inner, h, color), at(i+1, outer, 0, color), at(i, outer, 0, color))
  }
}

function summerTheatre(parent) {
  const stage = new Surface()
  // Scenă acoperită la nord, bănci în evantai și alee de centură.
  stage.box(181, 0, 2297, 28, 1, 13, 0x917563)
  stage.box(181, 1, 2291, 28, 8, .8, 0x344953)
  for (const x of [167, 195]) stage.box(x, 1, 2298, 1.1, 8, 14, 0xe7d2aa)
  stage.loft([[181,9,2297,31,17], [181,10.6,2294,28,5]], 0xc07b58)
  for (let j = 0; j < 11; j++) {
    const r = 9 + j*1.63
    arc(stage, 181, .28 + j*.34, 2300, r, r + 1.42, -.28, -1.12, 1.12, 18, [j%3 ? 0x729697 : 0xe2ba75])
  }
  arc(stage, 181, 4.1, 2300, 27, 30, -.4, -1.16, 1.16, 24, [0xe8cda3])
  arc(stage, 181, 0, 2300, 29.8, 30, 4.1, -1.16, 1.16, 24, [0xb98965])
  // Retragem teatrul față de reperul terasei vecine, pe teren uscat.
  const theatre = stage.mesh(parent, 'Teatru de vară', new T.MeshLambertMaterial({vertexColors: true, side: T.DoubleSide}))
  theatre.position.set(-16, 0, 45)
}

export function leisure(parent) {
  summerTheatre(parent)
  const rides = new Surface(), luminous = new Surface()
  const full = 2 * Math.PI
  // Parc din centrul stațiunii. Recuzita nu dublează roata festivalului.
  rides.box(-108, 0, 2245, 96, .13, 88, 0x8d756c)
  for (const [x, z, r] of [[-133, 2245, 12], [-92, 2223, 9], [-84, 2268, 8]]) {
    arc(rides, x, .45, z, .1, r, 0, 0, full, 20, [0xc79655, 0xe1b688])
    arc(rides, x, 6, z, .18, r+1, r*.52, 0, full, 20, [0xf8e2bb, 0xd35452, 0xf6d698, 0x357b8a])
    arc(luminous, x, 5.38, z, r+1, r+1.1, .62, 0, full, 20, [0xffaf55, 0x7dffff])
    rides.box(x, .13, z, 1.4, 6+r*.52, 1.4, 0xffc674)
    for (let k = 0; k < 10; k++) {
      const px = x + r*.75*Math.sin(k*full/10), pz = z + r*.75*Math.cos(k*full/10)
      rides.box(px,.45,pz,.19,7.3,.19,0xf5c777)
      rides.box(px,1.1,pz,1.6,.96,1.24,k%2 ? 0x278094 : 0xde5c47)
    }
  }
  // Pistă ovală și jocuri cu fronturi luminoase.
  arc(rides, -126, .22, 2274, 8, 14, 0, 0, full, 24, [0x423e4d])
  arc(luminous, -126, .26, 2274, 14, 14.6, .1, 0, full, 24, [0xff586c, 0xffd96a])
  for (let x = -148; x <= -113; x += 8) {
    rides.box(x, .13, 2211, 7.7, 3.8, 9, 0x306277)
    luminous.box(x, 3.93, 2211, 8, .41, 9.5, x%16 ? 0xff9a47 : 0xb260ff)
  }
  // Trei pontoane scurte pe lac, cu flotoare fictive în culori pastel.
  for (const [x, z] of [[123, 1980], [91, 2090], [37, 2200]]) {
    rides.box(x, -6.86, z, 27, .7, 3.2, 0xad8153)
    for (let j = 0; j < 5; j++) {
      const px = x + j*2
      rides.box(px, -7.1, z+3.46, 1.6, .53, 3.3, j%2 ? 0xf7ba4e : 0xef6959)
      rides.box(px, -6.57, z+3.46, 1.4, .45, 1.6, 0xffe6bb)
    }
  }
  rides.box(181, 0, 2308, 25, .48, 23, 0xc99c70)
  rides.box(190, .48, 2308, 7, 4, 23, 0xf7deba)
  for (const z of [2300, 2308, 2316]) {
    rides.box(177, .48, z, .24, 3.25, .24, 0x643e39)
    rides.loft([[177,3.55,z,13,7.8], [177,4.6,z,3.2,2]], 0xe5ca86)
    luminous.box(177, 3.45, z, 12, .13, 7.7, 0xffba57)
  }
  rides.mesh(parent, 'Parcul de distracții și pontoane', new T.MeshLambertMaterial({vertexColors: true, side: T.DoubleSide}))
  const rims = luminous.mesh(parent, 'Lumini de carusel', new T.MeshBasicMaterial({vertexColors: true, side: T.DoubleSide}))
  return power => { rims.material.color.setScalar(.52 + 3.8 * power) }
}
