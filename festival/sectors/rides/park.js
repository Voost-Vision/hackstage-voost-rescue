import * as T from 'three'
import { Batch, Pools, group, radial, texture, TAU, sides, ink, teal, ivory, coral, steel, warm, ice, amber } from './geometry.js'

// A scenic orrery. Radii, axial inclinations and speeds are art direction.
const worlds = [
  // name, radius, orbit, phase, tilt, dark tint, light tint
  ['Soare', 12, 0, 0, 0.06, 0xf64b0b, 0xffe684],
  ['Mercur', 2.85, 1, -2.57, 0, 0x645353, 0xd5c4a4],
  ['Venus', 4.7, 1, 2.49, -0.07, 0x96411e, 0xffdb8b],
  ['Pământ', 5.2, 1, 0.84, 0.41, 0x13376e, 0x53c6ce],
  ['Marte', 3.64, 1, -0.63, 0.44, 0x782e20, 0xf9995a],
  ['Jupiter', 9.65, 2, -0.74, 0.05, 0x99533e, 0xffedc4],
  ['Saturn', 8.44, 2, 0.95, -0.45, 0xaf8051, 0xffe3a8],
  ['Uranus', 6.37, 2, -2.05, 1.72, 0x42a6c1, 0xb5fff7],
  ['Neptun', 6.12, 2, 2.15, 0.5, 0x2a2789, 0x429cf0],
]

function atmosphere(index, dark, light) {
  const a = new T.Color(dark), b = new T.Color(light), c = new T.Color()
  const w = 256, h = 128
  return texture(w, h, (u, v) => {
    // Sample a continuous field on a sphere, including across the seam.
    const lon = TAU*(u+0.5)/w, lat = Math.PI*((v+0.5)/h-0.5)
    const x = Math.cos(lat)*Math.sin(lon), y = Math.sin(lat), z = Math.cos(lat)*Math.cos(lon)
    const swirls = Math.sin(6*x+4*z+Math.sin(7*y)) + Math.cos(9*y+4*x-z) + 0.55*Math.cos(21*z+11*x)
    const grain = Math.sin(61*x+53*y+8*swirls)*Math.cos(37*z+47*y)
    let t = 0.52 + 0.17*swirls + 0.14*grain
    if (index >= 5 || index === 2) {
      const flow = y*43 + 0.88*swirls + 0.28*grain
      t = 0.59 + 0.22*Math.sin(flow) + 0.12*Math.cos(flow*2.7) + 0.09*Math.sin(flow*6)
      if (index === 5 && (x-0.22)**2 + (3*y+0.72)**2 < 0.04 && z > 0) t *= 0.28
    }
    c.lerpColors(a, b, T.MathUtils.clamp(t, 0, 1))
    if (index === 3) {
      if (swirls+0.34*grain > 0.55) c.setHex(Math.abs(y) < 0.46 ? 0x749354 : 0xb7af6e)
      if (Math.abs(y) > 0.95 || grain+Math.sin(26*y+2*swirls) > 1.27) c.setHex(0xf0faff)
    }
    c.convertLinearToSRGB()
    return [c.r*255, c.g*255, c.b*255]
  })
}

export function planets(parent, mat) {
  const stands = new Batch(), bulbs = new Batch(), shadow = new Pools(), bounce = new Pools()
  const near = new T.SphereGeometry(1, 32, 18), far = new T.SphereGeometry(1, 18, 12)
  const ellipses = [[0,0], [32,26], [85,46]]
  function point(orbit, a, offset = 0, y = 0.039) {
    const [rx, rz] = ellipses[orbit]
    return [(rx+offset)*Math.sin(a), y, (rz+offset)*Math.cos(a)]
  }
  for (const orbit of [1,2]) {
    for (let i = 0; i < 112; i++) {
      const a = TAU*i/112, b = TAU*(i+1)/112
      const p = (t, r) => point(orbit,t,r)
      stands.panel(i%2 ? 0x394659 : 0x3e4b60, p(a,4.6), p(b,4.6), p(b,-4.6), p(a,-4.6))
      for (const s of sides) {
        const strip = (t, r) => point(orbit,t,r*s,0.059)
        bulbs.panel(orbit === 1 ? amber : ice, strip(a,4.57), strip(b,4.57), strip(b,4.8), strip(a,4.8))
      }
    }
  }
  // Narrow cuts across the lawn, linking the viewing rings and the tent.
  function path(a, b, width) {
    const dx = b[0]-a[0], dz = b[1]-a[1]
    const scale = width/Math.hypot(dx,dz)/2
    const corner = ([x,z], sign) => [x+sign*scale*dz, 0.032, z-sign*scale*dx]
    stands.panel(0xb68f69, corner(a,1), corner(b,1), corner(b,-1), corner(a,-1))
  }
  path([0,-65], [0,46], 8)
  path([-111,0], [115,0], 8)
  path([-41,39], [-41,67], 10)
  const planets = worlds.map(([name, r, orbit, phase, tilt, dark, light], i) => {
    const [x,,z] = point(orbit,phase)
    const y = r+1.94
    const axis = group(parent, name, x, y, z)
    axis.rotation.z = tilt
    const map = atmosphere(i,dark,light)
    const paint = new T.MeshStandardMaterial({ map, emissiveMap: map, emissive: 0xffffff, roughness: 0.86 })
    const sphere = new T.Mesh(far, paint)
    sphere.name = 'Glob · ' + name
    sphere.scale.setScalar(r)
    axis.add(sphere)
    if (name === 'Saturn') {
      const rings = new Batch()
      for (const [inner,outer,tone] of [[1.21,1.51,0xd1ae78], [1.53,1.61,ivory], [1.68,1.94,0x9a7454], [1.95,1.98,ivory]]) {
        rings.ring(tone, 0, 0, 0, r*inner, r*outer, 80)
      }
      rings.mesh(axis, mat.solid, 'Inelele lui Saturn')
    }
    stands.drum(ink, x, 0.43, z, r+1.72, 0.78, 32, r+1.45)
    stands.drum(teal, x, 1.25, z, r*0.71, 0.91, 16, r*0.31)
    stands.drum(steel, x, 1.85, z, r*0.31, 0.58, 12)
    bulbs.ring(i === 0 ? warm : light, x, 0.845, z, r+0.77, r+1.24, 48)
    bulbs.drum(light, x, 0.64, z, r+1.61, 0.135, 32)
    for (let j = 0; j < 8; j++) {
      const a = TAU*j/8
      const px = x+(r+1)*Math.sin(a), pz = z+(r+1)*Math.cos(a)
      stands.box(steel, px, 1.01, pz, 0.35, 0.37, 0.33, a)
      bulbs.box(warm, px, 1.21, pz, 0.32, 0.08, 0.31, a)
    }
    shadow.add(0, x, z, 4*r+8, 4*r+8, 0.053)
    bounce.add(light, x, z, 5*r+13, 5*r+13, 0.064)
    return { sphere, paint }
  })
  stands.mesh(parent, mat.solid, 'Orbite și socluri')
  bulbs.mesh(parent, mat.lamp, 'Contururi orbitale')
  shadow.finish(parent, mat.contact)
  bounce.finish(parent, mat.reflected)
  const world = new T.Vector3()
  return (time, state, eye) => {
    planets.forEach(({ sphere, paint }, i) => {
      const close = state.quality === 'high' && sphere.getWorldPosition(world).distanceToSquared(eye) < (sphere.scale.x*5 + 13)**2
      sphere.geometry = close ? near : far
      sphere.rotation.y = 0.5*i + time*(i === 2 ? -0.074 : 0.045 + 0.009*i)
      paint.emissiveIntensity = i === 0 ? 0.67+1.17*state.night : 0.06+0.79*state.night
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
