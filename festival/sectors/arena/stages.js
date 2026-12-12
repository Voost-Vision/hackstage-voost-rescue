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
  if (!large) {
    title(lights, 'MAREE', 1.13, tint, 12.73, -1.45)
    return
  }
  title(lights, 'ARENA', 1.23, tint, 0.51, 0.089)
  body.box(0, deck + 0.57, -1.72, 6.5, 1.14, 1.31, black)
  lights.box(0, deck + 1.02, -1.035, 6.52, 0.08, 0.06, tint)
  for (let i = -3; i <= 3; i++) {
    detail.box(i * 0.77, deck + 1.22, -1.71, 0.7, 0.18, 0.58, steel)
    detail.box(i * 0.77, deck + 1.34, -1.71, 0.48, 0.06, 0.36, dark)
  }
}

// Trei benzi cu capătul dinspre disc întors în adâncime.
// UV-ul continuă peste muchie. Rândul de jos se întinde cel mai mult.
function wing(b, video, side, row) {
  const bottom = 2.6 + row * 5.85, top = bottom + 4.26
  const end = 47.8 - row * 6.7, z = -0.5 - row * 0.62
  const path = [[16.75, z - 5.7], [20.4, z], [end, z]]
  for (let i = 1; i < path.length; i++) {
    const [x0, z0] = path[i - 1], [x1, z1] = path[i]
    const corners = [[x0,bottom,z0], [x1,bottom,z1], [x1,top,z1], [x0,top,z0]]
    if (side < 0) corners.reverse()
    const face = dz => corners.map(([x,y,d]) => [side * x, y, d + dz])
    b.body.prism(face(-0.88), face(0), dark)
    video.face(face(0.06), 0xffffff, corners.flatMap(([x,y]) => [x / 32, y / 22]))
    b.lights.bar([side * x0, top, z0 + 0.1], [side * x1, top, z1 + 0.1], 0.09, ice)
  }
  for (let x = 20.95; x < end; x += 2.32) {
    b.body.box(side * x, top + 0.35, z - 0.42, 0.72, 0.7, 0.78, dark)
    b.lights.panel(side * x, top + 0.35, z, 0.43, 0.38, row % 2 ? ice : amber)
  }
  // Suport ajurat, vizibil între rânduri și din spate.
  for (let x = 20.7; x < end; x += 4.4) {
    b.body.box(side * x, (2.45 + top) / 2, z - 0.99, 0.24, top - 2.45, 0.24, steel)
    b.detail.bar([side * x, Math.max(2.45, bottom - 1.6), z - 1.2], [side * Math.min(x + 3.6, end), top, z - 1.2], 0.13, steel)
    if (!row) b.body.bar([side * x, 2.45, -9], [side * x, 6.5, z - 1.1], 0.28, steel)
  }
}

function arenaStage(b, group, materials) {
  const disk = new Batch(), video = new Batch()
  const cy = 19, radius = 14.45
  for (const s of sides) {
    for (let i = 0; i < 3; i++) wing(b, video, s, i)
    tower(b, s * 27.4, -4.1, 26.4, violet)
    b.body.box(s * 27.4, 26.3, -1.72, 5.2, 0.62, 6.1, steel)
    b.lights.box(s * 27.4, 26.32, 1.36, 5.2, 0.14, 0.08, ice)
    hangArray(b, s * 27.4, 24.3, 0.33, 13, 1.26)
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

export function roofHeight(x) {
  return 14.42 + 3.87 * (1 - (x / 10.2) ** 2)
}

function centralStage(b, group, materials) {
  const screen = new Batch()
  const panel = (x, y, z, w, h) => {
    b.body.box(x, y, z - 0.49, w + 0.12, h + 0.12, 0.92, dark)
    const scale = Math.max(14, y + h / 2 - 1.95)
    const u = 0.5 + x / 43, v = (y - 1.95) / scale
    const a = w / 86, c = h / (scale * 2)
    screen.panel(x, y, z, w, h, 0xffffff, [u-a,v-c, u+a,v-c, u+a,v+c, u-a,v+c])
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
    panel(s * 16.9, 4.27, -2.05, 8.86, 4.36)
    for (const [x, bottom, top, z] of [[11, 2, 21, -1.45], [19, 8.15, 17.45, -3.2]]) {
      tower(b, s * x, z - 1.93, top, amber)
      panel(s * x, (bottom + top) / 2, z, 1.46, top - bottom)
      for (let y = bottom; y <= top; y += 1.48) {
        for (const edge of sides) b.lights.panel(s * x + edge * 0.94, y, z + 0.04, 0.23, 0.23, amber)
      }
      b.body.bar([s * x, top - 0.5, z - 2], [s * x, 1.94, -12], 0.31, steel)
    }
    b.body.box(s * 13.4, 15.1, -2.6, 4.8, 0.47, 5.6, dark)
    hangArray(b, s * 14.1, 13.1, -0.47, 10, 0.86)
    for (let j = 0; j < 8; j++) {
      const x = s * (12.6 + j * 1.36)
      b.body.box(x, 6.81, -2.4, 0.56, 0.58, 0.61, dark)
      b.lights.panel(x, 6.81, -2.06, 0.3, 0.3, coral)
    }
  }

  // Acoperiș boltit cu fronton luminos, grinzi transversale și rampă de lumini.
  b.body.box(0, 13.3, -2.1, 21, 2.1, 1.1, dark)
  for (let i = -9; i <= 9; i++) {
    b.body.box(i, 11.92, -2.08, 0.58, 0.68, 0.76, steel)
    b.lights.panel(i, 11.92, -1.67, 0.35, 0.35, i % 2 ? amber : coral)
  }
  const end = j => {
    const x = (j - 12) * 0.85
    return [x, roofHeight(x)]
  }
  for (let i = 0; i < 24; i++) {
    const [l, yl] = end(i), [r, yr] = end(i + 1)
    b.body.face([[l,yl,-2], [r,yr,-2], [r,yr,-16], [l,yl,-16]], 0x384554)
    b.body.face([[l,13,-16], [r,13,-16], [r,yr,-16], [l,yl,-16]], dark)
    const points = [[l,14.35], [r,14.35], [r,yr], [l,yl]]
    screen.face(points.map(([x,y]) => [x,y,-2]), 0xffffff,
      points.flatMap(([x,y]) => [0.5 + x / 34, 0.34 + (y - 14.35) / 10]))
    b.body.bar([l,yl,-2], [r,yr,-2], 0.29, steel)
    b.body.bar([l,yl+0.52,-2], [r,yr+0.52,-2], 0.13, steel)
    b.detail.bar([l,yl,-2], [r,yr+0.52,-2], 0.075, steel)
    b.detail.bar([l,yl,-2], [l,yl,-16], 0.1, steel)
    b.lights.panel(l, yl, -1.81, 0.17, 0.17, amber)
  }
  for (const s of sides) {
    b.body.face([[s * 10.2,13,-16], [s * 10.2,14.42,-16], [s * 10.2,14.42,-2], [s * 10.2,13,-2]], dark)
  }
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
