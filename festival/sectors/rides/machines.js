import * as T from 'three'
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

const porcelain = 0xf5f2e9, pine = 0x16833d, scarlet = 0xc0182c

export function pendulum(parent, mat) {
  const { base, bulbs, bounce, finish } = platform(parent, mat, 14.2, coral)
  const h = 19, length = 15.5, joint = length * .59
  const red = 0xff301d, green = 0x34fa87
  for (const s of sides) {
    for (const k of sides) {
      const foot = [4.9*k, .51, 11.6*s]
      base.box(ink, foot[0], .95, foot[2], 2.45, .9, 2.45)
      const shoulder = [4.9*k, 3.9, 11.6*s]
      base.pipe(porcelain, foot, shoulder, .57, 4)
      base.pipe(porcelain, shoulder, [0,h,1.53*s], .58, 4, .45)
      base.pipe(porcelain, shoulder, [4.9*k,.6,8.7*s], .23, 4)
      bulbs.pipe(green, [5.39*k,3.9,11.63*s], [.42*k,h,1.56*s], .17)
      bulbs.pipe(green, [5.39*k,3.9,11.63*s], [5.39*k,.7,12.67*s], .11)
      // Scară pe fața exterioară, cu două lonjeroane și trepte subțiri.
      const rail = (t,side) => [(4.9*(1-t)+.28*side)*k, 3.9+(h-3.9)*t, (12.08-10.07*t)*s]
      for (const side of sides) base.pipe(steel, rail(.05,side),rail(.92,side),.042,4)
      for (let j = 0; j < 32; j++) {
        const t = .06+j*.027
        base.pipe(steel, rail(t,-1),rail(t,1),.027,4)
      }
      bounce.add(green, foot[0], foot[2], 10, 10, .54)
    }
    bounce.halo(red, 0, h, 2.18*s, 4.1)
    base.pipe(scarlet, [0,h,1.22*s], [0,h,2.1*s], 1, 12, 1, true)
    bulbs.pipe(red, [0,h,2.1*s], [0,h,2.14*s], .73, 12, .73, true)
    base.box(steel, 0,h+1.01,1.24*s, .2,1.34,.19)
    // Panou cu trei romburi, fără însemnele din fotografii.
    bulbs.box(amber, .16*s,h+2.42,0, .055,1.95,4.52)
    for (const z of [-1.4,0,1.4]) {
      const corner = (dy,dz) => [.2*s, h+2.42+dy, z+dz]
      bulbs.panel(green, corner(-.74,0), corner(0,.55), corner(.74,0), corner(0,-.55))
    }
  }
  base.box(scarlet, 0,h+2.42,0, .29,2.17,4.76)
  base.pipe(scarlet, [0,h,-2], [0,h,2], .91, 12)
  finish()

  const arm = group(parent, 'Pendul', 0, h, 0)
  const pivot = group(arm, 'Articulație', 0, -joint, 0)
  const disc = group(pivot, 'Disc rotitor', 0, joint-length, 0)
  const beam = new Batch(), strips = new Batch(), seats = new Batch(), edge = new Batch()
  beam.pipe(scarlet, [0,0,0], [0,-joint,0], .57, 8)
  beam.drum(ink, 0, -joint, 0, .86, 1.21, 12)
  beam.drum(steel, 0, -joint+.53, 0, .89, .14, 12)
  // Piramida se rotește sub articulație. Fiecare latură are o bancă
  // de patru locuri cu fața spre golul central și spatele spre exterior.
  const chair = new Batch()
  chair.box(scarlet, 0,.1,.12, .84,1.13,.3)
  chair.box(scarlet, 0,-.38,-.19, .84,.23,.81)
  for (const x of [-.34,.34]) chair.pipe(steel, [x,.59,.07], [x,.08,-.56], .057, 4)
  const chairs = chair.mesh(disc, mat.enamel, 'Locuri pe bănci', 16)
  chairs.castShadow = true
  for (let i = 0; i < 4; i++) {
    const a = i * TAU / 4
    strips.pipe(red, radial(.56,-.88,a), radial(.56,-joint+.53,a), .09)
    const start = radial(.32, length-joint, a), end = radial(3.84, 1.36, a)
    seats.pipe(scarlet, start, end, .3, 8)
    for (const sign of sides) {
      const angle = a + sign*Math.PI/2
      const offset = ([x,y,z]) => [x+.28*Math.sin(angle), y, z+.28*Math.cos(angle)]
      edge.pipe(red, offset(start), offset(end), .071)
    }
    seats.pipe(scarlet, end, radial(3.84,1.36,a+TAU/4), .075)
    seats.pipe(ink, end, radial(3.84,-.63,a), .155)
    seats.box(ink, ...radial(3.85,.44,a), 3.94,.17,.22,a)
    seats.box(ink, ...radial(3.58,-.59,a), 3.94,.2,.79,a)
    edge.box(red, ...radial(3.85,-.71,a), 3.73,.062,.1,a)
    for (let j = 0; j < 4; j++) {
      const pose = new T.Matrix4().makeRotationY(a)
      const location = new T.Vector3((j-1.5)*.97, 0, 3.58).applyMatrix4(pose)
      chairs.setMatrixAt(4*i+j, pose.setPosition(location))
    }
  }
  beam.mesh(arm, mat.enamel, 'Brațul pendulului')
  strips.mesh(arm, mat.lamp, 'Dungi de lumină')
  seats.mesh(disc, mat.enamel, 'Scaune și bare de sprijin').castShadow = true
  edge.mesh(disc, mat.lamp, 'Muchii luminoase')
  return time => {
    arm.rotation.z = 1.49 * Math.sin(TAU*time/9.3)
    pivot.rotation.y = .76*time
  }
}

export function swings(parent, mat) {
  const { base, bulbs, bounce, finish } = platform(parent, mat, 11.6, ice)
  for (let i = 0; i < 4; i++) {
    const a = TAU*i/4, b = TAU*(i+1)/4
    base.pipe(porcelain, radial(.96,.35,a), radial(.96,32.4,a), .127, 6)
    bulbs.pipe(i%2 ? ice : 0xe875ff, radial(1.09,.5,a), radial(1.09,32,a), .057)
    for (let j = 0; j < 16; j++) {
      const y = .42+j*2
      base.pipe(porcelain, radial(.96,y,j%2?a:b), radial(.96,y+2,j%2?b:a), .071)
      base.pipe(steel, radial(.96,y,a), radial(.96,y,b), .046)
    }
    base.pipe(porcelain, radial(.96,32.4,a), [0,35,0], .053)
  }
  base.drum(porcelain, 0,1.24,0, 1.76,1.82,20,1.39)
  bulbs.ball(warm, 0,35,0, .2,.29,.2)
  bounce.add(ice, 0,0,19,19,.49)
  finish()

  const rotor = group(parent, 'Carusel în mișcare')
  const canopy = new Batch(), lights = new Batch(), rails = new Batch(), pair = new Batch()
  const speed = .84, length = 7.3, hub = 5.45, rise = 3.1, count = 10
  // Echilibrul componentei radiale și al greutății la viteză constantă.
  let angle = .4
  for (let n = 0; n < 16; n++) angle = Math.atan(speed**2*(hub+length*Math.sin(angle))/9.81)
  const r = hub+length*Math.sin(angle), y = rise-length*Math.cos(angle)
  const tilt = new T.Matrix4().makeRotationX(-angle)
  for (const sign of sides) {
    pair.box(pine, 0,0,sign*.46, .74,.15,.83)
    pair.box(pine, -.32,.43,sign*.46, .16,.91,.77)
    pair.box(pine, -.32,.95,sign*.46, .14,.29,.43)
    pair.pipe(steel, [-.34,.4,sign*.86], [.36,.4,sign*.86], .036)
    pair.pipe(steel, [.36,.4,sign*.86], [.36,-.08,sign*.86], .036)
    pair.box(ink, sign*.31,-.13,0, .12,.14,1.84)
  }
  pair.pipe(steel, [.36,.4,-.86], [.36,.4,.86], .04)
  const seats = pair.mesh(rotor, mat.enamel, 'Leagăne duble', count)
  seats.castShadow = true
  // Coroană ajurată în jurul catargului, cu brațe evazate la bază.
  for (const h of [0,1.98]) {
    canopy.pipe(pine, [0,h,0], [0,h+.16,0], 1.54, 20)
    canopy.ring(pine, 0,h+.16,0, 1.15,1.54,20)
  }
  for (let i = 0; i < count; i++) {
    const a = TAU*i/count, tip = radial(hub,rise,a)
    const pose = new T.Matrix4().makeRotationY(a).multiply(tilt).setPosition(...radial(r,y,a))
    seats.setMatrixAt(i,pose)
    canopy.panel(pine, radial(1.41,.06,a), radial(1.41,.68,a),
      radial(hub,rise+.048,a), radial(hub,rise-.048,a))
    canopy.pipe(pine, radial(1.41,.07,a), radial(1.41,2.1,a), .076)
    canopy.pipe(steel, tip, radial(hub,rise,a+TAU/count), .016, 4)
    for (const s of sides) {
      const root = radial(1.41,.37+s*.31,a), end = radial(hub,rise+.048*s,a)
      canopy.pipe(pine, root, end, .095, 6, .069)
      lights.pipe(s>0 ? ice : warm, radial(1.51,.44+s*.39,a), end, .052)
      const bracket = radial(hub+s*.46,rise-.36,a)
      canopy.pipe(porcelain, tip, bracket, .053)
      for (const k of sides) {
        const joint = new T.Vector3(k*.31,-.13,s*.86).applyMatrix4(pose).toArray()
        canopy.pipe(steel, bracket, joint, .024, 4)
      }
    }
    rails.pipe(steel, radial(hub-.46,rise-.36,a), radial(hub+.46,rise-.36,a), .049)
    lights.ball(warm, ...tip, .146,.146,.146,5)
  }
  canopy.mesh(rotor, mat.solid, 'Coroană și leagăne').castShadow = true
  lights.mesh(rotor, mat.lamp, 'Lumini de carusel')
  mat.detail(rails.mesh(rotor, mat.solid, 'Bare de suspensie'), 65)
  return time => {
    rotor.rotation.y = speed*time
    rotor.position.y = 18+7.5*Math.sin(time*.23)
  }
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
