import * as T from 'three'
import { Batch, instances } from './geometry.js'

const bronze = 0xb47c55, shell = 0xe7d2ab, shadow = 0x182634
const brass = 0xffc583, wood = 0x815643, tile = 0x266065
const sides = [-1, 1]

function canopy(b, x, y, z, tint) {
  const rim = i => [x + 2.24 * Math.sin(i * Math.PI / 5), y, z + 2.24 * Math.cos(i * Math.PI / 5)]
  b.body.box(x, y / 2 + 0.3, z, 0.082, y + 0.6, 0.082, bronze)
  for (let i = 0; i < 10; i++) {
    b.body.face([[x,y + 0.68,z], rim(i), rim(i + 1)], i % 2 ? shell : tint)
  }
  b.detail.box(x, 0.53, z, 1.24, 0.17, 1.24, wood)
  for (const s of sides) {
    b.detail.box(x + s * 1.4, 0.29, z, 0.88, 0.51, 2.72, tile)
    b.detail.box(x + s * 1.76, 0.67, z, 0.18, 0.45, 2.72, shell)
  }
}

// Deschiderea unui modul este de opt metri, cu vitrine retrase față de logie.
function bay(b, x, levels, accent, alternate, rng) {
  const { body, detail, lights, wash } = b
  const height = 4.1 * levels
  body.box(x, height / 2, -3.1, 7.98, height, 5.78, shadow)
  body.box(x, height / 2, -6.03, 7.98, height, 0.15, alternate ? tile : shell)
  body.box(x - 3.75, height / 2, 4.1, 0.44, height, 0.5, bronze)
  lights.box(x - 3.75, height / 2, 4.4, 0.076, height, 0.08, brass)
  wash.floor(x - 3.75, 0.022, 5, 6, 8, accent, [6,8])
  for (let j = 0; j < levels; j++) {
    const y = j * 4.1
    body.box(x, y + 3.92, -0.41, 8, 0.35, 11.7, shell)
    body.box(x, y + 3.94, 5.49, 8, 0.32, 0.19, tile)
    lights.box(x, y + 3.92, 5.61, 7.84, 0.084, 0.08, accent)
    for (let k = -2; k <= 2; k++) {
      const px = x + k * 1.45
      const glass = rng() < 0.28 ? 0x86b9ae : 0xf6b582
      lights.panel(px, y + 1.76, -0.15, 1.36, 2.93, glass)
      if (k % 2 === 0) detail.box(px, y + 1.97, -0.066, 1.33, 0.095, 0.16, tile)
      detail.box(px + 0.68, y + 1.8, -0.04, 0.067, 3.37, 0.19, brass)
      detail.box(px, y + 2.71, -0.036, 1.38, 0.072, 0.18, tile)
    }
    // Protecție solară, tejghea, lămpi suspendate și panouri de sticlă fumurie.
    for (let k = 0; k < 4; k++) {
      detail.box(x - 3.7 + k * 0.29, y + 1.88, 0.46, 0.17, 3.56, 0.4, wood)
    }
    detail.box(x + 0.23, y + 0.595, 1.16, 5.54, 1.19, 0.86, tile)
    detail.box(x + 0.23, y + 1.24, 1.16, 5.8, 0.12, 1.04, shell)
    for (const s of sides) {
      detail.box(x + s * 1.68, y + 3.41, 2.35, 0.04, 0.73, 0.04, shadow)
      lights.box(x + s * 1.68, y + 2.89, 2.35, 0.44, 0.32, 0.44, brass)
    }
    if (j === 0) {
      for (let k = -1; k <= 1; k++) {
        const seat = x + 1.39 * k
        detail.box(seat, 0.38, 2.28, 0.14, 0.76, 0.14, bronze)
        detail.box(seat, 0.78, 2.28, 0.56, 0.12, 0.56, wood)
      }
      continue
    }
    body.box(x, y + 0.49, 5.17, 7.95, 0.99, 0.12, 0x375661)
    lights.box(x, y + 1.04, 5.18, 7.9, 0.06, 0.11, brass)
    for (let i = 0; i < 8; i++) detail.box(x + i - 3.5, y + 0.52, 5.26, 0.052, 1.04, 0.062, bronze)
  }
  // Fațade și instalații vizibile din spate și la survol.
  body.box(x, height + 0.29, -6.14, 8, 0.62, 0.25, wood)
  body.box(x, height + 0.26, 5.3, 8, 0.58, 0.21, bronze)
  for (const s of sides) {
    body.box(x + s * 1.89, 2.64, -6.16, 2.38, 2.53, 0.16, shadow)
    lights.panel(x + s * 1.89, 2.64, -6.27, 1.99, 2.07, 0xffba70)
    detail.box(x + s * 1.89, 2.64, -6.34, 0.064, 2.31, 0.14, tile)
  }
  if (alternate) {
    body.box(x, height + 0.52, -3.5, 2.73, 1.05, 2.14, 0x7d8f8c)
    for (let i = 0; i < 7; i++) detail.box(x + 0.33 * i - 1, height + 1.07, -3.5, 0.13, 0.068, 1.67, shadow)
  } else {
    body.box(x, height + 0.43, 1.72, 4.94, 0.92, 2.21, tile)
    body.box(x, height + 1, 1.72, 5.28, 0.24, 2.48, shell)
    lights.box(x, height + 1.12, 3.03, 4.74, 0.08, 0.085, brass)
  }
}

// Trunchi conic înclinat, nervuri arcuite și foliole decupate în profil.
function palmGeometry(close) {
  const leaves = new Batch()
  const point = (t,i) => {
    const r = 0.28 - 0.105 * t, a = i * Math.PI / 3
    return [0.62 * t * t + r * Math.cos(a), t * 9.1, r * Math.sin(a)]
  }
  const rings = close ? 13 : 3
  for (let i = 0; i < rings; i++) {
    const t = i / rings, u = (i + 1) / rings
    for (let j = 0; j < 6; j++) {
      leaves.face([point(t,j), point(u,j), point(u,j + 1), point(t,j + 1)], i % 2 ? 0x856350 : 0xa28466)
    }
  }
  for (let i = 0; i < 13; i++) {
    const a = i * 2.39996, tier = i % 3
    const c = Math.cos(a), s = Math.sin(a)
    const frond = (t, lateral = 0) => {
      const reach = (3.45 - tier * 0.59) * t
      const up = 9.05 + (2.9 + tier * 1.45) * t - 4.4 * t * t
      return [0.62 + reach * c - lateral * s, up - Math.abs(lateral) * 0.51, reach * s + lateral * c]
    }
    const segments = close ? 6 : 3, colors = [0x205444, 0x397251, 0x699248]
    for (let k = 0; k < segments; k++) {
      const t = k / segments, u = (k + 1) / segments
      const breadth = p => 0.07 + 0.51 * Math.sin(Math.PI * p)
      for (const side of sides) {
        const start = close ? t + 0.069 : t
        leaves.face([frond(t), frond(u), frond(u + 0.018, side * breadth(u)), frond(start, side * breadth(t))],
          colors[tier])
      }
    }
  }
  return leaves.geometry()
}

export const palmModels = () => [palmGeometry(true), palmGeometry(false)]

export function buildGallery(b, group, materials, models, rng, {bays, levels, portal, accent}) {
  const matrices = []
  const length = bays * 8
  const attachPalm = x => {
    const z = portal ? 8.05 : 9.04, scale = 0.82 + rng() * 0.37
    const rot = new T.Quaternion().setFromAxisAngle(new T.Vector3(0,1,0), rng() * Math.PI * 2)
    matrices.push(new T.Matrix4().compose(new T.Vector3(x,0,z), rot, new T.Vector3(scale,scale,scale)))
    b.body.box(x, 0.39, z, 2.32, 0.78, 2.32, tile)
    b.body.box(x, 0.77, z, 2.49, 0.18, 2.49, shell)
    b.body.box(x, 0.87, z, 2.19, 0.037, 2.19, shadow)
    b.lights.box(x, 0.63, z, 2.4, 0.07, 2.4, accent)
    b.shade.floor(x, 0.014, z, 6.4, 6.4, 0xffffff, 6.4)
    b.wash.floor(x, 0.022, z, 7, 7, accent, 7)
  }
  for (let i = 0; i < bays; i++) {
    const x = (i + 0.5) * 8 - length / 2
    if (portal && Math.abs(x) < 8) continue
    bay(b, x, levels, accent, i % 2, rng)
    if (i % 2) attachPalm(x)
    else canopy(b, x, 3.04, 9.04, i % 4 ? tile : 0xd96e49)
    b.shade.floor(x, 0.011, 0, 15, 17, 0xffffff, [15,17])
  }
  for (const end of (portal ? [-length/2, -8, 8, length/2] : [-length/2, length/2])) {
    b.body.box(end, 2.05 * levels, -0.48, 0.39, 4.1 * levels, 11.72, tile)
    b.body.box(end, 4.1 * levels + 0.27, -0.48, 0.42, 0.55, 11.89, shell)
    const outer = end + Math.sign(end) * (Math.abs(end) === 8 ? -0.25 : 0.25)
    for (let j = 0; j < levels; j++) {
      const y = 4.1 * j
      b.lights.box(outer, y + 1.98, 0.9, 0.064, 2.83, 7.72, 0xf2ab79)
      for (let k = -3; k <= 5; k++) b.detail.box(outer, y + 1.96, k, 0.22, 3.85, 0.18, wood)
    }
  }
  if (portal) {
    b.body.box(0, 6.27, 0, 17, 1.81, 4, tile)
    for (const s of sides) {
      b.body.box(s * 8.31, 3.5, 0, 1.36, 7, 4.06, shell)
      b.lights.box(0, 6.19, s * 2.09, 16, 0.17, 0.16, brass)
    }
    for (let i = -10; i <= 10; i++) b.body.box(i * 0.69, 7.37, 0, 0.26, 0.54, 4.52, bronze)
  }
  return models.map((g, i) => instances(group, i ? 'Palmieri în depărtare' : 'Palmieri', g, materials.surface, matrices))
}
