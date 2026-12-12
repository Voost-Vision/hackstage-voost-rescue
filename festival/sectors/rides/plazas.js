import { Batch, Pools, radial, sides, TAU, ink, teal, ivory, steel, coral, amber, ice, violet, warm } from './geometry.js'

// A whole plaza shares its opaque meshes, fittings, contact and light spill.
export function plaza(parent, mat) {
  const b = new Batch(), bulbs = new Batch(), close = new Batch()
  const shadow = new Pools(), bounce = new Pools()
  const colors = [coral, teal, violet, amber]

  function stalls(x, z, sign, number) {
    for (let j = 0; j < number; j++) {
      const px = x + (j - (number-1)/2) * 7.64
      const color = colors[(j + (sign < 0 ? 2 : 0))%4]
      const face = z + 2.45*sign
      const lamp = j%2 ? ice : warm
      b.box(ink, px, 0.18, z, 7.43, 0.32, 5.2)
      b.box(teal, px, 2.13, z-2.44*sign, 7.38, 3.93, 0.23)
      b.box(0x263645, px, 2.18, z-2.28*sign, 6.85, 2.68, 0.11)
      b.box(color, px, 0.63, face, 7.28, 1.21, 0.57)
      b.box(ivory, px, 1.22, face, 7.4, 0.113, 0.84)
      bulbs.box(lamp, px, 1.12, face+0.29*sign, 7.22, 0.068, 0.047)
      for (const s of sides) {
        b.box(ink, px+3.54*s, 2.1, z, 0.17, 4.1, 5.22)
        bulbs.box(lamp, px+3.54*s, 2.43, face+0.21*sign, 0.09, 2.36, 0.06)
        b.panel(color, [px+3.66*s,3.8,z-2.8], [px+3.66*s,3.8,z+2.8],
          [px+3.66*s,4.28,z+2.8], [px+3.66*s,5.55,z])
      }
      // Alternating canvas gores and a lit scalloped valance.
      for (let i = 0; i < 10; i++) {
        const a = px-3.74+0.748*i, c = i%2 ? color : ivory
        for (const s of sides) {
          b.panel(c, [a,5.59,z], [a+0.748,5.59,z], [a+0.748,3.96,z+3.16*s], [a,3.96,z+3.16*s])
        }
        b.face(c, a+0.374, 3.78, z+3.16*sign, 0.748, 0.42)
        bulbs.ball(lamp, a+0.374, 3.59, z+3.21*sign, 0.124, 0.124, 0.124, 4)
      }
      for (let u = -3; u <= 3; u++) {
        for (let v = 0; v < 3; v++) {
          const tint = colors[(u+j+v+3)%4]
          const tx = px + 0.88*u, ty = 1.26+v*0.81, tz = z-1.91*sign
          if (j%2) {
            b.face(tint, tx, ty, tz, 0.59, 0.61)
            close.face(ivory, tx, ty, tz+0.01*sign, 0.085, 0.61)
            close.face(ivory, tx, ty, tz+0.01*sign, 0.59, 0.085)
          } else {
            b.ball(tint, tx, ty, tz, 0.34, 0.39, 0.32, 5)
            close.face(warm, tx-0.09, ty+0.16, tz+0.272*sign, 0.095, 0.107)
          }
        }
        close.ball(colors[(u+3)%4], px+u, 1.39, face, 0.11, 0.11, 0.11, 5)
      }
      for (let i = 0; i < 3; i++) {
        const height = 0.83+0.81*i
        b.box(steel, px, height, z-1.94*sign, 6.78, 0.094, 0.59)
        bulbs.face(lamp, px, height, z-1.63*sign, 6.65, 0.04)
      }
      shadow.add(0, px, z, 13.8, 10.4)
      bounce.add(lamp, px, face, 11, 12)
      bounce.halo(j%2 ? 0x174d75 : 0x8e3831, px, 2.42, z-1.41*sign, 9.4, 4.7)
    }
  }

  function festoon(x, z, dx, dz, spans) {
    const lamp = dx ? amber : ice
    for (let i = 0; i <= spans; i++) {
      const px = x+dx*i, pz = z+dz*i
      b.pipe(ink, [px,0.12,pz], [px,6.32,pz], 0.116, 6, 0.068)
      b.drum(teal, px, 0.4, pz, 0.46, 0.75, 8, 0.38)
      bulbs.drum(lamp, px, 5.91, pz, 0.15, 0.53, 6)
      shadow.add(0, px, pz, 3, 3)
      bounce.add(lamp, px, pz, 12, 12)
      if (i === spans) continue
      const point = t => [px+t*dx, 6.13-5.6*t*(1-t), pz+t*dz]
      for (let u = 0; u < 12; u++) {
        const p = point(u/12)
        if (u%2 === 0) b.pipe(ink, p, point((u+2)/12), 0.031, 3)
        bulbs.ball(u%4 ? warm : lamp, p[0], p[1]-0.121, p[2], 0.138, 0.183, 0.138, 4)
        bounce.halo(u%4 ? 0xb57435 : 0x448fa9, p[0], p[1]-0.121, p[2]+0.12, 1.07)
      }
    }
  }

  function umbrella(x, z, color) {
    b.drum(steel, x, 1.98, z, 0.077, 3.91, 6)
    b.drum(ivory, x, 0.91, z, 1.23, 0.13, 12)
    b.drum(teal, x, 0.42, z, 0.48, 0.81, 8, 0.36)
    for (let i = 0; i < 12; i++) {
      const a = TAU*i/12, next = TAU*(i+1)/12
      const p = (r, y, t) => [x+r*Math.sin(t), y, z+r*Math.cos(t)]
      b.panel(i%2 ? ivory : color, p(2.94,2.77,a), p(2.94,2.77,next), p(0.06,3.92,next), p(0.06,3.92,a))
      if (i%2) {
        b.box(color, ...p(1.63,0.5,a), 0.59, 0.16, 0.62, a)
        b.box(ink, ...p(1.63,0.24,a), 0.37, 0.42, 0.37, a)
        close.box(color, ...p(1.92,0.78,a), 0.58, 0.64, 0.11, a)
      }
    }
    bulbs.drum(warm, x, 2.62, z, 0.31, 0.183, 8)
    shadow.add(0, x, z, 7, 7)
    bounce.add(amber, x, z, 5, 5)
  }

  function planter(x, z) {
    b.drum(teal, x, 0.52, z, 1.33, 1, 10, 1.58)
    b.drum(0x463830, x, 1.03, z, 1.49, 0.05, 10)
    bulbs.drum(warm, x, 0.794, z, 1.56, 0.071, 10)
    for (let i = 0; i < 18; i++) {
      const a = i * 2.4, r = 0.6 + mat.rng()*1.23
      const u = Math.sin(a), v = Math.cos(a), h = 3.52 - r + mat.rng()*1.33
      b.panel(i%2 ? 0x487756 : 0x8caa60, [x,1,z],
        [x+r*u*0.65+0.2*v,h-0.58,z+r*v*0.65-0.2*u],
        [x+r*u,h,z+r*v], [x+r*u*0.65-0.2*v,h-0.58,z+r*v*0.65+0.2*u])
    }
    shadow.add(0, x, z, 6.2, 6.2)
  }

  function arcade(x, z) {
    // Open-sided arcade with a ribbed clerestory and paired game cabinets.
    b.box(teal, x, 0.14, z, 17.8, 0.23, 31)
    for (const s of sides) {
      for (let i = -3; i <= 3; i++) {
        const pz = z+i*4.74
        b.pipe(steel, [x+8.54*s,0.2,pz], [x+8.54*s,5.58,pz], 0.13, 6)
        b.pipe(ivory, [x+8.54*s,5.58,pz], [x,8.48,pz], 0.16)
        bulbs.pipe(ice, [x+8.54*s,5.32,pz], [x,8.22,pz], 0.083)
        bounce.add(i%2 ? violet : ice, x+6*s, pz, 12, 10, 0.27)
        bounce.add(ice, x+10*s, pz, 11, 14)
      }
      b.box(ink, x+8.94*s, 5.65, z, 0.46, 0.9, 31)
      bulbs.box(ice, x+9.18*s, 5.78, z, 0.057, 0.13, 31)
      for (let i = 0; i < 12; i++) {
        const pz = z+(i-6)*2.58, tone = colors[i%4]
        b.panel([teal,teal,violet,ivory][i%4], [x,8.65,pz], [x,8.65,pz+2.58],
          [x+9*s,5.9,pz+2.58], [x+9*s,5.9,pz])
        const px = x+2.8*s
        b.box(ink, px, 1.5, pz+1.29, 1.2, 2.5, 1.32)
        b.box(tone, px, 1.25, pz+1.29, 1.62, 0.28, 1.43)
        bulbs.box(i%2 ? ice : amber, px+0.612*s, 1.98, pz+1.29, 0.04, 0.77, 1)
        close.box(tone, px+0.664*s, 2.64, pz+1.29, 0.31, 0.25, 1.32)
        close.ball(coral, px+0.717*s, 1.53, pz+1.6, 0.071, 0.11, 0.071, 6)
      }
    }
    shadow.add(0, x, z, 34, 53)
  }

  function cups() {
    b.drum(ink, 0, 0.29, 0, 10.1, 0.53, 48)
    b.drum(teal, 0, 0.61, 0, 9.84, 0.15, 48)
    b.drum(coral, 0, 3.73, 0, 1.16, 6.1, 16, 0.73)
    b.drum(teal, 0, 6.84, 0, 2.45, 0.57, 16, 2.63)
    bulbs.ring(warm, 0, 0.574, 0, 9.9, 10.1)
    bulbs.ring(ice, 0, 0.69, 0, 5.26, 5.47)
    bulbs.drum(amber, 0, 7.59, 0, 2.62, 1.02, 16, 0.5)
    bulbs.ball(warm, 0, 8.28, 0, 0.54, 0.54, 0.54)
    shadow.add(0, 0, 0, 33, 33)
    const cup = new Batch()
    cup.drum(ivory, 0, 0.16, 0, 1.15, 0.32, 12, 0.85)
    cup.pipe(0xffffff, [0,0.22,0], [0,1.56,0], 0.92, 12, 1.59)
    cup.pipe(0xffffff, [0,1.54,0], [0,1.66,0], 1.63, 12)
    cup.drum(ink, 0, 0.78, 0, 1.18, 0.13, 12)
    cup.drum(steel, 0, 1.1, 0, 0.08, 0.56, 6)
    cup.drum(ink, 0, 1.41, 0, 0.37, 0.08, 10)
    const handle = a => [1.32+0.74*Math.cos(a), 1.01+0.54*Math.sin(a), 0]
    for (let i = -4; i < 4; i++) cup.pipe(ivory, handle(i*0.49), handle((i+1)*0.49), 0.111, 4)
    const bowls = cup.mesh(parent, mat.solid, 'Cești rotitoare', 8)
    for (let i = 0; i < 8; i++) {
      const a = i*TAU/8
      bowls.setColorAt(i, mat.solid.color.clone().setHex([coral,amber,ice,violet][i%4]))
      bulbs.pipe(i%2 ? ice : warm, radial(1.16,0.76,a), radial(0.82,6.6,a), 0.09)
      bulbs.pipe(amber, radial(2.42,6.65,a), radial(9.26,4.59,a), 0.051)
      b.pipe(steel, radial(9.26,0.68,a), radial(9.26,4.59,a), 0.081)
      const [x,,z] = radial(10,0,a)
      bounce.add(i%2 ? coral : ice, x, z, 10, 10)
      bounce.add(i%2 ? amber : ice, x*0.7, z*0.7, 9, 9, 0.7)
    }
    bowls.computeBoundingSphere()
    bowls.boundingSphere.center.set(0,1.47,0)
    bowls.boundingSphere.radius = 10
    const matrix = bowls.matrix.clone()
    return time => {
      for (let i = 0; i < 8; i++) {
        const a = i*TAU/8 + time*0.41
        matrix.makeRotationY(a + (i%2 ? 0.84 : -1.14)*time)
        matrix.setPosition(6.82*Math.sin(a), 0.69, 6.82*Math.cos(a))
        bowls.setMatrixAt(i, matrix)
      }
      bowls.instanceMatrix.needsUpdate = true
    }
  }

  function finish() {
    b.mesh(parent, mat.solid, 'Pavilioane și mobilier')
    bulbs.mesh(parent, mat.lamp, 'Becuri și vitrine')
    if (close.indices.length) mat.detail(close.mesh(parent, mat.solid, 'Detalii de tejghea'), 86)
    shadow.finish(parent, mat.contact)
    bounce.finish(parent, mat.reflected)
  }
  return { stalls, festoon, umbrella, planter, arcade, cups, finish }
}
