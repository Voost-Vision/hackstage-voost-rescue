import assert from 'node:assert/strict'
import * as T from 'three'
import {create} from './index.js'

const root = new T.Group(), camera = new T.PerspectiveCamera()
const edits = new Map()
let seed = 4325
const fixed = process.argv[2] == null ? null : Number(process.argv[2])
assert.ok(fixed === null || (fixed >= 0 && fixed < 1))
const update = create({
  root,
  rng: () => fixed ?? (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296,
  edit(label, object) {
    assert.equal(object.parent, root)
    assert.ok(object.isGroup && object.children.length)
    assert.ok(!edits.has(label))
    assert.equal(object.position.y, 0)
    edits.set(label, object)
  }
})
assert.equal(new Set(edits.values()).size, 6)
root.updateMatrixWorld(true)

const ground = root.getObjectByName('Platou și parcare')
const farms = root.getObjectByName('Sole și coline')
const reserves = [[-260, 260, -200, 200], [-240, 210, -370, -222], [-465, -333, -250, 180]]
assert.ok(ground.receiveShadow)

// Sample the resting waterline on the five calibrated transects in NOTES.md.
const water = root.getObjectByName('Mare și spumă').geometry.attributes
for (const [z, minX, maxX] of [[-400, 630, 700], [-200, 550, 585], [0, 515, 535],
  [200, 470, 495], [400, 345, 415]]) {
  let x
  for (let i = 0; i < water.position.count; i++) {
    if (water.position.getZ(i) === z && water.uv.getX(i) === 0) x = water.position.getX(i)
  }
  assert.ok(x >= minX && x <= maxX)
}
const ray = new T.Raycaster(new T.Vector3(), new T.Vector3(0, -1, 0))
for (const [left, right, north, south] of reserves) {
  for (let i = 0; i <= 16; i++) {
    for (let j = 0; j <= 10; j++) {
      ray.ray.origin.set(left + i * (right - left) / 16, 1, north + j * (south - north) / 10)
      const [hit] = ray.intersectObjects([ground,farms])
      assert.ok(hit && Math.abs(hit.point.y) < 1e-6 && hit.face.normal.y > .9999)
    }
  }
}

// Conservative bounds for every triangle, including every instance. Only the
// plateau may touch either reserve. Check opaque and transparent batches alike.
const matrix = new T.Matrix4(), box = new T.Box3(), point = new T.Vector3()
root.traverse(item => {
  assert.ok(!item.isLight)
  if (!item.isMesh) return
  const {geometry, material} = item
  if (material.isShaderMaterial || material.transparent) assert.equal(item.userData.noExport, true)
  if (material.transparent) assert.equal(material.depthWrite, false)
  const position = geometry.getAttribute('position'), index = geometry.getIndex()
  const count = index?.count ?? position.count
  assert.ok(count && count % 3 === 0)
  for (const attr of Object.values(geometry.attributes)) {
    assert.equal(attr.count, position.count)
    assert.ok(attr.array.every(Number.isFinite))
  }
  for (let i = 0; i < (item.count ?? 1); i++) {
    if (item.isInstancedMesh) {
      item.getMatrixAt(i, matrix)
      matrix.premultiply(item.matrixWorld)
    } else matrix.copy(item.matrixWorld)
    for (let n = 0; n < count; n += 3) {
      box.makeEmpty()
      for (let corner = n; corner < n + 3; corner++) {
        const j = index ? index.getX(corner) : corner
        assert.ok(j < position.count)
        box.expandByPoint(point.fromBufferAttribute(position, j).applyMatrix4(matrix))
      }
      for (const [left, right, north, south] of reserves) {
        if (box.min.x > right || box.max.x < left || box.min.z > south || box.max.z < north) continue
        assert.ok(item === ground || item === farms, item.name)
        assert.ok(box.min.y === 0 && box.max.y === 0)
      }
    }
  }
})

function frame(time, night, quality, edition, altitude) {
  camera.position.set(0, altitude, 0)
  update(time, {night, quality, edition, camera, crowd: .75})
  let calls = 0, triangles = 0
  root.traverseVisible(object => {
    if (!object.isMesh) return
    const g = object.geometry
    calls++
    triangles += (g.index ?? g.attributes.position).count * (object.count ?? 1) / 3
  })
  const {uniforms} = root.getObjectByName('Mare și spumă').material
  const windows = root.getObjectByName('Fațade și ferestre').material
  return {calls, triangles, t: uniforms.seconds.value, night: uniforms.night.value, lit: windows.emissiveIntensity}
}

const dusk = frame(3, .45, 'high', 'festival', 1.67)
const day = frame(9, 0, 'low', 'park', 410)
const night = frame(15, 1, 'high', 'park', 1.67)
assert.ok(night.calls < 70 && night.triangles < 90000)
assert.ok(day.triangles < night.triangles && day.lit < dusk.lit && dusk.lit < night.lit)
assert.equal(day.t, 9)
assert.equal(night.night, 1)
assert.deepEqual(frame(3, .45, 'high', 'park', 1.67), dusk)
for (const group of edits.values()) {
  group.position.set(17, 3, 5)
  group.rotation.y = .43
  group.visible = false
}
frame(-1, .2, 'low', 'festival', 5)
for (const group of edits.values()) {
  assert.deepEqual(group.position.toArray(), [17, 3, 5])
  assert.equal(group.rotation.y, .43)
  assert.equal(group.visible, false)
}
console.log({day, dusk, night, edits: edits.size})
