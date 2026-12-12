import * as T from 'three'

export const TAU = 2 * Math.PI
export const sides = [-1, 1]
export const ink = 0x112534, teal = 0x126574, ivory = 0xe7d8b7, steel = 0x889da1
export const coral = 0xe84d4e, violet = 0x81479e, amber = 0xff9430, ice = 0x19dcff
export const warm = 0xffdc92

export function group(parent, name, x = 0, y = 0, z = 0) {
  const part = new T.Group()
  part.name = name
  part.position.set(x, y, z)
  parent.add(part)
  return part
}

export function radial(r, y, a) {
  return [r * Math.sin(a), y, r * Math.cos(a)]
}

// Bake rigid details sharing one finish into one indexed, vertex-coloured mesh.
// Each batch lives in the coordinates of the part that actually moves.
export class Batch {
  constructor() {
    this.vertices = []
    this.normals = []
    this.colors = []
    this.indices = []
    this.shapes = new Map()
  }

  add(shape, color, position, size, rotation = new T.Quaternion()) {
    const matrix = new T.Matrix4().compose(new T.Vector3(...position), rotation, new T.Vector3(...size))
    const normal = new T.Matrix3().getNormalMatrix(matrix)
    const v = new T.Vector3(), c = new T.Color(color)
    const base = this.vertices.length / 3
    const { position: p, normal: n } = shape.attributes
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i).applyMatrix4(matrix)
      this.vertices.push(v.x, v.y, v.z)
      v.fromBufferAttribute(n, i).applyNormalMatrix(normal)
      this.normals.push(v.x, v.y, v.z)
      this.colors.push(c.r, c.g, c.b)
    }
    for (const index of shape.index.array) this.indices.push(base + index)
  }

  shape(key, make) {
    if (!this.shapes.has(key)) this.shapes.set(key, make())
    return this.shapes.get(key)
  }

  box(c, x, y, z, w, h, d, yaw = 0) {
    const q = new T.Quaternion().setFromEuler(new T.Euler(0, yaw, 0))
    this.add(this.shape('box', () => new T.BoxGeometry()), c, [x, y, z], [w, h, d], q)
  }

  ball(c, x, y, z, rx, ry, rz, n = 8) {
    const sphere = this.shape('ball' + n, () => new T.SphereGeometry(1, n, Math.ceil(n / 2)))
    this.add(sphere, c, [x, y, z], [rx, ry, rz])
  }

  // Open struts bury their ends in the joints. Drums have end plates.
  pipe(c, a, b, radius, n = 5, end = radius, caps = false) {
    const axis = new T.Vector3(...b).sub(new T.Vector3(...a))
    const h = axis.length()
    const q = new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), axis.normalize())
    const shape = this.shape([n, end / radius, caps].join('/'),
      () => new T.CylinderGeometry(end / radius, 1, 1, n, 1, !caps))
    this.add(shape, c, a.map((v, i) => (v + b[i]) / 2), [radius, h, radius], q)
  }

  drum(c, x, y, z, r, h, n = 20, top = r) {
    this.pipe(c, [x, y - h / 2, z], [x, y + h / 2, z], r, n, top, true)
  }

  ring(c, x, y, z, inner, outer, n = 48) {
    const g = this.shape('ring/' + [n, inner / outer].join('/'), () => new T.RingGeometry(inner / outer, 1, n))
    this.add(g, c, [x, y, z], [outer, outer, 1], new T.Quaternion().setFromEuler(new T.Euler(-Math.PI / 2, 0, 0)))
  }

  face(c, x, y, z, w, h) {
    this.panel(c, [x-w/2,y-h/2,z], [x+w/2,y-h/2,z], [x+w/2,y+h/2,z], [x-w/2,y+h/2,z])
  }

  panel(c, a, b, d, e) {
    const v = new T.Vector3()
    T.Triangle.getNormal(new T.Vector3(...a), new T.Vector3(...b), new T.Vector3(...d), v)
    const tint = new T.Color(c)
    const i = this.vertices.length / 3
    this.vertices.push(...a, ...b, ...d, ...e)
    for (let j = 0; j < 4; j++) {
      this.normals.push(v.x, v.y, v.z)
      this.colors.push(tint.r, tint.g, tint.b)
    }
    this.indices.push(i, i + 1, i + 2, i, i + 2, i + 3)
  }

  geometry() {
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute(this.vertices, 3))
    g.setAttribute('normal', new T.Float32BufferAttribute(this.normals, 3))
    g.setAttribute('color', new T.Float32BufferAttribute(this.colors, 3))
    g.setIndex(this.indices)
    return g
  }

  mesh(parent, material, name, count = 0) {
    const g = this.geometry()
    const mesh = count ? new T.InstancedMesh(g, material, count) : new T.Mesh(g, material)
    mesh.name = name
    mesh.receiveShadow = !material.isMeshBasicMaterial
    parent.add(mesh)
    return mesh
  }
}

// Falloff cards for contact and reflected light, one draw per blend mode.
export class Pools {
  constructor() {
    this.tiles = new Batch()
    this.uv = []
  }

  add(c, x, z, w, d, y = 0.045) {
    const a = w / 2, b = d / 2
    this.tiles.panel(c, [x-a,y,z+b], [x+a,y,z+b], [x+a,y,z-b], [x-a,y,z-b])
    this.uv.push(0, 0, 1, 0, 1, 1, 0, 1)
  }

  halo(c, x, y, z, w, h = w) {
    this.tiles.face(c, x, y, z, w, h)
    this.uv.push(0, 0, 1, 0, 1, 1, 0, 1)
  }

  finish(parent, material) {
    const mesh = this.tiles.mesh(parent, material, material.blending === T.AdditiveBlending ? 'Reflexii și halouri' : 'Contact')
    mesh.geometry.setAttribute('uv', new T.Float32BufferAttribute(this.uv, 2))
    mesh.userData.noExport = true
    mesh.renderOrder = material.blending === T.AdditiveBlending ? 2 : 1
    return mesh
  }
}

export function texture(w, h, rgb) {
  const bytes = new Uint8Array(w * h * 4)
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const [r, g, b, a = 255] = rgb(x, y)
    bytes.set([r, g, b, a], (y * w + x) * 4)
  }
  const map = new T.DataTexture(bytes, w, h)
  map.colorSpace = T.SRGBColorSpace
  map.wrapS = map.wrapT = T.RepeatWrapping
  map.magFilter = T.LinearFilter
  map.minFilter = T.LinearMipmapLinearFilter
  map.generateMipmaps = true
  map.needsUpdate = true
  return map
}

export function finishes(rng) {
  const solid = new T.MeshStandardMaterial({ vertexColors: true, side: T.DoubleSide, roughness: 0.57, metalness: 0.18 })
  // Suprafețe vopsite lucioase ale cabinelor, brațelor și scaunelor.
  const enamel = solid.clone()
  enamel.roughness = .33
  enamel.metalness = .09
  const lamp = new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide })
  const falloff = texture(64, 64, (x, y) => {
    const f = Math.max(0, 1 - Math.hypot(x - 31.5, y - 31.5) / 31.5)
    return [255, 255, 255, 255 * f * f * (3 - 2 * f)]
  })
  const card = { map: falloff, vertexColors: true, transparent: true, depthWrite: false }
  const reflected = new T.MeshBasicMaterial({ ...card, side: T.DoubleSide, blending: T.AdditiveBlending })
  reflected.forceSinglePass = true
  const contact = new T.MeshBasicMaterial({ ...card, opacity: 0.86 })
  const paving = texture(256, 256, (x, y) => {
    const u = (x + (y & 32)) % 64, v = y % 32
    const tone = 181 + 20 * rng() + 8 * Math.sin(Math.floor((x + (y & 32)) / 64) * 11 + Math.floor(y / 32))
    const light = Math.min(u, v) === 0 ? 0.65 : u === 1 || v === 1 ? 1.1 : 1
    return [tone * light, (tone - 9) * light, (tone - 19) * light]
  })
  const floor = new T.MeshStandardMaterial({ map: paving, roughness: 0.93 })
  const lawn = texture(192, 192, (x, y) => {
    const stripe = 4*Math.cos(TAU*y/96)
    const blades = 36*(rng()-0.5) + 10*Math.sin(TAU*(x+2*y)/48)
    return [104+blades+stripe, 132+blades+stripe, 67+blades]
  })
  const grass = new T.MeshStandardMaterial({ map: lawn, roughness: 1 })
  function pave(parent, x, z, w, d, meadow = false) {
    const g = new T.PlaneGeometry(w, d).rotateX(-Math.PI / 2)
    const uv = g.attributes.uv
    const tile = meadow ? 8.6 : 3.2
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * w / tile, uv.getY(i) * d / tile)
    const slab = new T.Mesh(g, meadow ? grass : floor)
    slab.name = meadow ? 'Pajiște' : 'Pavaj'
    slab.position.set(x, 0.025, z)
    slab.receiveShadow = true
    parent.add(slab)
  }
  function light(night) {
    lamp.color.setScalar(0.78 + 1.24 * night)
    reflected.opacity = 0.56 * night
    reflected.visible = night > 0
    solid.emissive.setRGB(0.008, 0.014, 0.024).multiplyScalar(night)
    enamel.emissive.copy(solid.emissive)
  }
  return { solid, enamel, lamp, reflected, contact, pave, light }
}
