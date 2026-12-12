import * as T from 'three'

// Vârfurile sunt comune numai în interiorul unei fețe, pentru muchii clare.
export class Batch {
  positions = []
  colors = []
  indices = []
  uvs = []
  palette = new Map()

  face(points, color, uv) {
    if (!this.palette.has(color)) this.palette.set(color, new T.Color(color))
    const { r, g, b } = this.palette.get(color)
    const base = this.positions.length / 3
    for (let i = 0; i < points.length; i++) {
      this.positions.push(...points[i])
      this.colors.push(r, g, b)
      if (i >= 2) this.indices.push(base, base + i - 1, base + i)
    }
    if (uv) this.uvs.push(...uv)
  }

  // Colțuri în sens trigonometric privite dinspre public, pe ambele capete.
  prism(back, front, color) {
    this.face([...back].reverse(), color)
    this.face(front, color)
    for (let i = 0; i < front.length; i++) {
      const j = (i + 1) % front.length
      this.face([back[i], back[j], front[j], front[i]], color)
    }
  }

  box(x, y, z, width, height, depth, color) {
    const l = x - width / 2, r = x + width / 2
    const b = y - height / 2, t = y + height / 2
    const end = d => [[l, b, d], [r, b, d], [r, t, d], [l, t, d]]
    this.prism(end(z - depth / 2), end(z + depth / 2), color)
  }

  bar(a, b, width, color, depth = width) {
    const axis = new T.Vector3().subVectors(new T.Vector3(...b), new T.Vector3(...a)).normalize()
    const u = Math.abs(axis.z) < 0.99 ? new T.Vector3(0, 0, 1) : new T.Vector3(0, 1, 0)
    u.cross(axis).normalize()
    const v = new T.Vector3().crossVectors(axis, u).multiplyScalar(depth / 2)
    u.multiplyScalar(width / 2)
    const corners = p => [[-1,-1], [1,-1], [1,1], [-1,1]].map(([i,j]) =>
      [p[0] + i*u.x + j*v.x, p[1] + i*u.y + j*v.y, p[2] + i*u.z + j*v.z])
    this.prism(corners(a), corners(b), color)
  }

  band(x, y, z, radius, width, start, end, steps, color) {
    const point = (r, a) => [x + r * Math.cos(a), y + r * Math.sin(a), z]
    for (let i = 0; i < steps; i++) {
      const a = start + (end - start) * i / steps, b = a + (end - start) / steps
      this.face([point(radius, a), point(radius, b), point(radius - width, b), point(radius - width, a)], color)
    }
  }

  floor(x, y, z, w, d, color, tiles = 0) {
    const l = x - w / 2, r = x + w / 2, b = z + d / 2, t = z - d / 2
    const [sx,sz] = Array.isArray(tiles) ? tiles : [tiles || 1, tiles || 1]
    const u = w / sx, v = d / sz
    this.face([[l,y,b], [r,y,b], [r,y,t], [l,y,t]], color, tiles ? [0,0, u,0, u,v, 0,v] : undefined)
  }

  panel(x, y, z, w, h, color, uv) {
    const l = x - w / 2, r = x + w / 2, b = y - h / 2, t = y + h / 2
    this.face([[l,b,z], [r,b,z], [r,t,z], [l,t,z]], color, uv)
  }

  geometry() {
    const g = new T.BufferGeometry()
    g.setIndex(this.indices)
    g.setAttribute('position', new T.Float32BufferAttribute(this.positions, 3))
    g.setAttribute('color', new T.Float32BufferAttribute(this.colors, 3))
    if (this.uvs.length) {
      if (this.uvs.length !== g.attributes.position.count * 2) throw new Error('Coordonate UV incomplete')
      g.setAttribute('uv', new T.Float32BufferAttribute(this.uvs, 2))
    }
    g.computeVertexNormals()
    g.computeBoundingSphere()
    return g
  }

  mount(group, name, material, effect = false) {
    const mesh = new T.Mesh(this.geometry(), material)
    mesh.name = name
    mesh.userData.noExport = effect
    group.add(mesh)
    return mesh
  }
}

export function instances(group, name, geometry, material, matrices) {
  const mesh = new T.InstancedMesh(geometry, material, matrices.length)
  mesh.name = name
  matrices.forEach((m, i) => mesh.setMatrixAt(i, m))
  group.add(mesh)
  return mesh
}
