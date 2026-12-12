import * as T from 'three'
import {Surface, texture} from './mesh.js'
import {seaLevel} from './sections.js'

// Z local crește dinspre prova îndreptată către țărm spre pupa ruptă.
// Axul în grila studioului este cel estimat din TCI, la 26° față de +X.
export const wreckCenter = [718, 163]
export const wreckYaw = T.MathUtils.degToRad(90 - 26)

// Un panou periodic de 12 × 12 m. Dârele pornesc de la îmbinări.
// Folosim un generator propriu ca să nu deplasăm loturile din stațiune.
function weathering() {
  let state = 851
  function noise() {
    state = (Math.imul(1664525, state) + 1013904223) >>> 0
    return state / 4294967296
  }
  const streaks = Array.from({length: 128}, () => noise() ** 3)
  return texture(128, (i,j) => {
    const run = streaks[i] + .42 * streaks[(i + 1) % 128]
    const seam = (j % 16 === 0 || (i + (j & 16)) % 64 === 0)
    const scale = 224 + noise() * 31 - (seam ? 44 : 0)
    const oxide = run * (1 - (j % 16) / 22) * 81
    return [scale - oxide * .32, scale - oxide, scale - oxide * 1.21]
  })
}

export function wreck(base) {
  const hull = new Surface()
  const deck = 0xe7ded1, ox = 0x7d5743, dark = 0x463733
  // Secțiuni [Z, semilățime, cotă peste apă].
  // Pe rândurile de ruptură, colțurile cedează la distanțe diferite.
  const bow = [
    [-65.75,.22,12.7], [-62,3.8,12.1], [-56,6.53,11.6], [-51,7.88,11.4],
    [-43,8.52,11.3], [-38,8.68,11.2], [-33,8.735,11.1], [-22,8.735,10.9],
    [-18.5,8.735,10.65], [-14,8.735,9.3]
  ]
  const aft = [
    [-1,8.735,8.65], [2,8.735,9.65], [12,8.735,9.3], [20,8.735,8.84],
    [31,8.735,8.23], [37,8.70,7.9], [41,8.65,7.6], [45,8.3,6.95]
  ]
  function fragment(rows, openings) {
    // Bordajul coboară sub planul de apă static din exportul GLB.
    for (const side of [-1, 1]) {
      const rail = rows.map(([z,w,y], i) => {
        if (z === -14) return [side*w, y + side*.7, z - side*3]
        if (z === -1) return [side*w, y + side*.5, z + side*2]
        if (z === 45) return [side*w, y, z - side*1.35]
        return [side*w, y + .09*Math.sin(i+side), z]
      })
      for (let i = 1; i < rows.length; i++) {
        const a = rail[i-1], b = rail[i]
        const panel = i%2 ? 0x936b52 : 0x805a46
        const plate = (p, h, color) => hull.add(p[0]*(h < 0 ? .87 : 1), h, p[2], color, p[2]/12, h/12)
        for (const [low, high, c, d] of [[-4.25,.7,0x293533,0x574438],[.7,6,0x574438,panel],[6,null,panel,0xab8b72]]) {
          hull.quad(plate(a,low,c), plate(b,low,c), plate(b,high ?? b[1],d), plate(a,high ?? a[1],d))
        }
        if (b[2] <= -56) {
          const lift = p => [p[0],p[1]-.06,p[2]]
          hull.wall(lift(a), lift(b), .68, ox)
          if (b[2] === -62) hull.box(side*3.1,11.67,-61,.5,1.34,.66,dark)
        }
        const edge = openings.get(rows[i-1][0]) ?? 0
        const inside = (row, p) => [side*edge, T.MathUtils.lerp(row[2],p[1],edge/row[1]), row[0]]
        const strip = [a, b, inside(rows[i],b), inside(rows[i-1],a)]
        hull.quad(...strip.map(([x,y,z]) => hull.add(x,y,z,deck,x/12,z/12)))
        if (edge) {
          const length = b[2] - a[2]
          hull.wall([side*edge,a[1]-4,a[2]], [side*edge,b[1]-4,b[2]], 4.52, dark)
          hull.box(side*edge, Math.min(a[1],b[1])-.13, (a[2]+b[2])/2, .31, .75, length, ox)
        }
      }
    }
    for (const [i, [z,,y]] of rows.entries()) {
      if (!openings.has(z)) continue
      const w = openings.get(z), [end,,height] = rows[i+1]
      hull.box(0, y-3.85, (z+end)/2, 2*w, .15, end-z, 0x211e21)
      for (const [p,h] of [[z,y],[end,height]]) hull.box(0,h-4,p,2*w,4.55,.29,dark)
    }
  }
  fragment(bow, new Map([[-51,3.51],[-33,3.48]]))
  fragment(aft, new Map([[20,3.8]]))
  hull.wall([-.22,-2,-65.75],[.22,-2,-65.75],15.31,ox)
  // La pupa a rămas o singură coastă curbată, cu o fâșie de punte căzută.
  const tail = [[-8.3,6.95,46.35,5.1],[-8,6.22,50,5.6],[-7.5,4.2,54,2.4],
    [-6.6,3.58,58,2.1],[-4.7,2.1,62,2.3],[-1.2,.92,65.75,.7]]
  for (let i = 1; i < tail.length; i++) {
    const [a,b] = [tail[i-1],tail[i]]
    const fold = ([x,y,z,w], inside) => hull.add(x+(inside ? w : 0),y-(inside ? .6 : 0),z,deck,x/12,z/12)
    hull.quad(fold(a,false), fold(b,false), fold(b,true), fold(a,true))
    hull.wall([a[0],a[1]-9,a[2]], [b[0],b[1]-9,b[2]], 9, i%2 ? ox : dark)
    hull.box(a[0]+.13,-1,a[2],.32,a[1]+1,.36,0x47302c)
  }
  // Coastele rămân expuse la marginile rupte ale celor două fragmente.
  for (const [z,skew,h,sag] of [[-14,-3,9.3,.7],[-1,2,8.65,.5],[45,-1.35,6.95,0]]) {
    for (let i = -4; i <= 4; i++) {
      if (i%3 === 0) continue
      const p = z + skew*i/4
      const top = h + sag*i/4
      const drop = 2.45 + Math.abs(i%3)
      hull.loft([[i*2+.24,top-drop,p+.43,.29,.45],[i*2,top+.08,p,.39,.82]],dark)
    }
  }
  function tube(z, bottom, top, radius, sides) {
    const ring = Array.from({length:sides}, (_, i) => {
      const a = i*2*Math.PI/sides
      return [radius*Math.sin(a),z+radius*Math.cos(a)]
    })
    for (let i = 0; i < sides; i++) {
      const [x,p] = ring[i], [xx,q] = ring[(i+1)%sides]
      hull.wall([x,bottom,p],[xx,bottom,q],top-bottom,i%2 ? 0x705345 : 0x624437)
      hull.indices.push(hull.add(x,top,p,0x251e20),hull.add(xx,top,q,0x251e20),hull.add(0,top,z,0x251e20))
    }
  }
  // Două catarge în T, o suprastructură joasă și un coș.
  for (const [z,h,top] of [[-38,11.2,23.1],[37,7.9,21.1]]) {
    hull.box(0,h-.3,z,4.4,2.72,3.8,ox)
    tube(z,h+2.42,top,.51,7)
    hull.loft([[0,top-1.5,z,1.3,1],[0,top,z,3.97,1.1]],ox)
    hull.box(0,top,z,4.21,.17,1.3,dark)
    for (const side of [-1,1]) {
      hull.loft([[side*1.76,h+2.4,z,.07,.07],[side*1.95,top,z,.07,.07]],dark)
    }
  }
  hull.box(0,8.65,9.6,12.8,2.5,15,0x564137)
  hull.box(0,11.15,9.6,14.4,.28,15.6,deck)
  hull.box(0,11.43,10.6,9.4,2.37,11,ox)
  hull.box(0,13.8,10.6,10.2,.25,11.8,deck)
  for (const z of [7.6,10.5,13.4]) hull.box(0,12.7,z,9.49,.62,1.01,0x2a2220)
  tube(8,14.05,21.58,2.29,12)
  const ship = hull.mesh(base, 'Epava Evangelia', new T.MeshStandardMaterial({
    vertexColors: true, metalness: .13, roughness: .89, side: T.DoubleSide, map: weathering()
  }))
  ship.rotation.y = wreckYaw
  ship.position.set(wreckCenter[0], seaLevel, wreckCenter[1])
}
