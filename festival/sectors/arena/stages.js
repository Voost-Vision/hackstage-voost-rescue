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

function title(lights, word, size, tint) {
  for (let i = 0; i < word.length; i++) {
    const point = ([x,y]) => [(i * 1.42 + x - 0.5 - (word.length - 1) * 0.71) * size, 0.51 + y * size, 0.089]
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
  const w = large ? 36 : 22, d = large ? 29 : 16, h = large ? 22 : 13
  const span = large ? 96 : 46, deck = large ? 2.45 : 1.9
  const tint = large ? ice : amber
  const pad = large ? [span + 14, d + 15] : [span + 2, d + 6]
  shade.floor(0, 0.012, -d / 2, ...pad, 0xffffff, pad)
  body.box(0, deck / 2, -d / 2, span, deck, d, dark)
  body.box(0, (h + deck) / 2, -d / 2 - 3.6, w, h - deck, d - 7.3, 0x253343)
  body.box(0, h + 0.24, -d / 2 - 3.6, w + 1.3, 0.49, d - 6, steel)
  // Table fălțuite, cadrele din spate și două porți de încărcare.
  for (let x = -w / 2; x <= w / 2; x += 1.5) {
    detail.box(x, h + 0.55, -d / 2 - 3.6, 0.11, 0.14, d - 6, 0x677780)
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
  body.box(0, deck + 0.57, -1.72, 6.5, 1.14, 1.31, black)
  lights.box(0, deck + 1.02, -1.035, 6.52, 0.08, 0.06, tint)
  for (let i = -3; i <= 3; i++) {
    detail.box(i * 0.77, deck + 1.22, -1.71, 0.7, 0.18, 0.58, steel)
    detail.box(i * 0.77, deck + 1.34, -1.71, 0.48, 0.06, 0.36, dark)
  }
  title(lights, large ? 'ARENA' : 'MAREE', large ? 1.23 : 0.94, tint)
}

// Panouri în trepte. Geometria din spate susține fiecare ecran inclusiv la survol.
function wing(b, video, side, i) {
  const x = 12.6 + i * 6.1, z = -5.8 + i * 0.61
  const top = u => 10 + 3.09 * Math.sqrt(u - 11)
  const base = u => 3.1 + (u - 12) * 0.105
  const end = x + 5.88
  const polygon = [[x, base(x)], [end, base(end)], [end, top(end)], [x, top(x)]]
  if (side < 0) polygon.reverse()
  const at = depth => polygon.map(([u, v]) => [side * u, v, depth])
  b.body.prism(at(z - 1.15), at(z), dark)
  video.face(at(z + 0.05), 0xffffff, polygon.flatMap(([u, v]) => [u / 29, v / 23]))
  for (const [a,c] of [[0,1],[2,3]]) {
    b.lights.bar(at(z + 0.18)[a], at(z + 0.18)[c], 0.16, i % 2 ? ice : violet)
  }
  // Drapajul umple golul dintre fiecare panou și podium.
  const skirt = [[x, 2.45], [end, 2.45], [end, base(end)], [x, base(x)]]
  if (side < 0) skirt.reverse()
  b.body.face(skirt.map(([u, v]) => [side * u, v, z - 0.74]), 0x142235)
  for (let j = 0; j < 5; j++) {
    const u = x + 0.51 + j * 1.17
    b.detail.box(side * u, (base(u) + 2.45) / 2, z - 0.69, 0.17, base(u) - 2.45, 0.09, steel)
    b.lights.panel(side * u, 2.78, z - 0.56, 0.65, 0.22, j % 2 ? ice : amber)
  }
  const height = top(x) - 0.5
  for (const u of [x + 0.2, end - 0.2]) {
    b.body.box(side * u, (height + 2.45) / 2, z - 1.43, 0.34, height - 2.45, 0.34, steel)
  }
  b.body.bar([side * (x + 3), 2.45, z - 9], [side * (x + 3), height - 1, z - 1], 0.51, steel)
  for (let j = 0; j < 5; j++) {
    const u = x + 0.62 + j * 1.15
    b.detail.box(side * u, top(u) + 0.52, z - 0.45, 0.82, 0.95, 0.9, dark)
    b.lights.panel(side * u, top(u) + 0.52, z + 0.03, 0.45, 0.45, j % 2 ? ice : violet)
  }
}

function arenaStage(b, group, materials) {
  const disk = new Batch(), video = new Batch()
  const cy = 19, radius = 14.45
  for (const s of sides) {
    for (let i = 0; i < 6; i++) wing(b, video, s, i)
    tower(b, s * 49.9, -4.1, 31.3, violet)
    tower(b, s * 17.9, -1.8, 26.4, ice)
    for (const [x, y, size] of [[20, 25.9, 1.26], [47, 30.8, 1.51]]) {
      b.body.box(s * x, y, -1.98, 5.2, 0.62, 3.5, steel)
      hangArray(b, s * x, y - 2, -1.1, 13, size)
    }
  }
  // Tambur închis, două piste de LED-uri și câte un corp de iluminat pe fiecare dinte.
  const point = (r, a, z) => [r * Math.cos(a), cy + r * Math.sin(a), z]
  const uv = a => [0.5 + 0.5 * Math.cos(a), 0.5 + 0.5 * Math.sin(a)]
  for (let i = 0; i < 108; i++) {
    const a = i * tau / 108, c = (i + 1) * tau / 108
    disk.face([[0, cy, -2.96], point(radius, a, -2.96), point(radius, c, -2.96)], 0xffffff,
      [0.5, 0.5, ...uv(a), ...uv(c)])
    b.body.face([point(16.35, a, -3), point(16.35, a, -8), point(16.35, c, -8), point(16.35, c, -3)], steel)
    b.body.face([[0, cy, -8], point(16.35, c, -8), point(16.35, a, -8)], dark)
    b.lights.band(0, cy, -2.91, 15.6, 0.39, a, c - 0.013, 1, i % 3 ? violet : ice)
    const [x,y] = point(16.13, a, 0)
    b.detail.box(x, y, -2.67, 0.55, 0.54, 0.75, dark)
    b.lights.panel(x, y, -2.26, 0.27, 0.27, i % 4 ? ice : 0xffcd86)
  }
  b.body.band(0, cy, -3, 16.35, 2.1, 0, tau, 108, dark)
  b.lights.band(0, cy, -2.92, 14.66, 0.2, 0, tau, 108, ice)
  disk.mount(group, 'Ecran circular', materials.disk)
  video.mount(group, 'Aripi în cascadă', materials.wings)
}

function centralStage(b, group, materials) {
  const screen = new Batch()
  const panel = (x, y, z, w, h) => {
    b.body.box(x, y, z - 0.49, w + 0.12, h + 0.12, 0.92, dark)
    const u = 0.5 + x / 43, v = (y - 1.95) / 14
    const a = w / 86, c = h / 28
    screen.panel(x, y, z, w, h, 0xffffff, [u-a,v-c, u+a,v-c, u+a,v+c, u-a,v+c])
  }
  for (let i = -4; i <= 4; i++) panel(i * 2.26, 7.07, -4.46, 2.22, 10.1)
  for (const s of sides) {
    for (let i = 0; i < 4; i++) {
      const x = s * (11.85 + i * 2.87), z = -3.49 + 0.79 * i
      const top = [14.2, 17.7, 16, 13.1][i]
      const tint = i % 2 ? amber : coral
      panel(x, (top + 2.1) / 2, z, 2.56, top - 2.1)
      for (const edge of sides) b.lights.box(x + edge * 1.27, (top + 2) / 2, z + 0.11, 0.08, top - 2, 0.08, tint)
      b.body.bar([x, top - 0.41, z - 0.8], [x, 1.91, -10.5], 0.34, steel)
      for (let j = 0; j < 3; j++) {
        b.body.box(x, top + j * 0.49 + 0.28, z - 0.4, 2.51, 0.39, 0.73, dark)
        b.lights.panel(x, top + j * 0.49 + 0.28, z, 2.32, 0.26, tint)
      }
    }
    tower(b, s * 22.8, -2.05, 14.6, amber)
    b.body.box(s * 21.9, 14.45, -1.12, 3.18, 0.38, 3.6, dark)
    hangArray(b, s * 21.7, 12.5, 0.08, 11, 0.89)
  }
  // Un arc de răsărit, cu lamele radiale individuale și interior deschis.
  const cy = 9.9
  for (let i = 0; i < 46; i++) {
    const a = (i + 0.5) * Math.PI / 46
    const dot = (r,z) => [r * Math.cos(a), cy + r * Math.sin(a), z]
    const tip = 10.2 + 1.41 * Math.sin(3 * a) ** 2
    b.body.bar(dot(7.7, -3.93), dot(tip, -3.93), 0.58, dark, 0.8)
    b.lights.bar(dot(8, -3.46), dot(tip - 0.1, -3.46), 0.26, i % 3 ? coral : amber)
    b.detail.box(...dot(tip + 0.16, -3.93), 0.41, 0.53, 0.5, steel)
    b.lights.panel(...dot(tip + 0.16, -3.63), 0.25, 0.25, amber)
  }
  b.body.band(0, cy, -4.31, 8.29, 0.96, 0, Math.PI, 64, steel)
  b.lights.band(0, cy, -3.39, 7.91, 0.32, 0, Math.PI, 64, amber)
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
