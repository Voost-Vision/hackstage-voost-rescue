import { Batch, Pools, group, radial, sides, TAU, ink, teal, ivory, steel, coral, violet, amber, warm, ice } from './geometry.js'

function platform(parent, mat, r, color) {
  const base = new Batch(), bulbs = new Batch(), shadow = new Pools(), bounce = new Pools()
  base.drum(ink, 0, 0.23, 0, r, 0.41, 48)
  base.drum(steel, 0, 0.47, 0, r-0.09, 0.08, 48)
  bulbs.ring(color, 0, 0.52, 0, r-1.15, r-0.97)
  for (let i = 1; i < 32; i++) {
    const a = i * TAU / 32
    base.pipe(ink, radial(r-0.18, 0.47, a), radial(r-0.18, 1.57, a), 0.064)
    if (i > 1) {
      bulbs.pipe(color, radial(r-0.18, 1.57, a-TAU/32), radial(r-0.18, 1.57, a), 0.053)
      base.pipe(steel, radial(r-0.18, 0.87, a-TAU/32), radial(r-0.18, 0.87, a), 0.052)
    }
    if (i % 4 === 0) {
      const [x,,z] = radial(r, 0, a)
      bounce.add(color, x, z, 10, 10)
    }
  }
  for (let i = 0; i < 3; i++) {
    base.box(ivory, 0, 0.114+i*0.08, r+0.88-i*0.36, 3.1, 0.18+i*0.16, 0.38)
  }
  shadow.add(0, 0, 0, 3.45*r, 3.45*r)
  return {
    base, bulbs, bounce,
    finish() {
      base.mesh(parent, mat.solid, 'Platformă și reazeme').castShadow = true
      bulbs.mesh(parent, mat.lamp, 'Borduri luminate')
      shadow.finish(parent, mat.contact)
      bounce.finish(parent, mat.reflected)
    }
  }
}

export function pendulum(parent, mat) {
  const { base, bulbs, bounce, finish } = platform(parent, mat, 14.2, coral)
  const h = 19, length = 15.5
  for (const s of sides) {
    for (const k of sides) {
      const foot = [9.6*k, 0.51, 8.3*s]
      base.box(ink, foot[0], 0.95, foot[2], 2.45, 0.9, 2.45)
      base.pipe(teal, foot, [0,h,4.4*s], 0.65, 10, 0.44)
      bulbs.pipe(0xff2241, [9.38*k,1.3,8.94*s], [0,h,4.91*s], 0.14)
      bounce.add(coral, foot[0], foot[2], 10, 10, 0.54)
      bounce.halo(coral, 0, h, 5.51*s, 6.1)
      base.pipe(steel, [6.9*k,5.75,7.23*s], [0,11.3,6*s], 0.17)
    }
    base.pipe(steel, [-4.3,10.8,6.1*s], [4.3,10.8,6.1*s], 0.2)
    base.pipe(coral, [0,h,3.8*s], [0,h,5.36*s], 1.53, 12, 1.53, true)
    bulbs.pipe(warm, [0,h,5.36*s], [0,h,5.4*s], 1, 12, 1, true)
  }
  base.pipe(ink, [0,h,-5], [0,h,5], 0.84, 12)
  finish()

  const arm = group(parent, 'Pendul', 0, h, 0)
  const disc = group(arm, 'Disc rotitor', 0, -length, 0)
  const beam = new Batch(), strips = new Batch(), seats = new Batch(), edge = new Batch()
  beam.pipe(coral, [0,0,0], [0,-length,0], 1.15, 10, 0.74, true)
  for (const s of sides) {
    strips.pipe(ice, [0,-0.6,1.15*s], [0,-length,0.75*s], 0.107)
    for (let i = 0; i < 7; i++) {
      const z = (1.14-i*0.054)*s
      strips.pipe(ice, [-0.45,-1.7-i*1.83,z], [0.45,-2.36-i*1.83,z], 0.078)
    }
  }
  seats.drum(ink, 0, 0, 0, 4.12, 0.66, 32, 3.94)
  seats.drum(teal, 0, 0.75, 0, 3.95, 1, 32, 1.28)
  edge.pipe(ice, [0,-0.41,0], [0,-0.22,0], 4.15, 32)
  edge.ring(coral, 0, -0.345, 0, 1.8, 2.11, 32)
  edge.ring(warm, 0, -0.349, 0, 3.33, 3.48, 32)
  for (let i = 0; i < 20; i++) {
    const a = TAU*i/20, tone = i % 2 ? amber : coral
    seats.box(tone, ...radial(4.05, 0.72, a), 0.94, 1.24, 0.32, a)
    seats.box(tone, ...radial(4.4, 0.19, a), 0.94, 0.22, 0.79, a)
    for (const s of sides) {
      const t = a + 0.065*s
      seats.pipe(ink, radial(4.06,1.2,t), radial(4.66,0.56,t), 0.088)
    }
    edge.pipe(warm, radial(1.43,1.22,a), radial(3.66,0.48,a), 0.062)
  }
  beam.mesh(arm, mat.solid, 'Brațul pendulului')
  strips.mesh(arm, mat.lamp, 'Dungi de lumină')
  seats.mesh(disc, mat.solid, 'Scaune și bare de sprijin').castShadow = true
  edge.mesh(disc, mat.lamp, 'Cerc de lumină')
  return time => {
    arm.rotation.z = 1.49 * Math.sin(TAU*time/9.3)
    disc.rotation.y = 0.76*time
  }
}

export function swings(parent, mat) {
  const { base, bulbs, bounce, finish } = platform(parent, mat, 11.6, ice)
  bounce.add(amber, 0, 0, 20, 20, 0.54)
  base.drum(teal, 0, 5.71, 0, 1.88, 10.4, 24, 0.82)
  for (let i = 0; i < 12; i++) {
    const a = TAU*i/12
    bulbs.pipe(i%2 ? ice : warm, radial(1.9,0.51,a), radial(0.9,10.8,a), 0.067)
  }
  base.drum(ivory, 0, 2, 0, 2.6, 1, 24, 2)
  finish()
  const rotor = group(parent, 'Carusel în mișcare')
  const canopy = new Batch(), lights = new Batch(), rails = new Batch()
  canopy.drum(ink, 0, 10.42, 0, 5.87, 0.56, 32)
  canopy.drum(amber, 0, 13.86, 0, 0.37, 1, 12, 0.08)
  lights.ball(warm, 0, 14.53, 0, 0.31, 0.42, 0.31)
  const speed = 0.84, length = 7.3, hub = 5.45
  // tan(theta) = omega² (hub + length sin(theta)) / g in steady rotation.
  let angle = 0.4
  for (let n = 0; n < 12; n++) angle = Math.atan(speed**2 * (hub + length*Math.sin(angle)) / 9.81)
  const r = hub + length*Math.sin(angle), y = 10.2 - length*Math.cos(angle)
  for (let i = 0; i < 32; i++) {
    const a = TAU*i/32, b = TAU*(i+1)/32
    const stripe = [coral, ivory, teal, ivory][i%4]
    const profile = [[5.97,10.5], [3.15,11.38], [1.32,12.42], [0.23,13.43]]
    for (let j = 1; j < profile.length; j++) {
      const p = profile[j-1], q = profile[j]
      canopy.panel(stripe, radial(...p,a), radial(...p,b), radial(...q,b), radial(...q,a))
    }
    canopy.panel(stripe, radial(5.97,10.5,a), radial(5.97,10.5,b), radial(5.97,9.78,b), radial(5.97,9.78,a))
    lights.pipe(warm, radial(5.98,9.8,a), radial(5.98,9.8,b), 0.065)
    lights.ball(amber, ...radial(6,10.2,(a+b)/2), 0.158, 0.158, 0.158, 4)
    if (i%2) continue
    lights.pipe(ice, radial(5.97,10.54,a), radial(0.17,13.48,a), 0.042)
    for (const s of sides) {
      const chain = radial(hub+s*0.34,10.2,a), joint = radial(r+s*0.34,y,a)
      canopy.pipe(steel, chain, joint, 0.036, 4)
      rails.pipe(steel, radial(r+s*0.34,y+0.47,a-0.031), radial(r+s*0.34,y+0.47,a+0.031), 0.034)
    }
    canopy.box(stripe, ...radial(r,y,a), 0.61, 0.12, 0.78, a)
    canopy.box(stripe, ...radial(r,y+0.36,a-0.03), 0.13, 0.71, 0.78, a)
    rails.box(ink, ...radial(r,y+0.47,a+0.032), 0.09, 0.09, 0.82, a)
    lights.box(warm, ...radial(r,y-0.07,a), 0.54, 0.06, 0.7, a)
  }
  canopy.mesh(rotor, mat.solid, 'Baldachin și leagăne').castShadow = true
  lights.mesh(rotor, mat.lamp, 'Becuri de carusel')
  mat.detail(rails.mesh(rotor, mat.solid, 'Cotiere și bare'), 65)
  return time => { rotor.rotation.y = speed*time }
}

export function bumperCars(parent, mat) {
  const shed = new Batch(), bulbs = new Batch(), roof = new Batch(), bounce = new Pools(), shadow = new Pools()
  shed.box(ink, 0, 0.24, 0, 33, 0.43, 21)
  shed.box(0x496978, 0, 0.47, 0, 32, 0.08, 20)
  for (const s of sides) {
    shed.box(coral, 0, 0.7, s*10.15, 33, 0.55, 0.52)
    shed.box(coral, s*16.23, 0.7, 0, 0.52, 0.55, 20.25)
    bulbs.box(ice, 0, 1.01, s*10.15, 33, 0.075, 0.39)
    bulbs.box(amber, s*16.23, 1.01, 0, 0.39, 0.075, 20.25)
    for (let x = -16; x <= 16; x += 8) {
      shed.pipe(ivory, [x,0.8,10.15*s], [x,5.36,10.15*s], 0.13, 6)
      roof.pipe(steel, [x,5.27,10.15*s], [x,7.24,0], 0.113)
      bounce.add(ice, x, s*11, 12, 10)
      bounce.add(amber, x, s*6, 10, 13, 0.53)
    }
    bulbs.box(warm, 0, 5.13, 10.92*s, 35, 0.13, 0.13)
    for (let i = 0; i < 16; i++) {
      const x = (i-8)*2.19, next = x+2.19
      shed.panel([teal,teal,ivory,coral][i%4], [x,5.31,11*s], [next,5.31,11*s], [next,7.32,0], [x,7.32,0])
      shed.box(teal, x+1.095, 5.59, 11*s, 2.19, 0.81, 0.23)
      bulbs.box(i%2 ? amber : ice, x+1.095, 5.61, 11.14*s, 1.58, 0.23, 0.06)
    }
  }
  for (let i = -10; i <= 10; i++) roof.box(steel, 0, 4.95, i, 32.4, 0.04, 0.035)
  shadow.add(0, 0, 0, 57, 35)
  shed.mesh(parent, mat.solid, 'Pista și copertina').castShadow = true
  bulbs.mesh(parent, mat.lamp, 'Friză luminoasă')
  mat.detail(roof.mesh(parent, mat.solid, 'Ferme și cabluri'), 84)
  bounce.finish(parent, mat.reflected)
  shadow.finish(parent, mat.contact)

  const car = new Batch(), lamp = new Batch()
  car.box(ink, 0, 0.73, 0, 1.52, 0.34, 2.21)
  car.box(ivory, 0, 1.02, 0, 1.38, 0.34, 2.06)
  car.box(ink, 0, 1.24, -0.12, 1.12, 0.13, 1.15)
  car.box(ink, 0, 1.47, -0.56, 1.12, 0.59, 0.24)
  car.pipe(steel, [0,1.13,-0.91], [0,4.95,-0.91], 0.03, 4)
  car.pipe(ink, [0,1.19,0.39], [0,1.61,0.24], 0.052)
  car.drum(ink, 0, 1.59, 0.24, 0.22, 0.055, 8)
  for (const s of sides) {
    car.ball(ivory, 0, 1.04, 0.81*s, 0.71, 0.19, 0.39)
    lamp.box(warm, 0.42*s, 1.07, 1.1, 0.23, 0.1, 0.11)
    lamp.box(coral, 0.46*s, 1.07, -1.08, 0.29, 0.09, 0.11)
  }
  const cars = car.mesh(parent, mat.solid, 'Mașinuțe', 12)
  const lamps = lamp.mesh(parent, mat.lamp, 'Faruri', 12)
  for (let i = 0; i < 12; i++) cars.setColorAt(i, mat.solid.color.clone().setHex([ice,coral,amber,violet][i%4]))
  for (const mesh of [cars, lamps]) {
    mesh.computeBoundingSphere()
    mesh.boundingSphere.center.set(0, 2.5, 0)
    mesh.boundingSphere.radius = 15
  }
  const matrix = cars.matrix.clone()
  return time => {
    for (let i = 0; i < 12; i++) {
      const outside = i < 8, rx = outside ? 13 : 7, rz = outside ? 7 : 3
      const a = TAU*i/(outside ? 8 : 4) + (outside ? 0.31 : -0.43)*time
      const yaw = Math.atan2(rx*Math.cos(a), -rz*Math.sin(a)) + (outside ? 0 : Math.PI)
      matrix.makeRotationY(yaw).setPosition(rx*Math.sin(a), 0, rz*Math.cos(a))
      cars.setMatrixAt(i, matrix)
      lamps.setMatrixAt(i, matrix)
    }
    cars.instanceMatrix.needsUpdate = true
    lamps.instanceMatrix.needsUpdate = true
  }
}
