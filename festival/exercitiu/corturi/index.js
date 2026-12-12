import * as T from 'three'

const ink = 0x182b40, steel = 0x849ca9, ivory = 0xf3f6ed
const sides = [-1, 1]

// Un singur set de triunghiuri pe material. Culorile sunt liniare în buffer.
class Batch {
  positions = []
  colors = []

  triangle(color, a, b, c) {
    this.positions.push(...a, ...b, ...c)
    const { r, g, b: blue } = new T.Color(color)
    this.colors.push(r, g, blue, r, g, blue, r, g, blue)
  }

  quad(color, a, b, c, d) {
    this.triangle(color, a, b, c)
    this.triangle(color, a, c, d)
  }

  solid(color, geometry, x, y, z) {
    const { position } = geometry.attributes
    for (const i of geometry.index.array) {
      this.positions.push(position.getX(i) + x, position.getY(i) + y, position.getZ(i) + z)
    }
    const { r, g, b } = new T.Color(color)
    for (let i = 0; i < geometry.index.count; i++) this.colors.push(r, g, b)
  }

  box(color, x, y, z, width, height, depth, roll = 0) {
    this.solid(color, new T.BoxGeometry(width, height, depth).rotateZ(roll), x, y, z)
  }

  mesh(root, name, material) {
    const geometry = new T.BufferGeometry()
    geometry.setAttribute('position', new T.Float32BufferAttribute(this.positions, 3))
    geometry.setAttribute('color', new T.Float32BufferAttribute(this.colors, 3))
    geometry.computeVertexNormals()
    const mesh = new T.Mesh(geometry, material)
    mesh.name = name
    mesh.matrixAutoUpdate = false
    root.add(mesh)
    return mesh
  }
}

// Desen în coordonate locale, aplicat și pe pânza înclinată.
function symbol(batch, medical, point) {
  if (medical) {
    for (const [left, bottom, right, top] of [
      [-.16, -.5, .16, .5], [-.5, -.16, -.16, .16], [.16, -.16, .5, .16]
    ]) {
      batch.quad(0xffffff, point(left, bottom), point(right, bottom), point(right, top), point(left, top))
    }
  } else {
    const rim = [[0, .51], [-.46, .35], [-.4, -.16], [0, -.54], [.4, -.16], [.46, .35]]
    for (let i = 0; i < rim.length; i++) {
      const [x, y] = rim[i], [u, v] = rim[(i + 1) % rim.length]
      batch.quad(0xffffff, point(x, y), point(u, v), point(u * .63, v * .63), point(x * .63, y * .63))
    }
  }
}

function canopy(cloth, print, trim, medical, accent, dark) {
  // Pânză întinsă sub simbol, cu pliuri laterale și tiv ondulat.
  const folds = [-1, -.96, -.8, -.65, -.55, 0, .55, .65, .8, .96, 1]
  const pale = medical ? 0xbaf5e9 : 0xc3d6ff
  for (const front of [true, false]) for (const side of sides) {
    const map = (x, y, z) => front ? [x * side, y, z * side] : [z * side, y, -x * side]
    const half = front ? 2.85 : 2.25
    const edge = front ? 2.25 : 2.85
    function panel(u, t) {
      const crease = Math.abs(u) === .8 ? .095 : 0
      return map(u * (half - 2 * t), 2.75 + 1.16 * t - crease * (1 - t), edge - 2 * t)
    }
    for (let i = 1; i < folds.length; i++) {
      const a = folds[i - 1], b = folds[i]
      const outer = Math.abs(a + b) / 2
      const color = outer > .96 ? pale : outer > .8 ? dark : outer > .65 ? ivory : accent
      cloth.quad(color, panel(a, 0), panel(b, 0), panel(b, 1), panel(a, 1))
      const hem = (u, rise) => map(half * u, 2.39 + rise + .035 * Math.cos(4 * Math.PI * u), edge)
      cloth.quad(dark, hem(a, 0), hem(b, 0), panel(b, 0), panel(a, 0))
      trim.quad(pale, hem(a, -.035), hem(b, -.035), hem(b, 0), hem(a, 0))
    }
    if (front) {
      symbol(print, medical, (x, y) => map(x * 1.55, 3.33 + .899 * y + .014, 1.25 - 1.55 * y))
    }
  }
}

function platform(frame, lights, accent, dark) {
  frame.box(ink, 0, .0625, 0, 5.54, .125, 4.75)
  for (let i = -7; i <= 7; i++) {
    frame.box(i % 2 ? 0x465b68 : 0x506675, i * .365, .1525, 0, .355, .055, 4.64)
  }
  frame.box(steel, 0, .17, 2.334, 5.5, .025, .04)
  frame.box(dark, 0, 1.38, -1.96, 4.96, 2.4, .04)
  frame.box(ivory, 0, 1.52, -1.93, 4.9, 1.76, .03)
  for (const x of sides) {
    frame.box(ink, 0, 2.54, x * 1.96, 4.98, .115, .14)
    frame.box(dark, x * 2.49, 1.38, -1.14, .04, 2.4, 1.65)
    frame.box(accent, x * 2.49, .5, .8, .045, .64, 2.26)
    frame.box(ivory, x * 2.49, .86, .8, .06, .08, 2.26)
    for (const z of sides) lights.box(accent, x * 1.94, .09, z * 2.376, 1.28, .045, .032)
    lights.box(0xffedc4, x * 1.6, 2.46, 1.9, 1.48, .055, .085)
    for (const z of sides) {
      const px = x * 2.49, pz = z * 1.96
      frame.box(ink, px, .23, pz, .25, .1, .25)
      frame.solid(steel, new T.CylinderGeometry(.052, .063, 2.46, 8), px, 1.51, pz)
      frame.box(ink, px, 2.41, pz, .16, .21, .16)
      frame.box(steel, px - x * .25, 2.27, pz, .065, .76, .065, -x * .79)
    }
  }
}

function equipment(frame, print, lights, medical, accent, dark) {
  // Tejghea cu panou frontal.
  frame.box(ink, 1.35, .63, 1.18, 1.62, .9, .74)
  frame.box(accent, 1.35, .68, 1.56, 1.52, .72, .04)
  frame.box(ivory, 1.35, 1.12, 1.18, 1.78, .08, .86)
  symbol(print, medical, (x, y) => [1.35 + .52 * x, .68 + .52 * y, 1.59])
  if (medical) {
    // Pat pliabil cu tălpi încrucișate, pernă și pătură.
    for (const z of [-.88, .75]) for (const sign of sides) {
      frame.box(steel, -1.32, .48, z, .065, 1, .065, sign * .96)
    }
    frame.box(ink, -1.32, .78, -.06, 1.08, .09, 2.22)
    frame.box(ivory, -1.32, .91, -.06, 1, .17, 2.14)
    frame.box(0xd0e9ee, -1.32, 1.07, -.84, .82, .15, .41)
    frame.box(accent, -1.32, 1.02, .58, 1.02, .06, .58)
    frame.box(dark, -1.32, 1.06, .8, 1.03, .025, .07)
    frame.box(dark, 1.45, 1.37, 1.17, .68, .42, .32)
    frame.box(steel, 1.45, 1.61, 1.17, .28, .06, .08)
    symbol(print, true, (x, y) => [1.45 + .28 * x, 1.37 + .28 * y, 1.34])
  } else {
    // Stație de comunicații cu două ecrane și cutii de transport.
    for (const x of [-1.76, -.87]) {
      frame.box(ink, x, .64, -.75, .81, .92, .98)
      for (const y of [.44, .9]) {
        frame.box(steel, x, y, -.24, .79, .41, .05)
        frame.box(ink, x, y, -.2, .28, .08, .04)
      }
      frame.box(ink, x, 1.29, -.74, .1, .4, .1)
      frame.box(ink, x, 1.63, -.74, .84, .51, .08)
      lights.box(0x84dcff, x, 1.63, -.69, .76, .43, .025)
      for (let i = 0; i < 3; i++) frame.box(dark, x - .1, 1.72 - i * .083, -.67, .42 - .1 * i, .03, .02)
    }
    for (const x of [1, 1.34]) {
      frame.box(ink, x, 1.36, 1.23, .23, .4, .17)
      frame.box(ink, x - .06, 1.71, 1.23, .035, .31, .035)
      lights.box(accent, x, 1.42, 1.32, .15, .075, .02)
    }
  }
}

export function createTent(kind) {
  if (kind !== 'medical' && kind !== 'security') throw new RangeError('Tip de cort necunoscut')
  const medical = kind === 'medical'
  const accent = medical ? 0x18ceb4 : 0x548aff
  const dark = medical ? 0x08776f : 0x294fa4
  const root = new T.Group()
  root.name = medical ? 'Cort medical' : 'Cort de securitate'
  const frame = new Batch(), cloth = new Batch(), print = new Batch(), lights = new Batch()
  const on = new Batch(), off = new Batch()
  platform(frame, lights, accent, dark)
  canopy(cloth, print, lights, medical, accent, dark)
  equipment(frame, print, lights, medical, accent, dark)

  // Caseta de pe coamă se citește și de sus, și din față.
  frame.box(ink, 0, 3.975, 0, 1.7, .15, .5)
  frame.box(ink, 0, 4.075, 0, 1.14, .09, .78)
  on.solid(0x78ffcb, new T.CylinderGeometry(.305, .305, .05, 24), 0, 4.145, 0)
  off.box(0xffbc68, 0, 4.145, 0, .74, .05, .16)
  for (const side of sides) {
    frame.box(ink, 0, 2.55, side * 2.27, .94, .42, .065)
    on.solid(0x78ffcb, new T.CylinderGeometry(.16, .16, .035, 20).rotateX(Math.PI / 2), 0, 2.55, side * 2.316)
    off.box(0xffbc68, 0, 2.55, side * 2.316, .57, .1, .035)
  }

  const matte = () => new T.MeshLambertMaterial({ vertexColors: true, emissive: 0xffffff })
  const unlit = () => new T.MeshBasicMaterial({ vertexColors: true, toneMapped: false })
  const structure = frame.mesh(root, 'Structură și dotări', matte())
  const roof = cloth.mesh(root, 'Pânză', matte())
  roof.material.side = T.DoubleSide
  roof.material.emissive.set(accent)
  structure.material.emissive.set(0xa3bdc9)
  print.mesh(root, 'Însemne', unlit())
  const lamps = lights.mesh(root, 'Iluminat', unlit())
  const activeSign = on.mesh(root, 'Activ', unlit())
  const idleSign = off.mesh(root, 'Oprit', unlit())

  let lastActive, lastNight
  function update(active, night) {
    if (active === lastActive && night === lastNight) return
    lastActive = active
    lastNight = night
    activeSign.visible = active
    idleSign.visible = !active
    lamps.material.color.setScalar(active ? .75 + night * .55 : .32 - night * .26)
    roof.material.emissiveIntensity = .012 + night * (active ? .08 : .005)
    structure.material.emissiveIntensity = .008 + night * (active ? .035 : 0)
  }
  update(false, 0)
  return { root, update }
}
