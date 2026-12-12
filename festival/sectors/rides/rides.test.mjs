import assert from 'node:assert/strict'
import { test } from 'node:test'
import * as T from 'three'
import { create } from './index.js'

const root = new T.Group()
const edits = new Map()
const camera = new T.PerspectiveCamera()
const state = { edition: 'park', night: 1, quality: 'high', crowd: 1, camera }
camera.position.set(-141, 2, -54)
let seed = 42
const update = create({
  root,
  edit(name, object) {
    assert.ok(object.parent && object.isGroup && !edits.has(name))
    assert.equal(object.position.y, 0)
    edits.set(name, object)
  },
  rng() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 2**32
  }
})

function frame(time, options = {}) {
  update(time, { ...state, ...options })
  root.updateMatrixWorld(true)
}

function snapshot() {
  const values = []
  root.traverseVisible(o => {
    if (!o.isMesh) return
    values.push(o.name, ...o.matrixWorld.elements, o.material.opacity, o.material.emissiveIntensity,
      ...o.material.color.toArray(), o.geometry.index.count)
    if (o.isInstancedMesh) values.push(...o.instanceMatrix.array)
  })
  return values
}

function budget() {
  let triangles = 0, calls = 0
  root.traverseVisible(o => {
    if (!o.isMesh || !o.material.visible) return
    calls++
    triangles += o.geometry.index.count/3 * (o.isInstancedMesh ? o.count : 1)
  })
  return [triangles, calls]
}

test('Cele două ediții separă muzeul, cortul și suprafața de parc', () => {
  assert.equal(edits.size, 9)
  for (const edition of ['festival', 'park', 'festival']) {
    frame(0, { edition })
    const names = new Set()
    root.traverseVisible(o => names.add(o.name))
    for (const name of ['Roata panoramică', 'Caruselul cu leagăne', 'Pendul', 'Mașinuțe', 'Cești rotitoare']) {
      assert.ok(names.has(name), name)
    }
    assert.equal(names.has('Cortul circular'), false)
    const tent = edits.get('Cortul circular')
    tent.visible = true
    frame(0, { edition })
    root.traverseVisible(o => names.add(o.name))
    assert.equal(names.has('Cortul circular'), edition === 'park')
    tent.visible = false
    for (const name of ['Pajiște', 'Muzeul Planetelor', 'Inelele lui Saturn']) {
      assert.equal(names.has(name), edition === 'park')
    }
    assert.equal([...names].filter(n => n.startsWith('Glob ·')).length, edition === 'park' ? 9 : 0)
  }
  root.traverse(o => {
    assert.ok(!o.isLight)
    if (!o.isMesh) return
    assert.ok(o.material.isMeshStandardMaterial || o.material.isMeshBasicMaterial)
    if (o.material.transparent) {
      assert.equal(o.material.depthWrite, false)
      assert.equal(o.userData.noExport, true)
    }
    for (const attr of Object.values(o.geometry.attributes)) assert.ok(attr.array.every(Number.isFinite))
  })
})

test('Reluarea după o derulare înapoi restabilește inclusiv instanțele și lumina', () => {
  frame(2.375)
  const first = snapshot()
  frame(21)
  assert.notDeepEqual(snapshot(), first)
  frame(-15, { night: 0, edition: 'festival', quality: 'low' })
  frame(2.375, { crowd: 0 })
  assert.deepEqual(snapshot(), first)
  const lamps = root.getObjectByName('Spirale de lumină').material
  const night = lamps.color.r
  frame(2.375, { night: 0 })
  assert.ok(lamps.color.r < night)
  assert.equal(root.getObjectByName('Reflexii și halouri').material.visible, false)
})

test('Cabinele rămân verticale și deasupra peronului pe o rotație completă', () => {
  const cabins = root.getObjectByName('Cabine suspendate')
  const m = new T.Matrix4(), up = new T.Vector3(), center = new T.Vector3()
  assert.equal(cabins.count, 24)
  for (let t = 0; t <= 144; t += 0.5) {
    frame(t)
    for (let i = 0; i < cabins.count; i++) {
      cabins.getMatrixAt(i, m)
      m.premultiply(cabins.matrixWorld)
      up.set(0, 1, 0).transformDirection(m)
      assert.ok(Math.abs(up.y - 1) < 1e-6)
      center.setFromMatrixPosition(m)
      assert.ok(Math.abs(Math.hypot(center.x + 141, center.y - 21.4) - 18.15) < 1e-5)
      assert.ok(center.y - 2.405 > 0.825)
    }
  }
})

// Transform actual vertices. A rotated bounding box would overestimate the
// footprint of the wheel and the swept height of the cabins.
function bounds(parent, effects = true) {
  const result = new T.Box3(), m = new T.Matrix4(), v = new T.Vector3()
  parent.traverse(o => {
    if (!o.isMesh || (!effects && o.userData.noExport)) return
    const points = o.geometry.attributes.position
    for (let i = 0; i < (o.isInstancedMesh ? o.count : 1); i++) {
      if (o.isInstancedMesh) {
        o.getMatrixAt(i, m)
        m.premultiply(o.matrixWorld)
      } else m.copy(o.matrixWorld)
      for (let j = 0; j < points.count; j++) result.expandByPoint(v.fromBufferAttribute(points, j).applyMatrix4(m))
    }
  })
  return result
}

test('Amprentele inclusiv efectele rămân în sectoarele alocate', () => {
  const areas = [
    [-205,-65,-99,-45, ['Roata panoramică', 'Terasele roții']],
    [-199,-90,-190,-104, ['Caruselul cu leagăne', 'Pendulul cu disc', 'Mașinuțele electrice', 'Jocurile din nord']],
    [130,247,60,183, ['Pavilioanele de jocuri']],
    [-253,-22,-42,192, ['Muzeul Planetelor', 'Cortul circular']]
  ]
  for (const time of [0, 1.15, 2.325, 3.14, 6.975, 17.4, 36, 82.3]) {
    frame(time)
    for (const [west,east,north,south,names] of areas) for (const name of names) {
      const { min, max } = bounds(edits.get(name))
      assert.ok(min.x >= west && max.x <= east && min.z >= north && max.z <= south && min.y >= 0, name+" "+JSON.stringify({min,max}))
      if (name === 'Roata panoramică') assert.ok(bounds(edits.get(name), false).max.y <= 40.1)
    }
  }
})

test('Bugetul pe grila de camere, fără eliminarea obiectelor din afara cadrului', () => {
  for (const edition of ['festival','park']) {
    let triangles = 0, calls = 0
    for (let x = -246; x < 244; x += 6) for (let z = -190; z < 190; z += 6) {
      camera.position.set(x,5,z)
      update(12, { ...state, edition })
      const [n,c] = budget()
      triangles = Math.max(triangles,n)
      calls = Math.max(calls,c)
    }
    console.log(edition, triangles, 'triunghiuri,', calls, 'apeluri maxime')
    assert.ok(triangles <= 90000 && calls <= 70)
  }
  camera.position.set(-141,2,-54)
  frame(0)
  const [high] = budget()
  frame(0, { quality: 'low' })
  assert.ok(budget()[0] < high)
})

test('Poziția, rotația și vizibilitatea stabilite prin editor supraviețuiesc actualizărilor', () => {
  for (const object of edits.values()) {
    object.position.x += 3
    object.rotation.y = 0.8
    object.visible = false
    const position = object.position.clone()
    frame(0, { edition: 'festival' })
    frame(18, { edition: 'park' })
    assert.deepEqual(object.position, position)
    assert.equal(object.rotation.y, 0.8)
    assert.equal(object.visible, false)
    object.visible = true
    object.position.x -= 3
    object.rotation.y = 0
  }
})
