import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { createTent } from './index.js'

function firstHit(root, origin, direction) {
  const ray = new T.Raycaster(new T.Vector3(...origin), new T.Vector3(...direction))
  return ray.intersectObjects(root.children.filter(mesh => mesh.visible))[0]
}

for (const kind of ['medical', 'security']) {
  test(`${kind} · pivot, gabarit, triunghiuri și buget de desenare`, () => {
    const { root, update } = createTent(kind)
    assert.ok(root instanceof T.Group)
    root.updateMatrixWorld()
    assert.ok(root.matrixWorld.equals(new T.Matrix4()))
    const { min, max } = new T.Box3().setFromObject(root, true)
    assert.equal(min.y, 0)
    assert.ok(max.y <= 4.5 && max.x <= 3 && max.z <= 2.5)
    assert.equal(min.x, -max.x)
    assert.equal(min.z, -max.z)
    for (const mesh of root.children) {
      assert.ok(mesh.isMesh && !mesh.isLight && !mesh.children.length)
      assert.ok(!Array.isArray(mesh.material) && !mesh.material.transparent)
      const { geometry } = mesh
      assert.equal(geometry.groups.length, 0)
      const { position, normal, color } = geometry.attributes
      assert.equal(color.count, position.count)
      assert.equal(normal.count, position.count)
      assert.equal(position.count % 3, 0)
      const v = new T.Vector3()
      for (let i = 0; i < position.count; i++) {
        assert.ok(Number.isFinite(v.fromBufferAttribute(position, i).lengthSq()))
        assert.ok(Math.abs(v.fromBufferAttribute(normal, i).lengthSq() - 1) < 1e-5)
      }
    }
    for (const active of [true, false]) {
      update(active, 1)
      assert.ok(root.children.filter(m => m.visible).length <= 10)
    }
  })

  test(`${kind} · intrare liberă la +Z și simboluri vizibile de sus și din față`, () => {
    const { root } = createTent(kind)
    const front = [0, 0, -1], down = [0, -1, 0]
    assert.ok(firstHit(root, [0, 1.35, 5], front).point.z < -1.8)
    const roof = root.getObjectByName('Pânză')
    const colors = roof.geometry.attributes.color
    const accent = kind === 'medical' ? 0x18ceb4 : 0x548aff
    assert.ok(Array.from({ length: colors.count }, (_, i) =>
      new T.Color().fromBufferAttribute(colors, i).getHex()).includes(accent))
    for (const z of [-1.25, 1.25]) {
      assert.equal(firstHit(root, [.52, 8, z], down).object.name, 'Însemne')
      const center = firstHit(root, [0, 8, z], down)
      assert.equal(center.object.name, kind === 'medical' ? 'Însemne' : 'Pânză')
    }
    assert.equal(firstHit(root, [1.52, .68, 5], front).object.name, 'Însemne')
  })

  test(`${kind} · schimbare reversibilă, fără rescrieri la stare constantă`, () => {
    const { root, update } = createTent(kind)
    const lamps = root.getObjectByName('Iluminat')
    const initial = lamps.material.color.r
    const objects = [...root.children]
    for (const [active, night] of [[false, 0], [true, 0], [true, .5], [true, 1], [false, 1], [false, 0]]) {
      update(active, night)
      const label = active ? 'Activ' : 'Oprit'
      assert.equal(firstHit(root, [0, 6, 0], [0, -1, 0]).object.name, label)
      assert.equal(firstHit(root, [0, 2.55, 5], [0, 0, -1]).object.name, label)
      assert.equal(root.getObjectByName('Activ').visible, active)
      assert.equal(root.getObjectByName('Oprit').visible, !active)
      assert.ok(root.children.every((mesh, i) => mesh === objects[i]))
      if (active) assert.ok(lamps.material.color.r > initial)
    }
    assert.equal(lamps.material.color.r, initial)
    for (const mesh of objects) {
      Object.freeze(mesh.material.color)
      Object.freeze(mesh.material)
      Object.freeze(mesh)
    }
    update(false, 0)
  })
}

test('Refuză un tip neprevăzut', () => {
  assert.throws(() => createTent('altul'), RangeError)
})
