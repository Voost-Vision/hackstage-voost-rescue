import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {test} from 'node:test'
import * as T from 'three'
import {create} from './index.js'
import {walk, zones} from './placement.js'

const rng = () => 0.354
const layout = zones(rng)

test('publicul rămâne în zonele rezervate, cu loc între corpuri și în jurul consolei', () => {
  const limits = [
    [-222, -58, -30, 126], [17, 91, 78, 143], [177, 214, -125, -107],
    [-25, 235, -35, -23], [37, 50, -152, 49],
    [222.5,235.5,-91.75,-82.25],[-96,-88,-148,-138],[-237,-218,-124.5,-119.5],
    [141,149, .9,9.9],[-55,129,-149,-137],
    [218.25,230.25,116,152], [152.5,203.5,147.5,156.5], [129.8,141.8,13,23],
  ]
  for (const [index, area] of layout.entries()) {
    const [west, east, north, south] = limits[index]
    for (const time of index < 3 ? [0] : [-65.2, 0, 0.01, 7, 152.8, 460]) {
      const byX = []
      for (const p of area.people) {
        if (p.track) walk(p, time)
        const x = p.x + area.x, z = p.z + area.z
        assert(x > west + 0.75 && x < east - 0.75 && z > north + 0.75 && z < south - 0.75)
        if (index===1) {
          assert(Math.hypot(Math.abs(x-54)-28,z-91)>=6)
          assert(Math.abs(x-54)>=4.4 || Math.abs(z-97.5)>=3.8)
        }
        if (area.temporary) {
          assert(Math.hypot(x + 88, z - 5) >= 12)
          assert(x <= -148 || x >= -132)
          assert(x <= -154 || x >= -126 || z <= 41 || z >= 61)
        }
        byX.push(p)
      }
      byX.sort((a, b) => a.x - b.x)
      for (let i = 0; i < byX.length; i++) {
        const a = byX[i]
        for (let j = i + 1; j < byX.length && byX[j].x < a.x + 0.65; j++) {
          const b = byX[j]
          assert(Math.hypot(a.x - b.x, a.z - b.z) >= 0.65, area.label)
        }
      }
    }
  }
})

function fixture() {
  const root = new T.Group(), groups = []
  function edit(label, group) {
    assert.equal(group.parent.parent, root)
    assert.equal(group.position.y, 0.04)
    assert.equal(label, group.name)
    groups.push(group)
  }
  const update = create({root, rng, edit})
  assert.equal(new Set(groups.map(g => g.name)).size, layout.length)
  const camera = new T.PerspectiveCamera(54, 16 / 9, 0.05, 1400)
  function view(x, y, z, tx, ty, tz) {
    camera.position.set(x, y, z)
    camera.lookAt(tx, ty, tz)
  }
  function frame(time, options = {}) {
    update(time, {night: 0, edition: 'festival', quality: 'high', crowd: 1, camera, ...options})
    let triangles = 0, calls = 0, bodies = 0
    const hash = createHash('sha256')
    root.traverseVisible(mesh => {
      if (!mesh.isMesh) return
      assert(mesh.userData.noExport && !mesh.castShadow)
      const geometry = mesh.geometry
      const {count} = geometry.drawRange
      const vertices = geometry.index ? count / 6 * 4 : count
      assert(count > 0 && count % 3 === 0)
      for (const attr of Object.values(geometry.attributes)) {
        const length = vertices * attr.itemSize
        assert(length <= attr.array.length)
        hash.update(attr.array.subarray(0, length))
      }
      calls++
      triangles += count / 3
      if (!geometry.index) bodies += count / 3
    })
    assert(calls < 70 && triangles < 90000)
    return {calls, triangles, bodies, hash: hash.digest('hex')}
  }
  return {groups, view, frame}
}

test('plan general, densitate proporțională, scoaterea scenei temporare și editarea', () => {
  const {groups, view, frame} = fixture()
  view(0, 550, 60, 0, 0, 0)
  for (const edition of ['festival', 'park']) {
    for (const crowd of [1, 0.5, 0.1, 0]) {
      const areas = layout.filter(a => edition === 'festival' || !a.temporary)
      const expected = areas.reduce((sum, a) => sum + Math.round(crowd * a.people.length), 0)
      const result = frame(2, {crowd, edition})
      assert.equal(result.triangles, expected * 2)
      assert.equal(result.calls, crowd ? areas.length : 0)
      assert.equal(groups[0].parent.visible, edition === 'festival' && crowd > 0)
    }
  }
  groups[0].position.x += 3
  groups[0].rotation.y = 0.25
  groups[0].visible = false
  frame(2, {edition: 'park'})
  assert.equal(frame(2).calls, layout.length-1)
  assert.equal(groups[0].position.x, -137)
  assert.equal(groups[0].rotation.y, 0.25)
  assert.equal(groups[0].visible, false)
  view(0, 550, 60, 0, 800, 61)
  assert.equal(frame(2).calls, 0)
})

test('prim-plan, trecere între niveluri, noapte și derulare înapoi', () => {
  const {view, frame} = fixture()
  view(-106, 1.63, 126, -106, 1.45, 98)
  const first = frame(1.25)
  assert(first.bodies > frame(1.25, {quality: 'low'}).bodies)
  assert.notEqual(first.hash, frame(1.25, {night: 1}).hash)
  assert.notEqual(first.hash, frame(1.47).hash)
  view(25, 2, -29, 66, 1, -29)
  const walkers = frame(-2.5, {edition: 'park', night: 0.45})
  assert(walkers.bodies > 0)
  view(0, 550, 60, 0, 0, 0)
  assert.equal(frame(126).bodies, 0)
  view(25, 2, -29, 66, 1, -29)
  assert.deepEqual(frame(-2.5, {edition: 'park', night: 0.45}), walkers)
  view(-106, 1.63, 126, -106, 1.45, 98)
  assert.deepEqual(frame(1.25), first)
})
