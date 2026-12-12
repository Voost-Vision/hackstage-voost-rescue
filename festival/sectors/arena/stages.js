import { Batch } from './geometry.js'

const tau = 2 * Math.PI
const steel = 0x45535e, dark = 0x121b25, black = 0x080f18
const ice = 0x8df8ff, violet = 0xab74ff, amber = 0xffc364, coral = 0xff594b
const sides = [-1, 1]

// Litere de volum originale pe parapet, în sistemul local al scenei.
const strokes = {
  A: [[[0,0],[0.5,1],[1,0]], [[0.22,0.42],[0.78,0.42]]],
  E: [[[1,0],[0,0],[0,1],[1,1]], [[0,0.53],[0.79,0.53]]],
  M: [[[0,0],[0,1],[0.5,0.43],[1,1],[1,0]]],
  N: [[[0,0],[0,1],[1,0],[1,1]]],
  R: [[[0,0],[0,1],[0.85,1],[1,0.85],[1,0.62],[0.85,0.47],[0,0.47]], [[0.48,0.47],[1,0]]]
}

function title(lights, word, size, tint, base, front) {
  for (let i = 0; i < word.length; i++) {
    const point = ([x,y]) => [(i * 1.42 + x - 0.5 - (word.length - 1) * 0.71) * size, base + y * size, front]
    for (const stroke of strokes[word[i]]) {
      for (let j = 1; j < stroke.length; j++) {
        lights.bar(point(stroke[j - 1]), point(stroke[j]), 0.092 * size, tint)
      }
    }
  }
}

function hangArray({body, detail}, x, y, z, count, size) {
  body.box(x, y + 0.95, z, 0.1, 2, 0.1, steel)
  for (let i = 0; i < count; i++) {
    const drop = y - i * size * 0.68, front = z + size * (i / count) ** 4
    body.box(x, drop, front, 1.65 * size, 0.64 * size, 1.04 * size, black)
    detail.box(x, drop, front + 0.53 * size, 1.48 * size, 0.46 * size, 0.05, 0x29323a)
    for (const s of sides) detail.box(x + s * 0.73 * size, drop, front + 0.58 * size, 0.07, 0.3, 0.05, steel)
  }
}

function tower({body, detail, lights}, x, z, top, tint) {
  body.box(x, 0.5 * top, z, 1.52, top, 1.24, dark)
  for (const s of sides) {
    body.box(x + s * 0.87, 0.5 * top, z + 0.86, 0.18, top, 0.18, steel)
    lights.box(x + s * 0.87, 0.5 * top, z + 1, 0.067, top, 0.07, tint)
  }
  for (let i = 0; i < Math.floor(top / 1.4); i++) {
    const dx = i % 2 ? 0.82 : -0.82
    detail.bar([x - dx, i * 1.4 + 0.05, z + 0.86], [x + dx, (i + 1) * 1.4, z + 0.86], 0.085, steel)
  }
}

// Muchia frontală a podiumului e z=0. Tot ce e în culise se află la z negativ.
function backstage(b, large) {
  const { body, detail, lights, wash, shade } = b
  const w = large ? 25 : 22, d = large ? 29 : 16, h = large ? 18 : 13
  const wall = large ? 19.35 : 7.25, depth = d - wall, center = -(d + wall) / 2
  const span = large ? 96 : 46, deck = large ? 2.45 : 1.9
  const tint = large ? ice : amber
  const pad = large ? [span + 14, d + 15] : [span + 2, d + 6]
  shade.floor(0, 0.012, -d / 2, ...pad, 0xffffff, pad)
  body.box(0, deck / 2, -d / 2, span, deck, d, dark)
  body.box(0, (h + deck) / 2, center, w, h - deck, depth, 0x253343)
  body.box(0, h + 0.24, center, w + 1.3, 0.49, depth + 0.16, steel)
  // Table fălțuite, cadrele din spate și două porți de încărcare.
  for (let x = -w / 2; x <= w / 2; x += 1.5) {
    detail.box(x, h + 0.55, center, 0.11, 0.14, depth + 0.16, 0x677780)
    body.box(x, h / 2, -d - 0.05, 0.17, h, 0.22, steel)
  }
  for (const s of sides) {
    body.box(s * w / 4, 2.5, -d - 0.22, 5, 5, 0.19, black)
    for (let i = 0; i < 15; i++) detail.box(s * w / 4, 0.25 + 0.31 * i, -d - 0.35, 4.7, 0.29, 0.051, steel)
    lights.box(s * w / 4, 5.36, -d - 0.37, 3.4, 0.12, 0.17, amber)
    for (let i = 0; i < 9; i++) {
      const rise = (9 - i) * deck / 9
      body.box(s * (0.5 * span - 2.1), rise / 2, i * 0.35 + 0.175, 3.1, rise, 0.35, steel)
    }
    const ramp = s * (0.5 * span - 3.6)
    detail.bar([ramp, deck + 1, 0], [ramp, 1.18, 3.12], 0.075, steel)
    for (const [y,z] of [[deck,0.16], [deck / 9,3]]) detail.box(ramp, y + 0.46, z, 0.07, 1.05, 0.07, steel)
  }
  for (const y of [deck - 0.13, 0.22]) lights.box(0, y, 0.036, span - 8, 0.08, 0.06, tint)
  for (let i = -4; i <= 4; i++) {
    const x = i * (span - 12) / 9 + (large ? 0 : Math.sign(i) * 1.47)
    wash.floor(x, 0.017, 3.3, 13, 16, i % 2 ? tint : large ? violet : coral, [13, 16])
    if (i === 0) continue
    for (const s of sides) {
      body.box(x + s * 0.72, 0.64, 0.65, 1.41, 1.27, 1.24, black)
      detail.box(x + s * 0.72, 0.64, 1.29, 1.22, 1.07, 0.055, 0x283039)
    }
  }
  if (!large) return
  title(lights, 'ARENA', 1.23, tint, 0.51, 0.089)
  body.box(0, deck + 0.57, -1.72, 6.5, 1.14, 1.31, black)
  lights.box(0, deck + 1.02, -1.035, 6.52, 0.08, 0.06, tint)
  for (let i = -3; i <= 3; i++) {
    detail.box(i * 0.77, deck + 1.22, -1.71, 0.7, 0.18, 0.58, steel)
    detail.box(i * 0.77, deck + 1.34, -1.71, 0.48, 0.06, 0.36, dark)
  }
}

// Dimensiuni locale rezultate din cele două vederi de lucru. Vezi CALIBRARE.md.
export const drum = { y: 14.8, z: -16.2, radius: 9.3, rx: 13.7, ry: 12.25, lip: -15 }
const rows = [
  {base: 2.60, height: 3.00, bend: 15.6, end: 47.8, z: -0.5},
  {base: 7.45, height: 2.70, bend: 15.5, end: 41.1, z: -3.36},
  {base: 11.2, height: 2.65, bend: 15.4, end: 31.7, z: -4.75}
]

// Cele două fețe împart aceeași desfășurată LED, măsurată pe lungimea benzii.
function wing(b, video, side, row) {
  const {base, height, bend, end, z} = rows[row]
  const top = base + height
  const fold = Math.hypot(bend - 13.8, 11.55)
  const path = [[13.8, z - 11.55, 0], [bend, z, fold], [end, z, fold + end - bend]]
  for (let i = 1; i < path.length; i++) {
    const [x0, z0, u0] = path[i - 1], [x1, z1, u1] = path[i]
    const corners = [[x0,base,z0,u0], [x1,base,z1,u1], [x1,top,z1,u1], [x0,top,z0,u0]]
    if (side < 0) corners.reverse()
    const face = dz => corners.map(([x,y,d]) => [side * x, y, d + dz])
    b.body.prism(face(-0.88), face(-0.06), dark)
    video.face(face(0), 0xffffff, corners.flatMap(([,y,,u]) => [u / 45, y / 88]))
    b.lights.bar([side * x0, top, z0 + 0.04], [side * x1, top, z1 + 0.04], 0.065, ice)
  }
  for (let x = bend + 0.55; x < end; x += 2.32) {
    b.body.box(side * x, top + 0.35, z - 0.42, 0.72, 0.7, 0.78, dark)
    b.lights.panel(side * x, top + 0.35, z, 0.43, 0.38, row % 2 ? ice : amber)
  }
  for (let x = bend + 0.3; x < end; x += 4.4) {
    b.body.box(side * x, (2.45 + top) / 2, z - 0.99, 0.24, top - 2.45, 0.24, steel)
    b.detail.bar([side * x, Math.max(2.45, base - 1.6), z - 1.2], [side * Math.min(x + 3.6, end), top, z - 1.2], 0.13, steel)
    if (!row) b.body.bar([side * x, 2.45, -9], [side * x, 5.4, z - 1.1], 0.28, steel)
  }
}

// Structura ajurată trece în fața rândurilor superioare. Grinda urcă spre exterior.
function arraySupport(b, side) {
  const point = (x, y, z) => [side * x, y, z]
  for (const z of [-2.9,-1.2]) {
    for (const x of [18.5,20]) b.body.box(side * x, 10.25, z, 0.12, 15.6, 0.12, steel)
    for (let i = 0; i < 10; i++) {
      const y = 5.8 + 1.2 * i
      b.detail.bar(point(18.5,y,z), point(20,y + 1.2,z), 0.073, steel)
      b.detail.bar(point(20,y,z), point(18.5,y + 1.2,z), 0.073, steel)
      b.body.bar(point(18.5,y,z), point(20,y,z), 0.095, steel)
    }
    b.body.bar(point(18.1,17.92,z), point(22.15,19.5,z), 0.31, steel)
    b.lights.bar(point(18.1,18.1,z), point(22.15,19.68,z), 0.1, 0xffdfa8)
  }
  b.body.box(side * 20.85, 18.06, -1.65, 1.1, 0.3, 3.15, dark)
  b.body.box(side * 20.85, 18.45, -1.2, 0.13, 0.76, 0.13, steel)
  hangArray(b, side * 20.85, 16.15, -0.56, 11, 1.05)
}

function arenaStage(b, group, materials) {
  const disk = new Batch(), video = new Batch(), rim = new Batch()
  const {y, z, radius, rx, ry, lip} = drum
  for (const side of sides) {
    for (let i = 0; i < rows.length; i++) wing(b, video, side, i)
    arraySupport(b, side)
    b.body.box(8.6 * side, 10.15, -19.35, 0.42, 15.4, 0.54, steel)
  }

  b.body.box(0, 3.04, -18.54, 8.5, 1.18, 2.4, dark)

  // Disc circular retras. Apoi muchie, jgheab de lămpi, obraji metalici și buza exterioară.
  const profile = [
    [radius,radius,z,0x211c28], [9.58,9.58,-16.03,0xa9744f],
    [9.81,9.81,-16.03,0xefe1c4], [10.55,10.55,-15.58,0xb48662],
    [10.78,10.78,-15.64,0x271f2b], [11.63,11.63,-15.64,0xd1ad74],
    [11.79,11.79,-15.42,0x7d523a], [12.26,12,-15.54,0xdec4a2],
    [rx,ry,lip,0x4d4647], [rx,ry,-19.2]
  ]
  const point = ([w,h,d], a) => [w * Math.cos(a), y + h * Math.sin(a), d]
  const uv = a => [0.5 + 0.5 * Math.cos(a), 0.5 + 0.5 * Math.sin(a)]
  for (let i = 0; i < 108; i++) {
    const a = i * tau / 108, c = (i + 1) * tau / 108
    disk.face([[0,y,z], point(profile[0], a), point(profile[0], c)], 0xffffff, [0.5,0.5, ...uv(a), ...uv(c)])
    for (let j = 1; j < profile.length; j++) {
      const inside = profile[j - 1], outside = profile[j]
      rim.face([point(inside,a), point(outside,a), point(outside,c), point(inside,c)], inside[3])
    }
    b.body.face([[0,y,-19.2], point(profile.at(-1), c), point(profile.at(-1), a)], dark)
    if (i % 6 === 0) {
      const seam = index => {
        const [x,h,d] = point(profile.at(index), a)
        return [x,h,d + 0.025]
      }
      b.detail.bar(seam(-3), seam(-2), 0.043, 0x865939)
    }
    if (i % 3) continue
    const [x, h] = point([11.18,11.18,0], a)
    b.body.box(x, h, -15.44, 0.61, 0.61, 0.43, black)
    b.lights.band(x, h, -15.21, 0.235, 0.16, 0, tau, 12, 0xffe6b3)
    const [px, py] = point(profile.at(-2), a)
    b.lights.panel(px, py, lip + 0.03, 0.18, 0.18, ice)
  }
  b.lights.band(0, y, -16.11, 9.4, 0.105, 0, tau, 108, ice)
  b.lights.band(0, y, -15.59, 10.85, 0.09, 0, tau, 108, 0xffcc88)
  disk.mount(group, 'Ecran circular', materials.disk)
  rim.mount(group, 'Coroană metalică', materials.rim)
  video.mount(group, 'Aripi în cascadă', materials.wings)
}

export const roof = {half: 8.5, base: 13.8, rise: 3.85, z: -4.45}

export function roofHeight(x) {
  return roof.base + roof.rise * Math.sqrt(Math.max(0, 1 - (x / roof.half) ** 2))
}

// Semicercul este vizibil în stânga. Perechea e o ipoteză de simetrie.
function sideArch(b, arch, side) {
  const x = side * 15.55
  const p = a => [x + 2.92 * Math.cos(a), 6.65 + 3.52 * Math.sin(a), -8]
  const uv = a => [0.5 + side * 0.28 + 0.15 * Math.cos(a), 0.65 + 0.33 * Math.sin(a)]
  for (let i = 0; i < 20; i++) {
    const a = i * Math.PI / 20, c = (i + 1) * Math.PI / 20
    arch.face([[x,6.65,-8], p(a), p(c)], 0xffffff, [0.5 + side * 0.28,0.65, ...uv(a), ...uv(c)])
    b.body.bar(p(a), p(c), 0.16, steel)
  }
  b.body.box(x, 6.54, -8, 6.04, 0.2, 0.48, black)
  for (const dx of [-2.4,2.4]) b.body.box(x + dx, 4.2, -8, 0.18, 4.6, 0.33, steel)
}

function centralRoof(b, screen) {
  // Grindă antracit cu medalion central și două rânduri de proiectoare.
  const {base, half, z} = roof
  b.body.box(0, 12.5, z, 21, 2.5, 1.1, dark)
  for (let i = -8; i <= 8; i++) {
    if (Math.abs(i) < 2) continue
    const x = i * 1.12
    b.detail.bar([x - 0.63,11.31,z + 0.58], [x + 0.63,13.69,z + 0.58], 0.28, 0x455263, 0.04)
  }
  b.body.band(0, 12.48, z + 0.65, 1.52, 0.42, 0, tau, 48, steel)
  b.lights.band(0, 12.48, z + 0.67, 1.31, 0.09, 0, tau, 48, coral)
  title(b.lights, 'MAREE', 0.32, 0xffe6c6, 12.32, z + 0.71)
  for (let i = -9; i <= 9; i++) {
    b.body.box(i, 10.91, z, 0.58, 0.68, 0.76, steel)
    b.lights.panel(i, 10.91, z + 0.41, 0.35, 0.35, i % 2 ? amber : coral)
    if (Math.abs(i) >= 2) b.lights.panel(i, 13.52, z + 0.61, 0.22, 0.22, ice)
  }
  const end = j => {
    const x = -half * Math.cos(j * Math.PI / 32)
    return [x, roofHeight(x)]
  }
  for (let i = 0; i < 32; i++) {
    const [l, yl] = end(i), [r, yr] = end(i + 1)
    b.body.face([[l,yl,z], [r,yr,z], [r,yr,-16], [l,yl,-16]], 0x384554)
    b.body.face([[l,13,-16], [r,13,-16], [r,yr,-16], [l,yl,-16]], dark)
    const points = [[l,base - 0.06], [r,base - 0.06], [r,yr], [l,yl]]
    screen.face(points.map(([x,y]) => [x,y,z]), 0xffffff,
      points.flatMap(([x,y]) => [0.5 + x / 26, 0.66 + (y - base) * 0.084]))
    b.body.bar([l,yl,z], [r,yr,z], 0.2, steel)
    b.body.bar([l,yl+0.52,z], [r,yr+0.52,z], 0.13, steel)
    b.detail.bar([l,yl,z], [r,yr+0.52,z], 0.075, steel)
    b.detail.bar([l,yl,z], [l,yl,-16], 0.1, steel)
    b.lights.panel(l, yl, z + 0.13, 0.17, 0.17, 0xffefcf)
  }
  for (const s of sides) {
    b.body.face([[s * half,13,-16], [s * half,base,-16], [s * half,base,z], [s * half,13,z]], dark)
  }
}

function centralStage(b, group, materials) {
  const screen = new Batch(), arch = new Batch()
  const panel = (x, y, z, w, h) => {
    b.body.box(x, y, z - 0.49, w + 0.12, h + 0.12, 0.92, dark)
    const u = 0.5 + x / 48, a = w / 96
    const [v0, v1] = Math.abs(x) < 10 ? [0.01,0.41] : h < 5 ? [0.505,0.616] : [0.65,0.98]
    screen.panel(x, y, z, w, h, 0xffffff, [u-a,v0, u+a,v0, u+a,v1, u-a,v1])
  }
  // Golul central lasă loc între ecranul de fundal și portalul din avanscenă.
  panel(0, 7.07, -7.08, 12.2, 10.1)
  for (const s of sides) {
    // Monitoare înclinate, cu fața spre interpreți.
    for (const x of [3.2, 5.3, 7.4]) {
      const profile = u => [[u,1.9,-1.25], [u,2.44,-0.78], [u,2.44,-0.4], [u,1.9,-0.4]]
      b.body.prism(profile(s * x - 0.56), profile(s * x + 0.56), black)
      b.detail.bar([s * x - 0.49,2.19,-1.04], [s * x + 0.49,2.19,-1.04], 0.12, steel)
    }
    for (let i = 0; i < 3; i++) panel(s * (6.84 + i * 1.25), 7.07, -6.5 + i * 1.28, 0.83, 10.1)
    panel(s * 18.55, 3.9, -4, 8.35, 3.7)
    for (const [x, bottom, top, z, width] of [[11, 2, 20.2, -1.45, 1.58], [20.8, 7.7, 16.5, -6.4, 1.35]]) {
      tower(b, s * x, z - 1.93, top, 0x9ca5c6)
      panel(s * x, (bottom + top) / 2, z, width, top - bottom)
      for (let y = bottom; y <= top + 0.5; y += 1.85) {
        for (const edge of sides) b.lights.panel(s * x + edge * 1.04, y, z + 0.04, 0.23, 0.23, 0xf3eeff)
      }
      b.body.box(s * x, top + 0.28, z - 0.58, 2.33, 0.31, 0.95, black)
      b.lights.panel(s * x, top + 0.28, z - 0.08, 0.32, 0.26, ice)
      b.body.bar([s * x, top - 0.5, z - 2], [s * x, 1.94, -12], 0.31, steel)
    }
    b.body.box(s * 12.35, 13.4, -3.4, 3.45, 0.47, 1.16, dark)
    b.body.box(s * 13.5, 13.4, -1.65, 1.24, 0.45, 3.5, dark)
    hangArray(b, s * 13.5, 11.4, -0.47, 10, 0.78)
    for (let j = 0; j < 8; j++) {
      const x = s * (14.7 + j * 1.09)
      b.body.box(x, 6.1, -4.36, 0.56, 0.58, 0.61, dark)
      b.lights.panel(x, 6.1, -4.02, 0.3, 0.3, 0xffeac5)
    }
    sideArch(b, arch, s)
  }
  centralRoof(b, screen)
  arch.mount(group, 'Semicercuri laterale', materials.sun)
  // Scara axială coboară către platforma scurtă, între cele două bariere.
  for (let i = 0; i < 5; i++) {
    const h = 1.9 - (i + 1) * 0.18
    b.body.box(0, h / 2, 0.2 + i * 0.4, 4.8, h, 0.4, steel)
    b.lights.box(0, h - 0.06, 0.41 + i * 0.4, 4.72, 0.045, 0.02, amber)
  }
  b.body.box(0, 0.41, 3.48, 4.8, 0.82, 2.96, dark)
  for (const s of sides) {
    for (let i = 0; i < 3; i++) {
      b.body.box(s * 2.12, 0.96, 2.45 + i, 0.48, 0.28, 0.36, black)
      b.lights.panel(s * 2.12, 0.96, 2.65 + i, 0.35, 0.18, amber)
    }
  }
  screen.mount(group, 'Fâșii de apus', materials.sun)
}

export function buildStage(b, group, materials, large) {
  backstage(b, large)
  if (large) arenaStage(b, group, materials)
  else centralStage(b, group, materials)
}

// Bariera modulară a festivalului poate fi scoasă integral pentru programul parcului.
export function festivalRail(group, material, large) {
  const b = new Batch()
  const n = large ? 10 : 4
  const depth = large ? 7.8 : 5.6
  for (const s of sides) {
    for (let i = 0; i < n; i++) {
      const x = s * (4.6 + i * 4)
      b.box(x, 0.52, depth, 3.93, 0.72, 0.071, 0x263e48)
      b.box(x, 1.07, depth, 3.98, 0.084, 0.12, 0x9ea199)
      b.box(x, 0.21, depth + 0.061, 3.93, 0.052, 0.046, 0xadb4ab)
      for (const side of sides) {
        const leg = x + side * 1.91
        b.box(leg, 0.55, depth, 0.09, 1.1, 0.15, steel)
        b.bar([leg,0.07,depth - 0.81], [leg,0.85,depth], 0.076, steel)
        b.box(leg, 0.048, depth - 0.16, 0.16, 0.09, 1.42, steel)
      }
    }
  }
  return b.mount(group, 'Barieră modulară de festival', material)
}
