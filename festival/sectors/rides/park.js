import * as T from 'three'
import survey from '../../analiza/masuratori.json' with {type:'json'}
import { Batch, Pools, group, radial, texture, TAU, sides, ink, teal, ivory, coral, steel, warm, ice, amber } from './geometry.js'

// Two staggered rows along the existing diagonal. Names identify the
// artwork in the editor. The pink globe has no verified astronomical name.
const worlds = [
  // name, radius, local X, local Z, tilt of print, dark tint, light tint
  ['Soare', 4.65, -62, 28, .06, 0xbc1807, 0xffc124],
  ['Mercur', 2, -48, 23, 0, 0x443f55, 0xbdb6b4],
  ['Venus', 2.45, -32, 35, -.07, 0x9d1c0c, 0xffb232],
  ['Pământ', 3.35, -11, 3, .41, 0x091126, 0x154471],
  ['Marte', 2.35, 3, -3, .44, 0x85122b, 0xff5833],
  ['Jupiter', 3.95, -53, 47, .19, 0xa4553a, 0xffefda],
  ['Saturn', 2.8, 3, 19, -.5, 0xd68965, 0xffdfb8],
  ['Uranus', 3.45, -16, 28, .12, 0x91cdea, 0xe7fbff],
  ['Neptun', 3.35, -31, 13, .12, 0x292668, 0x847edf],
  ['Roz', 3.2, 17, 11, -.22, 0xd00a80, 0xff9fda],
]

// Latitude of the bottom seam, where the skin meets the tubular hoop.
// Față de pivotul tradițional al editorului. Frontul acoperit între cyan și
// pastel e o estimare, ca și corpul mic dintre albastru și portocaliu.
const observed=['portocaliu',null,null,'indigo','rosu','pastel','inel','cyan','albastru','roz']
for (const [i,row] of worlds.entries()) {
  const globe=survey.globes[observed[i]]
  if(globe)row.splice(1,3,globe.radius,140+survey.offset[0]-globe.xyz[0],survey.offset[2]-globe.xyz[2]-23)
  else if(i===1)row.splice(1,3,1.96,32.2,12.7)
  else row.splice(1,3,2.26,48.5,26.8)
}
const rimHeight = .36

function atmosphere(index, dark, light, tilt, drop) {
  const a = new T.Color(dark), b = new T.Color(light), c = new T.Color()
  const w = 256, h = 128, ca = Math.cos(tilt), sa = Math.sin(tilt)
  return texture(w, h, (u, v) => {
    // Sample a continuous field on a sphere, including across the seam.
    const lon = TAU*(u+0.5)/w, lat = Math.PI/2 - Math.acos(-drop)*(1-(v+0.5)/h)
    const east = Math.cos(lat)*Math.sin(lon), up = Math.sin(lat)
    const x = east*ca - up*sa
    const y = up*ca + east*sa, z = Math.cos(lat)*Math.cos(lon)
    const swirls = Math.sin(6*x+4*z+Math.sin(7*y)) + Math.cos(9*y+4*x-z) + 0.55*Math.cos(21*z+11*x)
    const grain = Math.sin(61*x+53*y+8*swirls)*Math.cos(37*z+47*y)
    let t = 0.52 + 0.17*swirls + 0.14*grain
    if (index >= 5) {
      const flow = y*43 + 0.88*swirls + 0.28*grain
      t = 0.59 + 0.22*Math.sin(flow) + 0.12*Math.cos(flow*2.7) + 0.09*Math.sin(flow*6)
      if (index === 7 || index === 8) t = .5 + .31*y + .04*swirls
      if (index === 6) t = .57 + .14*Math.sin(y*12) + .05*t
      if (index === 5 && (x-0.22)**2 + (3*y+0.72)**2 < 0.04 && z > 0) t *= 0.28
    }
    if (index === 0 || index === 2) t = .34 + .16*swirls + .24*grain
    c.lerpColors(a, b, T.MathUtils.clamp(t, 0, 1))
    if (index === 3) {
      if (swirls+0.34*grain > 0.55) c.setHex(Math.abs(y) < 0.46 ? 0x426140 : 0xb99667)
      if (Math.abs(y) > 0.95 || grain+Math.sin(26*y+2*swirls) > 1.27) c.setHex(0xf0faff)
    }
    c.convertLinearToSRGB()
    return [c.r*255, c.g*255, c.b*255]
  })
}

export function planets(parent, mat) {
  const stands = new Batch(), bulbs = new Batch(), shadow = new Pools(), bounce = new Pools()
  const skin = (n, rows, drop) => new T.SphereGeometry(1, n, rows, 0, TAU, 0, Math.acos(-drop))
  // Peluza observată din aer, cu globuri pe ambele laturi ale diagonalei.
  function path(a, b, width, y=.036) {
    const dx = b[0]-a[0], dz = b[1]-a[1]
    const scale = width/Math.hypot(dx,dz)/2
    const corner = ([x,z], sign) => [x+sign*scale*dz, y, z-sign*scale*dx]
    stands.panel(0x827d78, corner(a,1), corner(b,1), corner(b,-1), corner(a,-1))
    for (const sign of sides) {
      const strip = ([x,z], offset) => [x+sign*scale*dz*offset,y+.01,z-sign*scale*dx*offset]
      stands.panel(0x918a7f, strip(a,1), strip(b,1), strip(b,.964), strip(a,.964))
    }
  }
  // Liniile pleacă din bifurcația de lângă primul glob, în grila globală
  // (−41, −3). Nivelul mesei de iarbă rămâne plan.
  path([-86,121.6],[99,-26.4],7.2)
  path([99,-26],[108,-57],8,.038)
  path([99,-26],[110,17],7,.04)
  path([99,-26],[95,165],6,.042)
  path([-5,56.8],[-41,67],7,.043)
  stands.ring(0xaca59d,99,.055,-26,5,10,64)
  stands.ring(0x46562f,99,.054,-26,.01,5,64)
  const planets = worlds.map(([name, r, x, z, tilt, dark, light], i) => {
    const globe=survey.globes[observed[i]]
    const drop=globe ? T.MathUtils.clamp((globe.xyz[1]+survey.offset[1]-rimHeight)/r,.55,.92):.79
    const seat = Math.sqrt(1-drop*drop)
    const near=skin(32,18,drop),far=skin(18,12,drop)
    const y = r*drop + rimHeight
    const axis = group(parent, name, x, y, z)
    const map = atmosphere(i,dark,light,tilt,drop)
    const paint = new T.MeshStandardMaterial({ map, emissiveMap: map, emissive: 0xffffff, roughness: 0.86 })
    const sphere = new T.Mesh(far, paint)
    sphere.name = 'Glob · ' + name
    sphere.scale.setScalar(r)
    sphere.rotation.y = name === 'Saturn' ? Math.PI/2 : .5*i
    sphere.castShadow=true
    axis.add(sphere)
    if (name === 'Saturn') {
      const rings = new Batch()
      for (const [inner,outer,tone] of [[1.01,1.09,0x342939], [1.1,1.23,ivory], [1.24,1.52,0x796378], [1.53,1.61,0xbfa7a3], [1.62,1.68,0x564853]]) {
        rings.ring(tone, 0, 0, 0, r*inner, r*outer, 80)
      }
      rings.mesh(axis, mat.solid, 'Inelele lui Saturn').rotation.z = tilt
    }
    // Exposed low hoop with triangular legs. Keep the seam level even
    // where the artwork or the annulus is inclined.
    const foot = r*seat
    stands.drum(ink, x, rimHeight-.053, z, foot+.045, .1, 32)
    bulbs.pipe(0xb9bccc, [x,.32,z], [x,.37,z], foot+.06, 32)
    const leg = (a,h) => [x+foot*Math.sin(a), h, z+foot*Math.cos(a)]
    for (let j = 0; j < 16; j++) {
      const a = TAU*j/16
      for (const sign of sides) {
        stands.pipe(steel, leg(a,.06), leg(a+sign*TAU/32,.31), .029, 4)
      }
    }
    shadow.add(0, x, z, 3*r, 3*r, .053)
    bounce.add(light, x, z, 4*r, 4*r, .064)
    return { sphere, paint, near, far }
  })
  // Loose seats on the grass beyond the two large globes.
  for (const [x,z] of [[3,20],[9,17],[25,44],[22,49]]) {
    for (const [i,tone] of [0xe94432,0x1b8abb,0xf5c52a].entries()) {
      const px = x+i*1.25, pz = z+(i%2)*.75
      stands.ball(tone, px,.27,pz, .54,.24,.64, 8)
      stands.ball(tone, px,.43,pz+.31, .45,.4,.32, 8)
      shadow.add(0,px,pz,1.8,2,.047)
    }
  }
  stands.mesh(parent, mat.solid, 'Alei și socluri')
  bulbs.mesh(parent, mat.lamp, 'Contururi orbitale')
  shadow.finish(parent, mat.contact)
  bounce.finish(parent, mat.reflected)
  const world = new T.Vector3()
  return (_time, state, eye) => {
    planets.forEach(({ sphere, paint, near, far }, i) => {
      const close = state.quality === 'high' && sphere.getWorldPosition(world).distanceToSquared(eye) < (sphere.scale.x*5 + 13)**2
      sphere.geometry = close ? near : far
      paint.emissiveIntensity = i === 0 ? 0.33+1.03*state.night : 0.045+0.72*state.night*state.night
    })
  }
}

export function tent(parent, mat) {
  const canvas = new Batch(), bulbs = new Batch(), trim = new Batch()
  const shadow = new Pools(), bounce = new Pools()
  // The roof sags between the mast cap and eaves. Slightly scalloped gores
  // produce both a radial seam highlight and a changing silhouette.
  canvas.ring(0xafa287, 0, 0.036, 0, 33.67, 45.4, 64)
  const segments = 64
  const roof = [[0.56,27.5],[4,21.8],[9.2,17.4],[16,13.8],[25,10.96],[33,9.78],[35.8,9.52]]
  for (let i = 0; i < segments; i++) {
    const a = i*TAU/segments, b = (i+1)*TAU/segments
    const stripe = [coral,ivory,teal,ivory][Math.floor(i/2)%4]
    const seam = (j, k) => {
      const [r,h] = roof[j]
      return radial(r, h-(k%2 ? r*0.012 : 0), TAU*k/segments)
    }
    for (let j = 1; j < roof.length; j++) {
      canvas.panel(stripe, seam(j-1,i), seam(j,i), seam(j,i+1), seam(j-1,i+1))
      if (i%4 === 0) bulbs.pipe(warm, seam(j-1,i), seam(j,i), 0.085)
    }
    const p = (r,y) => radial(r,y,a), q = (r,y) => radial(r,y,b)
    canvas.panel(stripe, seam(6,i), seam(6,i+1), q(35.8,8.07+(i%2)*0.43), p(35.8,8.5-(i%2)*0.43))
    if (i < 30 || i >= 34) {
      canvas.panel(i%4 < 2 ? 0x185568 : 0x236377, p(34,0.04), q(34,0.04), q(34,9.48), p(34,9.48))
      canvas.panel(ink, p(34.15,0.04), q(34.15,0.04), q(34.15,1.33), p(34.15,1.33))
      bulbs.pipe(amber, p(34.2,1.38), q(34.2,1.38), 0.086)
    }
    bulbs.pipe(amber, p(35.88,8.51), q(35.88,8.51), 0.095)
    if (i%2 === 0 && i !== 32) {
      canvas.pipe(steel, p(35.56,0.04), p(35.56,9.45), 0.147, 6)
      canvas.pipe(ivory, p(35.54,9.45), p(43.1,0.46), 0.052, 4)
      canvas.pipe(ink, p(43.1,0.04), p(43.1,0.58), 0.12, 6)
      canvas.pipe(steel, p(42.4,1.26), p(42.98,0.59), 0.12, 6)
      if (i%4 === 0) bounce.add(i%8 ? ice : amber, 35.6*Math.sin(a), 35.6*Math.cos(a), 20, 20)
    }
    for (let j = 0; j < 4; j++) {
      trim.ball(warm, ...radial(35.92,8.82,a+(b-a)*j/4), 0.15, 0.15, 0.15, 4)
    }
  }
  canvas.drum(ink, 0, 0.19, 0, 34, 0.33, 64)
  canvas.drum(teal, 0, 27.5, 0, 1.12, 0.66, 32, 0.7)
  canvas.drum(steel, 0, 30, 0, 0.125, 5.1, 8)
  bulbs.ball(amber, 0, 28.19, 0, 0.84, 0.84, 0.84, 16)
  const flag = group(parent, 'Fanion', 0, 32.43, 0)
  const cloth = new Batch()
  cloth.panel(coral, [0,0,0], [3.1,-0.23,0.54], [3.1,-1.62,0.54], [0,-2.36,0])
  cloth.panel(amber, [3.1,-0.23,0.54], [6.9,-1.22,-0.16], [6.4,-1.27,-0.13], [3.1,-1.62,0.54])
  cloth.mesh(flag, mat.solid, 'Pânză')
  for (const s of sides) {
    canvas.box(ink, s*6.32, 3.65, -37, 0.68, 7.3, 10.36)
    canvas.box(coral, s*6.04, 3.6, -42, 0.98, 7.2, 1.3)
    bulbs.box(warm, s*5.49, 3.63, -42.57, 0.15, 7.2, 0.18)
    canvas.panel(ivory, [s*7,7,-32], [s*7,7,-43], [0,8.5,-43], [0,8.5,-32])
    bulbs.pipe(amber, [s*7,7,-43], [0,8.5,-43], 0.14)
  }
  // Pleated drapes draw back at waist height. A darker second curtain
  // closes the sightline beyond the canopy in a low tracking shot.
  canvas.box(ink, 0, 4.65, -27, 24, 9.3, 0.24)
  for (const side of sides) {
    for (let i = 0; i < 10; i++) {
      const hem = (k, y, width) => [side*(5.97-width*k/10), y, -39.3+(k%2)*0.43]
      const tint = i%2 ? 0xb43933 : 0x8e223f
      canvas.panel(tint, hem(i,0.12,2.38), hem(i+1,0.12,2.38), hem(i+1,2.3,1.27), hem(i,2.3,1.27))
      canvas.panel(tint, hem(i,2.3,1.27), hem(i+1,2.3,1.27), hem(i+1,7.36,5.98), hem(i,7.36,5.98))
    }
    bulbs.box(amber, side*5.31, 2.3, -39.34, 1.49, 0.17, 0.17)
    for (let i = 0; i < 16; i++) {
      const t = i/16
      bulbs.ball(warm, side*6.86*t, 8.13-1.42*t, -43, 0.117, 0.117, 0.117, 4)
    }
  }
  canvas.face(teal, 0, 6.93, -42.97, 13.78, 0.51)
  for (let i = 0; i < 18; i++) {
    const x = i*0.76-6.84
    canvas.panel(i%2 ? ivory : coral, [x,6.99,-43], [x+0.76,6.99,-43],
      [x+0.44,6.41,-43], [x+0.32,6.41,-43])
  }
  canvas.box(coral, 0, 0.064, -40, 11, 0.072, 19.8)
  bounce.add(warm, 0, -43, 23, 19, 0.12)
  bounce.halo(0x77201b, 0, 4, -41.7, 18, 7.8)
  shadow.add(0, 0, 0, 107, 107)
  canvas.mesh(parent, mat.solid, 'Pânză, catarg și ancore').castShadow = true
  bulbs.mesh(parent, mat.lamp, 'Cusături luminate')
  mat.detail(trim.mesh(parent, mat.lamp, 'Becuri și întinzătoare'), 87)
  bounce.finish(parent, mat.reflected)
  shadow.finish(parent, mat.contact)
  return time => { flag.rotation.y = 0.13*Math.sin(time*1.6)+0.05*Math.cos(time*3.2) }
}
