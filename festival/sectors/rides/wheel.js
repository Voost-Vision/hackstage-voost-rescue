import * as T from 'three'
import { Batch, Pools, group, TAU, sides, ink, teal, ivory, steel, coral, ice, amber, warm } from './geometry.js'

const count = 24, radius = 18.15, height = 21.4
const point = (r, a, z) => [r * Math.sin(a), -r * Math.cos(a), z]

function gondolas(rotor, { solid, lamp, detail }) {
  // Cabin coordinates are measured from the overhead bearing.
  const body = new Batch(), glow = new Batch(), trim = new Batch()
  body.drum(teal, 0, -2.12, 0, 0.94, 0.56, 12, 1.18)
  body.pipe(0x376482, [0,-1.855,0], [0,-0.605,0], 1.16, 12, 1.09)
  body.drum(ivory, 0, -0.51, 0, 1.25, 0.23, 12, 0.87)
  body.drum(steel, 0, -0.27, 0, 0.42, 0.26, 8, 0.25)
  body.pipe(ink, [0, 0, -0.3], [0, 0, 0.3], 0.22, 8, 0.22, true)
  glow.pipe(warm, [0,-0.75,0], [0,-0.62,0], 1.119, 12)
  glow.pipe(ice, [0,-1.96,0], [0,-1.81,0], 1.185, 12)
  for (let i = 0; i < 12; i++) {
    const a = i * TAU / 12, x = Math.sin(a), z = Math.cos(a)
    trim.pipe(ivory, [x * 1.16, -1.86, z * 1.16], [x * 1.1, -0.62, z * 1.1], 0.036, 4)
    if (i%3 === 0) trim.box(steel, x * 1.107, -2.02, z * 1.107, 0.13, 0.06, 0.04, a)
  }
  for (const s of sides) {
    trim.box(ink, 0, -1.52, s * 1.155, 0.048, 1.62, 0.045)
    trim.box(ivory, 0.13, -1.64, s * 1.16, 0.17, 0.04, 0.05)
    trim.box(steel, 0, -2.365, s * 1.07, 0.93, 0.08, 0.33)
    trim.face(0x528298, 0, -0.92, s * 1.093, 0.52, 0.11)
  }
  const shells = body.mesh(rotor, solid, 'Cabine suspendate', count)
  const lights = glow.mesh(rotor, lamp, 'Luminile cabinelor', count)
  const frames = trim.mesh(rotor, solid, 'Montanți, trepte și mânere', count)
  detail(frames, 85)
  shells.castShadow = true
  const transform = new T.Matrix4()
  const anchors = Array.from({ length: count }, (_, i) => new T.Vector3(...point(radius, TAU*i/count, 0)))
  for (const mesh of [shells, lights, frames]) {
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
    // Includes all possible phases, even if an instance moves between frames.
    mesh.boundingSphere = new T.Sphere(new T.Vector3(), radius + 3)
  }
  return (angle) => {
    transform.makeRotationZ(-angle)
    for (let i = 0; i < count; i++) {
      transform.setPosition(anchors[i])
      for (const mesh of [shells, lights, frames]) mesh.setMatrixAt(i, transform)
    }
    for (const mesh of [shells, lights, frames]) mesh.instanceMatrix.needsUpdate = true
  }
}

function spokes(rotor, { solid, lamp, detail, reflected }) {
  const rim = new Batch(), led = new Batch(), lattice = new Batch(), aura = new Pools()
  for (let i = 0; i < count; i++) {
    const a = i * TAU / count, b = (i + 1) * TAU / count, m = (a + b) / 2
    const light = [ice, ice, 0x9b58ff, 0xff3949, amber, warm][i%6]
    rim.pipe(steel, point(radius, a, -1.76), point(radius, a, 1.76), 0.116, 8)
    for (const s of sides) {
      const z = s * 1.59, face = s * 1.8
      const outer = point(radius, a, z), inner = point(16.7, m, z)
      rim.pipe(ivory, outer, point(radius, b, z), 0.158, 6)
      rim.pipe(steel, outer, inner, 0.08)
      rim.pipe(steel, inner, point(radius, b, z), 0.08)
      rim.pipe(ivory, inner, point(16.7, b + (b-a)/2, z), 0.115)
      rim.pipe(ivory, point(1.05, a, s * 1.99), outer, 0.104)
      lattice.pipe(steel, point(1.2, b, s * 1.95), point(16.7, a - (b-a)/2, z), 0.028, 4)
      lattice.pipe(steel, point(8.7, a, s * 1.81), point(8.7, b, s * 1.81), 0.062, 4)
      led.pipe(light, point(radius, a, face), point(radius, b, face), 0.117)
      led.pipe(warm, point(16.7, m, face), point(16.7, b + (b-a)/2, face), 0.055)
      // Opposed lengths form a travelling spiral when the truss turns.
      const offset = (i % 6) * 1.13
      led.pipe(light, point(2.2 + offset, a, s * 2.11), point(9.8 + offset, a, s * 1.87), 0.096)
      led.pipe(warm, point(radius, a, face), point(radius, a, s * 1.93), 0.24, 6, 0.21, true)
      aura.halo(light, ...point(radius, a, s*1.98), 2.85)
      aura.halo(light, ...point(9.8 + offset, a, s*1.97), 1.63)
    }
  }
  rim.mesh(rotor, solid, 'Coroane și spițe').castShadow = true
  led.mesh(rotor, lamp, 'Spirale de lumină')
  aura.finish(rotor, reflected)
  detail(lattice.mesh(rotor, solid, 'Tiranți'), 110)
}

function station(parent, { solid, lamp, contact, reflected, detail }) {
  const frame = new Batch(), lights = new Batch(), close = new Batch()
  const shadow = new Pools(), bounce = new Pools()
  frame.pipe(teal, [0,height,-3.95], [0,height,3.95], 1.42, 24, 1.42, true)
  frame.box(teal, 0, 0.393, 0, 22, 0.74, 9.2)
  frame.box(steel, 0, 0.76, 0, 22.12, 0.13, 9.32)
  shadow.add(0, 0, 0, 38, 21)
  for (const s of sides) {
    const front = 4.1 * s
    // Enamel hub medallion and eight lit rays, visible from both sides.
    frame.pipe(ivory, [0,height,s*3.48], [0,height,front], 2.13, 32, 2.13, true)
    lights.pipe(amber, [0,height,front], [0,height,s*4.18], 1.96, 32, 1.96, true)
    frame.pipe(ink, [0,height,s*4.18], [0,height,s*4.25], 1.75, 32, 1.75, true)
    for (let i = 0; i < 8; i++) {
      const a = i * TAU / 8
      const ray = (r, u) => [r * Math.sin(u), height + r * Math.cos(u), s * 4.28]
      lights.panel(i % 2 ? warm : ice, ray(0,a), ray(0.52,a-TAU/16), ray(1.59,a), ray(0.52,a+TAU/16))
    }
    bounce.halo(0x765034, 0, height, s*4.29, 7.5)
    for (const k of sides) {
      const x = 9.4*k, z = 5.85*s
      frame.box(steel, x, 0.53, z, 2.5, 1.01, 2.3)
      frame.box(ink, x, 1.09, z, 2.13, 0.18, 1.96)
      frame.pipe(ivory, [x,1.1,z], [0,height,3.02*s], 0.63, 10, 0.43)
      frame.pipe(teal, [x,1.2,z], [7*k,6.3,5.1*s], 0.68, 10, 0.61)
      lights.pipe(ice, [x,1.3,6.54*s], [0,height,3.52*s], 0.09)
      shadow.add(0, x, z, 6, 5)
      bounce.add(ice, x, z, 9, 8)
      for (const dx of sides) for (const dz of sides) {
        close.drum(steel, x+dx*0.86, 1.25, z+dz*0.77, 0.105, 0.16, 6)
      }
    }
    frame.pipe(steel, [-6.6,7.3,s*5.0], [6.6,7.3,s*5.0], 0.22)
    for (let i = 0; i < 5; i++) {
      const h = (5-i) * 0.157
      frame.box(ivory, 0, h/2+0.025, s*(4.84+i*0.39), 7.8, h, 0.39)
      lights.box(warm, 0, h+0.006, s*(5.042+i*0.39), 7.7, 0.044, 0.025)
    }
    for (const k of sides) {
      const x = 3.78*k
      close.pipe(steel, [x,0.12,6.55*s], [x,1.18,6.55*s], 0.05)
      close.pipe(steel, [x,0.77,4.54*s], [x,1.78,4.54*s], 0.05)
      close.pipe(steel, [x,1.18,6.55*s], [x,1.78,4.54*s], 0.055)
      frame.box(ink, 7.42*k, 1.34, 4.49*s, 6.66, 1.06, 0.1)
      lights.box(amber, 7.42*k, 1.88, 4.49*s, 6.7, 0.08, 0.13)
    }
    // Entry kiosk and a short run of waist-high queue rails.
    const bx = s*15, bz = s*8
    frame.box(teal, bx, 1.51, bz, 4.1, 3, 3.15)
    frame.box(0x243b4c, bx, 1.96, bz, 4.15, 1.39, 3.21)
    frame.box(coral, bx, 3.18, bz, 5.25, 0.39, 4.22)
    lights.box(warm, bx, 2.944, bz, 5.16, 0.09, 4.14)
    close.box(steel, bx, 1.26, bz+s*1.78, 4.3, 0.095, 0.49)
    for (let i = -2; i <= 2; i++) close.box(ivory, bx+i, 1.92, bz+s*1.61, 0.055, 1.46, 0.085)
    for (let row = 0; row < 3; row++) {
      const z = bz+s*(3+1.47*row)
      for (let k = 0; k < 5; k++) {
        const x = (1+k*2.35)*s
        close.pipe(steel, [x,0.025,z], [x,1.09,z], 0.045)
        close.drum(ink, x, 0.091, z, 0.18, 0.12, 8)
      }
      frame.box(ivory, 5.7*s, 1.06, z, 9.43, 0.08, 0.08)
    }
    bounce.halo(0xd57e30, bx, 2.74, bz+s*1.73, 7.1, 3.2)
    shadow.add(0, bx, bz, 9, 7)
    bounce.add(amber, bx, bz+2*s, 13, 11)
    bounce.add(warm, 0, 6.8*s, 16, 7)
  }
  frame.mesh(parent, solid, 'Picioare, peron și cabine de acces').castShadow = true
  lights.mesh(parent, lamp, 'Stea și contururi')
  detail(close.mesh(parent, solid, 'Feronerie și parapete'), 80)
  shadow.finish(parent, contact)
  bounce.finish(parent, reflected)
}

export function wheel(parent, materials) {
  station(parent, materials)
  const rotor = group(parent, 'Roată mobilă', 0, height, 0)
  spokes(rotor, materials)
  const level = gondolas(rotor, materials)
  return time => {
    const angle = TAU * (time % 144) / 144
    rotor.rotation.z = angle
    level(angle)
  }
}
