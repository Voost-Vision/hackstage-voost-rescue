import * as T from 'three'

// One buffer per surface finish. Coordinates passed to add() stay in metres,
// even for a batch with a translated editing pivot.
export class Surface {
  constructor() {
    this.xyz = []
    this.uv = []
    this.rgb = []
    this.indices = []
  }

  add(x, y, z, color = 0xffffff, u = 0, v = 0) {
    this.xyz.push(x, y, z)
    tint.set(color)
    this.rgb.push(tint.r, tint.g, tint.b)
    this.uv.push(u, v)
    return this.xyz.length / 3 - 1
  }

  quad(a, b, c, d) {
    this.indices.push(a, b, c, a, c, d)
  }

  // Grid by rows from north to south, increasing X within each row.
  grid(rows, columns, point) {
    for (const [j, row] of rows.entries()) {
      for (let i = 0; i < columns; i++) {
        const d = this.add(...point(row, i))
        if (i && j) this.quad(d - columns - 1, d - 1, d, d - columns)
      }
    }
  }

  wall(a, b, height, color, u = 0, v = 0, cols = 1, floors = 1) {
    const [x, y, z] = a
    const [xx, yy, zz] = b
    this.quad(this.add(x, y, z, color, u, v), this.add(xx, yy, zz, color, u + cols, v),
      this.add(xx, yy + height, zz, color, u + cols, v + floors),
      this.add(x, y + height, z, color, u, v + floors))
  }

  // [x, y, z, width, depth] from the foot to the top of a tapered solid.
  loft(levels, color) {
    let rim
    for (const [x, y, z, w, d] of levels) {
      const corners = [[x-w/2, y, z+d/2], [x+w/2, y, z+d/2], [x+w/2, y, z-d/2], [x-w/2, y, z-d/2]]
      if (rim) {
        for (let i = 0; i < 4; i++) {
          const j = (i + 1) % 4
          this.quad(...[rim[i], rim[j], corners[j], corners[i]].map(p => this.add(...p, color)))
        }
      }
      rim = corners
    }
    this.quad(...rim.map(p => this.add(...p, color)))
  }

  // Boxes seated on a surface need no underside.
  box(x, y, z, w, h, d, color) {
    const corners = [
      [x - w / 2, y, z + d / 2], [x + w / 2, y, z + d / 2],
      [x + w / 2, y, z - d / 2], [x - w / 2, y, z - d / 2]
    ]
    corners.forEach((p, i) => this.wall(p, corners[(i + 1) % 4], h, color))
    this.quad(...corners.map(([px, py, pz]) => this.add(px, py + h, pz, color)))
  }

  mesh(parent, name, material = new T.MeshLambertMaterial({vertexColors: true})) {
    const geometry = new T.BufferGeometry()
    geometry.setAttribute('position', new T.Float32BufferAttribute(this.xyz, 3))
    geometry.setAttribute('uv', new T.Float32BufferAttribute(this.uv, 2))
    geometry.setAttribute('color', new T.Float32BufferAttribute(this.rgb, 3))
    geometry.setIndex(this.indices)
    geometry.computeVertexNormals()
    const {x, y, z} = parent.position
    geometry.translate(-x, -y, -z)
    const mesh = new T.Mesh(geometry, material)
    mesh.name = name
    parent.add(mesh)
    return mesh
  }
}

const tint = new T.Color()

export function texture(size, paint, {linear = false, repeat = true} = {}) {
  const data = new Uint8ClampedArray(size * size * 4)
  for (let j = 0; j < size; j++) {
    for (let i = 0; i < size; i++) {
      const [r, g, b, a = 255] = paint(i, j, (i + .5) / size, (j + .5) / size)
      data.set([r, g, b, a], (j * size + i) * 4)
    }
  }
  const map = new T.DataTexture(new Uint8Array(data.buffer), size, size)
  if (!linear) map.colorSpace = T.SRGBColorSpace
  if (repeat) map.wrapS = map.wrapT = T.RepeatWrapping
  map.generateMipmaps = true
  map.minFilter = T.LinearMipmapLinearFilter
  map.magFilter = T.LinearFilter
  map.anisotropy = 4
  map.needsUpdate = true
  return map
}

export function instance(parent, name, geometry, material, items) {
  const batch = new T.InstancedMesh(geometry, material, items.length)
  batch.name = name
  const transform = new T.Object3D()
  items.forEach(([x, y, z, width, height, depth, color, yaw = 0], i) => {
    transform.position.set(x, y, z).sub(parent.position)
    transform.scale.set(width, height, depth)
    transform.rotation.y = yaw
    transform.updateMatrix()
    batch.setMatrixAt(i, transform.matrix)
    if (color != null) batch.setColorAt(i, tint.set(color))
  })
  parent.add(batch)
  return batch
}

export function patches(parent, name, items, additive = false) {
  const map = texture(64, (_, __, u, v) => {
    const r = Math.hypot(u - .5, v - .5) * 2
    const alpha = Math.max(0, 1 - r * r) ** 3
    return [255, 255, 255, alpha * 255]
  }, {repeat: false})
  const material = new T.MeshBasicMaterial({
    map, transparent: true, depthWrite: false, opacity: .48,
    blending: additive ? T.AdditiveBlending : T.NormalBlending
  })
  const batch = instance(parent, name, new T.PlaneGeometry().rotateX(-Math.PI / 2), material, items)
  batch.userData.noExport = true
  return batch
}
