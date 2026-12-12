import * as T from 'three'
import { Batch, Pools, group, TAU, sides, ink, teal, ivory, steel, coral, amber, warm } from './geometry.js'

const white = 0xf3f5f6, pearl = 0xe0e5ff, rose = 0xff385e
const count = 24, radius = 18.15, height = 21.4
const point = (r, a, z) => [r * Math.sin(a), -r * Math.cos(a), z]

function gondolas(rotor, { solid, lamp, detail }) {
  // Cabin coordinates are measured from the overhead bearing.
  const body = new Batch(), glow = new Batch(), trim = new Batch()
  // White open cages with a narrow foot, flared seat and light canopy.
  body.drum(white, 0, -2.13, 0, 0.63, 0.51, 8, 0.94)
  body.drum(steel, 0, -1.87, 0, 0.91, 0.07, 8)
  body.drum(white, 0, -0.29, 0, 1.05, 0.14, 8, 0.65)
  body.drum(steel, 0, -0.14, 0, 0.23, 0.19, 8)
  body.pipe(ink, [0,0,-0.23], [0,0,0.23], 0.14, 8, 0.14, true)
  glow.pipe(pearl, [0,-0.38,0], [0,-0.33,0], 1.055, 8)
  glow.pipe(pearl, [0,-1.96,0], [0,-1.86,0], 0.96, 8)
  for (let i = 0; i < 8; i++) {
    const a = i * TAU / 8
    const post = (r,y,angle=a) => [r*Math.sin(angle), y, r*Math.cos(angle)]
    body.pipe(white, post(.91,-1.87), post(.74,-.32), .037, 4)
    for (const y of [-1.66,-1.45,-1.24]) {
      const r = .91 - (1.87+y)*.11
      trim.pipe(white, post(r,y), post(r,y,a+TAU/8), .022, 4)
    }
    glow.pipe(pearl, post(.65,-2.36), post(.91,-1.95), .04, 4)
  }
  for (const s of sides) {
    trim.box(ink, .52*s, -1.67, 0, .31, .12, .91)
    trim.box(white, 0, -2.35, s*.69, .65, .08, .27)
    trim.box(steel, .24, -1.29, s*.81, .16, .04, .05)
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
    const a = i * TAU / count, b = (i + 1) * TAU / count
    rim.pipe(white, point(radius, a, -1.4), point(radius, a, 1.4), .086, 8)
    for (const s of sides) {
      const z = s * 1.31
      const outer = point(radius, a, z)
      rim.pipe(white, outer, point(radius, b, z), .14, 6)
      rim.pipe(white, point(.94, a, s*1.93), outer, .087)
      const brace = angle => point(12.1, angle, s*1.52)
      rim.pipe(white, brace(a), brace(b), .057)
      lattice.pipe(steel, brace(a), point(radius,b,z), .021, 4)
      lattice.pipe(steel, brace(b), outer, .021, 4)
      lattice.pipe(steel, point(1.2,b,s*1.95), brace(a), .021, 4)
      led.pipe(pearl, outer, point(radius,a,s*1.55), .165, 6, .14, true)
      aura.halo(pearl, ...point(radius,a,s*1.56), 2.45)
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
    lights.pipe(rose, [0,height,front], [0,height,s*4.18], 1.96, 32, 1.96, true)
    frame.pipe(ink, [0,height,s*4.18], [0,height,s*4.25], 1.75, 32, 1.75, true)
    for (let i = 0; i < 8; i++) {
      const a = i * TAU / 8
      const ray = (r, u) => [r * Math.sin(u), height + r * Math.cos(u), s * 4.28]
      lights.panel(i % 2 ? rose : warm, ray(0,a), ray(0.52,a-TAU/16), ray(1.59,a), ray(0.52,a+TAU/16))
    }
    bounce.halo(0x765034, 0, height, s*4.29, 7.5)
    for (const k of sides) {
      const x = 9.4*k, z = 5.85*s
      frame.box(steel, x, 0.53, z, 2.5, 1.01, 2.3)
      frame.box(ink, x, 1.09, z, 2.13, 0.18, 1.96)
      frame.pipe(white, [x,1.1,z], [0,height,3.02*s], 0.43, 10, 0.31)
      frame.pipe(white, [x,1.2,z], [7*k,6.3,5.1*s], 0.47, 10, 0.42)
      lights.pipe(rose, [x,1.3,6.31*s], [0,height,3.35*s], 0.052)
      shadow.add(0, x, z, 6, 5)
      bounce.add(rose, x, z, 9, 8)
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
