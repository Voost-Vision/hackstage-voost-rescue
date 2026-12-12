import assert from 'node:assert/strict'
import { test } from 'node:test'
import * as T from 'three'
import { registerHooks } from 'node:module'
import repere from '../../analiza/repere.json' with {type:'json'}
import { wheel } from './wheel.js'
import { pendulum, swings } from './machines.js'
import { finishes } from './geometry.js'
import { measure } from './comparatie.mjs'

// Cu instalarea izolată din contract, modulul comun pentru jocuri trebuie
// să folosească aceeași copie Three.js ca sectorul. Doar la încărcarea probei.
const three = import.meta.resolve('three')
const hooks = registerHooks({
  resolve(id,context,next) {
    return id === 'three' ? {url:three,shortCircuit:true} : next(id,context)
  }
})
const { create } = await import('./index.js')
hooks.deregister()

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
  assert.deepEqual([...edits.keys()], [
    'Roata panoramică', 'Terasele roții', 'Pendulul cu disc', 'Caruselul cu leagăne',
    'Mașinuțele electrice', 'Jocurile din nord', 'Pavilioanele de jocuri', 'Muzeul Planetelor', 'Cortul circular'
  ])
  for (const edition of ['festival', 'park', 'festival']) {
    frame(0, { edition })
    const names = new Set()
    root.traverseVisible(o => names.add(o.name))
    for (const name of ['Roata panoramică', 'Caruselul cu leagăne', 'Pendul', 'Mașinuțe', 'Traseu gonflabil și turn de escaladă']) {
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
    assert.equal([...names].filter(n => n.startsWith('Glob ·')).length, edition === 'park' ? 10 : 0)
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
  assert.equal(cabins.count, 20)
  const envelope = new T.Box3()
  for (const mesh of cabins.parent.children.filter(o => o.isInstancedMesh)) {
    mesh.geometry.computeBoundingBox()
    envelope.union(mesh.geometry.boundingBox)
  }
  assert.ok(envelope.max.z < 1.36 && envelope.min.z > -1.36)
  assert.ok(Math.abs(envelope.max.x - envelope.min.x - 2.71) < .001)
  // În dreptul cabinei de sus, spițele trec pe lângă plafon și coș.
  frame(0)
  const rim = root.getObjectByName('Coroane și spițe')
  const support=edits.get('Roata panoramică')
  assert.deepEqual(support.position.toArray(),[repere.butuc.xyz[0],0,repere.butuc.xyz[2]])
  const k=support.scale.x
  assert.ok(Math.abs(k*21.7-13.152)<.001)
  const ray = new T.Raycaster(support.localToWorld(new T.Vector3(0,38.2,-3)), new T.Vector3(0,0,1), 0, 6*k)
  const hits = ray.intersectObject(rim)
  assert.ok(hits.length >= 2 && hits.every(hit => Math.abs(hit.point.z-support.position.z) > (envelope.max.z+.1)*k))
  for (let t = 0; t <= 144; t += 0.5) {
    frame(t)
    for (let i = 0; i < cabins.count; i++) {
      cabins.getMatrixAt(i, m)
      m.premultiply(cabins.matrixWorld)
      up.set(0, 1, 0).transformDirection(m)
      assert.ok(Math.abs(up.y - 1) < 1e-6)
      center.setFromMatrixPosition(m)
      assert.ok(Math.abs(Math.hypot(center.x - support.position.x, center.y - repere.butuc.xyz[1]) - 17.85*k) < 1e-5)
      assert.ok(center.y + envelope.min.y*k > 0.825*k)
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

test('Cabinele lasă o vedere liberă prin spațiul dintre banchete și acoperiș', () => {
  frame(0)
  const cabins = root.getObjectByName('Cabine suspendate')
  const support=edits.get('Roata panoramică')
  const ray = new T.Raycaster(support.localToWorld(new T.Vector3(.2,2.35,3)), new T.Vector3(0,0,-1), 0, 6*support.scale.x)
  assert.equal(ray.intersectObject(cabins).length, 0)
  ray.ray.origin.y = 1.1*support.scale.x
  assert.ok(ray.intersectObject(cabins).length > 0)
})

test('Punctele rezervate din fotografie și film verifică siluetele construite', () => {
  const result = measure({ wheel, pendulum, swings, finishes })
  assert.equal(result.cabine, 20)
  assert.equal(result.brațe, 10)
  assert.ok(result.sensibilitateFoto[1] < 5)
  assert.equal(result.cercuriRelative.model.length, 3)
  result.cercuriRelative.model.forEach((value,i) =>
    assert.ok(Math.abs(value-result.cercuriRelative.foto[i]) < .01))
  assert.ok(Math.abs(result.coroanăPoartă) < 5)
  assert.ok(Math.abs(result.golBănciVideo) < 12)
  for (const [part,n,maxRms] of [
    ['roataFoto',16,2], ['roataVideo',12,4], ['caruselVideo',5,3],
    ['conturGalerie',8,2], ['conturDespre',6,2]
  ]) {
    assert.equal(result[part].n,n,part)
    assert.ok(result[part].rms < maxRms,part)
  }
  for (const part of [result.pendulGalerie,result.pendulPoartă]) {
    assert.ok(Math.abs(part.lățime) < 5)
    assert.ok(Number.isFinite(part.articulație) && part.articulație < 15)
  }
})

test('Pendulul are patru bănci cu centrul liber și caruselul are zece leagăne duble', () => {
  frame(0)
  const chairs = root.getObjectByName('Locuri pe bănci')
  const disc = root.getObjectByName('Disc rotitor')
  const ray = new T.Raycaster(new T.Vector3(-166,6,-137), new T.Vector3(0,-1,0), 0, 5)
  assert.equal(ray.intersectObject(disc, true).length, 0)
  assert.equal(chairs.count,16)
  const m = new T.Matrix4(), pos = new T.Vector3(), up = new T.Vector3()
  for (let i = 0; i < chairs.count; i++) {
    chairs.getMatrixAt(i,m)
    pos.setFromMatrixPosition(m)
    const a = Math.floor(i/4)*Math.PI/2
    assert.ok(Math.abs(pos.x*Math.sin(a)+pos.z*Math.cos(a)-3.58) < .001)
    assert.ok(Math.abs(pos.x*Math.cos(a)-pos.z*Math.sin(a)-(i%4-1.5)*.97) < .001)
  }
  const pairs = root.getObjectByName('Leagăne duble')
  assert.equal(pairs.count,10)
  for (let i = 0; i < pairs.count; i++) {
    pairs.getMatrixAt(i,m)
    pos.setFromMatrixPosition(m)
    up.set(0,1,0).transformDirection(m)
    const r = Math.hypot(pos.x,pos.z)
    assert.ok(Math.abs(Math.hypot(r-5.45,3.1-pos.y)-7.3) < 1e-5)
    assert.ok(Math.abs((pos.x*up.x+pos.z*up.z)/r + (r-5.45)/7.3) < 1e-5)
  }
})

test('Globurile rămân pe cadre joase, cinci de fiecare parte, cu aleile libere', () => {
  const museum = edits.get('Muzeul Planetelor')
  const axes = museum.children.filter(o => o.isGroup)
  const rings = museum.getObjectByName('Inelele lui Saturn')
  const start = new T.Vector2(-86,121.6), direction = new T.Vector2(185,-148).normalize()
  const rows = [0,0]
  frame(0)
  assert.ok(bounds(rings).min.y > .25)
  for (const axis of axes) {
    const {x,z} = axis.position
    const globe = axis.getObjectByName('Glob · ' + axis.name)
    const radius = globe.scale.x * (axis === rings.parent ? 1.68 : 1)
    const lateral = direction.cross(new T.Vector2(x,z).sub(start))
    rows[Number(lateral > 0)]++
    assert.ok(Math.abs(lateral) > 3.6 + radius, axis.name)
    assert.ok(Math.hypot(x+5,z-56.8)>3.5+radius, axis.name)
    camera.position.copy(axis.getWorldPosition(new T.Vector3()))
    for (const quality of ['low','high']) {
      frame(0, { quality, night: 0 })
      const { min, max } = bounds(globe)
      assert.ok(Math.abs(min.y-.36) < .001 && max.y < 9, axis.name)
      const day = globe.material.emissiveIntensity, orientation = globe.quaternion.clone()
      frame(33, { quality })
      assert.ok(globe.material.emissiveIntensity > day)
      assert.ok(globe.quaternion.equals(orientation))
    }
  }
  camera.position.set(-141,2,-54)
  assert.deepEqual(rows,[5,5])
})

test('Amprentele inclusiv efectele rămân în sectoarele alocate', () => {
  const areas = [
    [-205,-65,-99,-45, ['Terasele roții']],
    [-166,-139,-57,-37, ['Roata panoramică']],
    [-199,-90,-190,-104, ['Caruselul cu leagăne', 'Pendulul cu disc', 'Mașinuțele electrice', 'Jocurile din nord']],
    [130,247,60,183, ['Pavilioanele de jocuri']],
    [-253,-22,-42,192, ['Muzeul Planetelor', 'Cortul circular']]
  ]
  for (const time of [0, 1.15, 2.325, 3.14, 6.975, 17.4, 36, 82.3]) {
    frame(time)
    for (const [west,east,north,south,names] of areas) for (const name of names) {
      const { min, max } = bounds(edits.get(name))
      assert.ok(min.x >= west && max.x <= east && min.z >= north && max.z <= south && min.y >= 0, name+" "+JSON.stringify({min,max}))
      if (name === 'Roata panoramică') {
        const box=bounds(edits.get(name), false)
        assert.ok(box.max.y<24.5&&box.max.y>23.8&&box.max.z < -38.5,JSON.stringify(box))
      }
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
