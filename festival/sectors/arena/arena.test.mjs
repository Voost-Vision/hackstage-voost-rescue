import assert from 'node:assert/strict'
import { test } from 'node:test'
import * as T from 'three'
import { create } from './index.js'

let seed = 20261212
const rng = () => (seed = (1664525 * seed + 1013904223) >>> 0) / 4294967296
const root = new T.Group()
const editable = new Map()
const edit = (name, obj) => {
  assert.equal(obj.parent, root)
  assert.ok(obj.isGroup && !editable.has(name))
  assert.equal(obj.position.y, 0.025)
  editable.set(name, obj)
}
const tick = create({ root, edit, rng })
const camera = new T.PerspectiveCamera()
const show = (time, options = {}) => {
  tick(time, { camera, quality: 'high', night: 1, edition: 'festival', crowd: 1, ...options })
  root.updateMatrixWorld(true)
}

function box(x1, z1, x2, z2) {
  return new T.Box3(new T.Vector3(x1, 0.0249, z1), new T.Vector3(x2, 100, z2))
}

test('Amprente, pavaj și lipsa obstacolelor în public, inclusiv în ambele variante ale palmierilor', () => {
  show(3)
  const arena = box(-12, 56, 119, 192), central = box(168, -183, 254, -103)
  const crowdA = box(17, 78, 91, 143), crowdB = box(177, -125, 214, -107)
  assert.equal(editable.size, 7)
  const [big, small] = root.children.filter(el => el.isMesh)
  for (const [paving, lot] of [[big, arena], [small, central]]) {
    const bounds = new T.Box3().setFromObject(paving)
    assert.equal(bounds.min.y, bounds.max.y)
    assert.ok(Math.abs(bounds.min.y - 0.025) < 1e-6)
    assert.deepEqual([bounds.min.x, bounds.min.z, bounds.max.x, bounds.max.z], [lot.min.x, lot.min.z, lot.max.x, lot.max.z])
  }
  const triangle = new T.Triangle(), matrix = new T.Matrix4(), local = new T.Matrix4()
  for (const group of editable.values()) {
    const [lot, crowd] = group.position.z > 0 ? [arena, crowdA] : [central, crowdB]
    group.traverse(mesh => {
      if (!mesh.isMesh) return
      const {attributes, index} = mesh.geometry
      for (let n = 0; n < (mesh.isInstancedMesh ? mesh.count : 1); n++) {
        matrix.copy(mesh.matrixWorld)
        if (mesh.isInstancedMesh) {
          mesh.getMatrixAt(n, local)
          matrix.multiply(local)
        }
        for (let i = 0; i < index.count; i += 3) {
          triangle.setFromAttributeAndIndices(attributes.position, index.getX(i), index.getX(i+1), index.getX(i+2))
          for (const v of [triangle.a, triangle.b, triangle.c]) {
            v.applyMatrix4(matrix)
            if (!lot.containsPoint(v)) assert.fail(`${group.name} / ${mesh.name} depășește sectorul la ${v.toArray()}`)
          }
          if (!mesh.userData.noExport && crowd.intersectsTriangle(triangle)) {
            assert.fail(`${group.name} / ${mesh.name} ocupă publicul`)
          }
        }
      }
    })
  }
})

test('Atribute pentru export, efecte separate, materiale locale și fără lumini reale', () => {
  show(9)
  root.traverse(obj => {
    assert.ok(!obj.isLight)
    if (!obj.isMesh) return
    const { material, geometry: {attributes} } = obj
    for (const attr of Object.values(attributes)) {
      assert.equal(attr.count, attributes.position.count)
      assert.ok(attr.array.every(Number.isFinite))
    }
    if (material.map) assert.ok(material.map.isDataTexture && attributes.uv)
    if (material.transparent) {
      assert.equal(obj.userData.noExport, true)
      assert.equal(material.depthWrite, false)
    }
  })
})

function cost() {
  let triangles = 0, calls = 0, palms = 0, rails = 0
  root.traverseVisible(mesh => {
    if (!mesh.isMesh) return
    triangles += mesh.geometry.index.count / 3 * (mesh.isInstancedMesh ? mesh.count : 1)
    calls += 1
    if (mesh.isInstancedMesh && !mesh.userData.noExport) palms += mesh.count
    if (mesh.name.startsWith('Barieră')) rails++
  })
  return { triangles, calls, palms, rails }
}

test('Bugetul maxim conservator, LOD, park și festival', t => {
  // Forțăm detaliul maxim pe toate grupurile, inclusiv acolo unde distanța l-ar ascunde.
  show(0)
  for (const group of editable.values()) {
    group.getObjectByName('Detalii de aproape').visible = true
    if (group.getObjectByName('Palmieri')) {
      group.getObjectByName('Palmieri').visible = true
      group.getObjectByName('Palmieri în depărtare').visible = false
    }
  }
  const max = cost()
  show(0, {quality: 'low'})
  const low = cost()
  t.diagnostic(JSON.stringify({max, low}))
  assert.ok(max.calls < 70 && max.triangles < 90000)
  assert.ok(max.triangles > low.triangles)
  assert.equal(max.palms, 17)
  assert.equal(low.palms, max.palms)
  assert.equal(max.rails, 2)
  camera.position.set(0, 500, 0)
  show(0)
  assert.deepEqual(cost(), low)
  show(0, {edition:'park', night:0})
  assert.equal(cost().rails, 0)
  assert.equal(cost().palms, max.palms)
})

function sample() {
  const values = []
  root.traverse(o => {
    values.push(o.visible)
    if (o.isMesh) values.push(o.material.color.toArray(), o.material.opacity, o.material.map?.rotation, o.material.map?.offset.toArray())
    if (o.isInstancedMesh) values.push([...o.instanceMatrix.array])
  })
  return values
}

test('Revenirea la același cadru și păstrarea editărilor manuale', () => {
  camera.position.set(195, 1.7, -114)
  show(6.5)
  const expected = sample()
  show(17)
  assert.notDeepEqual(sample(), expected)
  show(20, {night:0.45, crowd:0, quality:'low', edition:'park'})
  show(6.5)
  assert.deepEqual(sample(), expected)
  const group = editable.get('Arena · Eclipsă')
  assert.deepEqual(group.position.toArray(), [54,0.025,155])
  const position = group.position.clone(), yaw = group.rotation.y
  group.position.set(54.21, 0.025, 157)
  group.rotation.y = 2.85
  group.visible = false
  show(12, {edition:'park'})
  show(3)
  assert.equal(group.visible, false)
  assert.deepEqual(group.position.toArray(), [54.21,0.025,157])
  assert.equal(group.rotation.y, 2.85)
  group.position.copy(position)
  group.rotation.y = yaw
  group.visible = true
})

test('Centrul discului rămâne fix din rotație și deplasare, iar culorile de bază sunt normalizate', () => {
  for (const time of [0, 3.14, 8.76, 35, -7, 22]) {
    show(time)
    root.traverse(obj => {
      if (!obj.isMesh || obj.userData.noExport) return
      assert.ok(obj.material.color.toArray().every(n => n >= 0 && n <= 1))
    })
    const map = root.getObjectByName('Ecran circular').material.map
    const matrix = new T.Matrix3().setUvTransform(map.offset.x, map.offset.y, 1, 1, map.rotation, 0, 0)
    const center = new T.Vector2(0.5, 0.5)
    assert.ok(center.clone().applyMatrix3(matrix).distanceTo(center) < 1e-6)
  }
})

test('Aripile au trei benzi orizontale pe parte, cu retrageri și întoarceri spre disc', () => {
  const pos = root.getObjectByName('Aripi în cascadă').geometry.attributes.position
  for (const side of [-1, 1]) {
    const rows = new Map()
    for (let i = 0; i < pos.count; i++) {
      const x = side * pos.getX(i), y = pos.getY(i)
      if (x <= 0) continue
      if (!rows.has(y)) rows.set(y, new T.Box3())
      rows.get(y).expandByPoint(new T.Vector3(x, y, pos.getZ(i)))
    }
    const levels = [...rows.keys()].sort((a,b) => a - b)
    assert.equal(levels.length, 6)
    let end = Infinity
    for (let i = 0; i < levels.length; i += 2) {
      const lower = rows.get(levels[i]), upper = rows.get(levels[i+1])
      assert.equal(lower.max.x, upper.max.x)
      assert.ok(lower.max.x < end && lower.max.z - lower.min.z > 3)
      assert.ok(lower.max.x - lower.min.x > 3 * (levels[i+1] - levels[i]))
      end = lower.max.x
    }
  }
})

test('Ecranele sunt vizibile din cele trei poziții ale studioului, inclusiv prin portal', () => {
  function shot(eye, aim, fov) {
    const lens = new T.PerspectiveCamera(fov, 16 / 9, 0.1, 1000)
    lens.position.set(...eye)
    lens.lookAt(...aim)
    lens.updateMatrixWorld()
    return lens
  }
  function visible(group, lens, target, name) {
    const point = group.localToWorld(new T.Vector3(...target))
    const origin = lens.position
    const projected = point.clone().project(lens)
    assert.ok(projected.toArray().every(n => Math.abs(n) <= 1))
    const ray = new T.Raycaster(origin, point.clone().sub(origin).normalize())
    const hit = ray.intersectObjects(group.children.filter(o => o.visible && !o.userData.noExport))[0]
    assert.equal(hit?.object.name, name, String(target))
    assert.ok(hit.point.distanceTo(point) < 0.01, String(target))
  }
  const arena = editable.get('Arena · Eclipsă')
  const central = editable.get('Scena Centrală · Maree')
  const arenaView = shot([29,8,66], [56,11,152], 50)
  for (const [edition, lens] of [
    ['park', shot([189,6,-107], [221,6,-142], 51)],
    ['festival', shot([174,9,-104], [221,7,-142], 49)]
  ]) {
    camera.position.copy(lens.position)
    show(2, {edition})
    for (const target of [[0,7,-7.08], [0,16,-4.45], [-11,20,-1.45], [11,20,-1.45], [-17,4,-4], [17,4,-4]]) {
      visible(central, lens, target, 'Fâșii de apus')
    }
    visible(arena, arenaView, [0,14.8,-16.2], 'Ecran circular')
    for (const side of [-1, 1]) {
      for (const [y,z] of [[4.1,-0.5], [8.8,-3.36], [12.525,-4.75]]) {
        visible(arena, arenaView, [side * 31, y, z], 'Aripi în cascadă')
      }
      visible(central, lens, [side * 20.8, 12, -6.4], 'Fâșii de apus')
      // Boxele pot acoperi centrul semicercului. Marginea exterioară rămâne vizibilă.
      visible(central, lens, [side * 17.25, 8, -8], 'Semicercuri laterale')
    }
  }
})

test('Ordinea, numele și pivoții proiectelor existente se păstrează', () => {
  const turn = Math.PI / 2
  assert.deepEqual([...editable].map(([name, group]) =>
    [name, group.position.x, group.position.z, group.rotation.y]), [
    ['Arena · Eclipsă', 54, 155, Math.PI],
    ['Arena · Galeria de vest', 1.5, 108, turn],
    ['Arena · Galeria de est', 106.5, 108, -turn],
    ['Arena · Porticul de nord', 54, 64.6, 0],
    ['Scena Centrală · Maree', 221, -142, -turn / 2],
    ['Scena Centrală · Terasa de vest', 177, -157.5, turn],
    ['Scena Centrală · Terasa de sud', 234, -111.6, Math.PI]
  ])
})

test('Coroana rămâne metalică, iar grafica aripilor trece de la albastru la chihlimbar și alb', () => {
  const metal = root.getObjectByName('Coroană metalică').material
  const body = root.getObjectByName('Construcție').material
  assert.ok(metal.metalness > body.metalness && metal.roughness < body.roughness)
  const map = root.getObjectByName('Aripi în cascadă').material.map
  function average(time) {
    show(time)
    const {width, height, data} = map.image
    const row = Math.floor((map.offset.y + 8.8 / 88) * height) % height
    const sums = [0,0,0]
    for (let x = 0; x < width; x++) {
      for (let c = 0; c < 3; c++) sums[c] += data[4 * (row * width + x) + c] / width
    }
    return sums
  }
  const blue = average(0), gold = average(15), white = average(20)
  assert.ok(blue[2] > blue[0] + 90)
  assert.ok(gold[0] > gold[1] && gold[1] > gold[2])
  assert.ok(white.every(c => c >= 235))
})
