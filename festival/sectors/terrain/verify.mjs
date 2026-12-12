import assert from 'node:assert/strict'
import * as T from 'three'
import {create} from './index.js'
import {coordinates} from '../../geo.js'
import {shots} from './shots.js'
import {rows, channel, lagoon, section, seaLevel, coast, lip} from './sections.js'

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
assert.deepEqual([...edits].map(([label,group]) => [label,group.position.x,group.position.z]), [
  ['Platou, faleză și mare',0,0], ['Cale ferată',-285,0], ['Rețea stradală',278,213],
  ['Stațiune de coastă',-70,213], ['Ferme din nord',-172,-680], ['Perdele de vegetație',-298,0]
])
root.updateMatrixWorld(true)

const ground = root.getObjectByName('Platou și parcare')
const farms = root.getObjectByName('Sole și coline')
const reserves = [[-260, 260, -200, 200], [-260, 260, -380, -195], [-465, -333, -357, -250], [-465, -333, -250, 180]]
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
        assert.ok(item === ground || item === farms, item.name + JSON.stringify(box))
        assert.ok(box.min.y === 0 && box.max.y === 0)
      }
    }
  }
})

function frame(time, night, quality, edition, altitude, x = 0, z = 0) {
  camera.position.set(x, altitude, z)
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
// Points in the calibrated assembly, not in unrotated east/north metres.
for (const [x, z, lat, lon] of [[718, 163, 43.96068, 28.65068], [343, 2010, 43.94667, 28.63746],
  [142, 2142, 43.94627, 28.63451], [-133, 2245, 43.94638, 28.63086],
  [547, 2558, 43.941407, 28.637155], [1099, 4498, 43.92339, 28.63413]]) {
  const pos = coordinates(x,z)
  assert.ok(Math.hypot((pos.lat-lat)*111110, (pos.lon-lon)*80270) < 1)
}

const lake = root.getObjectByName('Lacul Costinești și canalul')
const sand = root.getObjectByName('Faleză și nisip')
const downward = (x,z,objects) => {
  ray.ray.origin.set(x, 80, z)
  ray.ray.direction.set(0, -1, 0)
  return ray.intersectObjects(objects)[0]
}
// Măsurăm rezultatul construit. Axele navei și ale sculpturii sunt locale.
const ship = root.getObjectByName('Epava Evangelia')
const symbol = root.getObjectByName('Obelisc pe plaja centrală')
const piers = root.getObjectByName('Diguri din anrocamente')
const floor = root.getObjectByName('Albastru de adâncime')
const sea = root.getObjectByName('Mare și spumă')
const near = (a,b) => assert.ok(Math.abs(a-b)<.001, a+' ≠ '+b)
for (const item of [ship,symbol,piers]) {
  const g = item.geometry, tri = new T.Triangle()
  for (let i=0; i<g.index.count; i+=3) {
    tri.setFromAttributeAndIndices(g.attributes.position, g.index.getX(i), g.index.getX(i+1), g.index.getX(i+2))
    assert.ok(tri.getArea()>1e-8, item.name+' · triunghi fără arie '+i/3)
  }
  g.computeBoundingBox()
}
assert.deepEqual(ship.position.toArray(),[718,-7,163])
const axis = ship.getWorldDirection(new T.Vector3())
near(T.MathUtils.radToDeg(Math.atan2(axis.z,axis.x)),26)
const size = ship.geometry.boundingBox.getSize(new T.Vector3())
near(size.x,17.47)
near(size.z,131.5)
const pose = sea.material.uniforms.ship.value
near(pose.x,ship.position.x)
near(pose.y,ship.position.z)
near(pose.z,axis.x)
near(pose.w,axis.z)
const onDeck = (x,z) => {
  const p = ship.localToWorld(new T.Vector3(x,0,z))
  return downward(p.x,p.z,[ship,sea])
}
for (const x of [-6,0,6]) assert.equal(onDeck(x,-7).object,sea)
for (const z of [-47,-27,25]) assert.ok(onDeck(6,z).point.y - onDeck(0,z).point.y > 2.5)
for (const z of [-38,37,8]) assert.ok(onDeck(0,z).point.y - seaLevel > 20)
assert.equal(onDeck(6,54).object,sea)
assert.equal(onDeck(-6,54).object,ship)
for (const [x,z] of [[646,334],[730,403],[614,1828],[630,1925],[692,2008]]) {
  assert.equal(downward(x,z,[sea,piers]).object,piers)
}
near(downward(718,163,[floor]).point.y,seaLevel-.48)
for (let x=coast(2050)-7; x<=coast(2050); x+=.5) {
  assert.ok(downward(x,2050,[lake,floor]),'În export, canalul trebuie să ajungă în mare')
}
assert.ok(!floor.userData.noExport && sea.userData.noExport)
assert.notEqual(sand.material.map,ground.material.map)
assert.ok(sand.material.map.isDataTexture && ground.material.map.isDataTexture)
near(symbol.geometry.boundingBox.max.y,18.5)
const arcBounds = new T.Box3()
const shape = symbol.geometry.attributes.position
for (let i=0; i<shape.count; i++) {
  if (shape.getY(i) > .3) arcBounds.expandByPoint(point.fromBufferAttribute(shape,i))
}
const span = arcBounds.getSize(new T.Vector3())
assert.ok(span.x > 5.5 && span.x < 6)
assert.ok(span.z > 4 && span.z < 5)
const silhouette = (x,y) => {
  const p = symbol.localToWorld(new T.Vector3(x,y,10))
  return new T.Raycaster(p,symbol.getWorldDirection(new T.Vector3()).negate()).intersectObject(symbol)[0]
}
for (const sign of [-1,1]) {
  assert.ok(silhouette(sign*2.7,12.58))
  assert.ok(silhouette(sign*1.22,9.25))
  assert.ok(silhouette(sign*.34,9.25))
  assert.equal(silhouette(sign*2.1,9.25),undefined)
  assert.equal(silhouette(sign*3.1,12.58),undefined)
}
assert.equal(silhouette(0,15),undefined)
for(const z of [-470,-410,-300,-243,-193]) {
  const bed=downward(-285,z,[root.getObjectByName('Balast și traverse')])
  assert.ok(bed && bed.point.y>.24)
}
for (const z of rows.filter(z => z > 1900 && z < 2400)) {
  const center = (section(lagoon,z) + section(lagoon,z,2)) / 2
  const hit = downward(center,z,[ground, lake])
  assert.equal(hit.object, lake)
  assert.ok(Math.abs(hit.point.y - seaLevel) < 1e-5)
  assert.ok(lip(z) - section(lagoon,z,2) > 30)
}
for (let x = 277; x < coast(2050)-6; x+=4) {
  assert.equal(downward(x, (channel[0]+channel[1])/2, [ground, lake, sand]).object, lake)
}
assert.equal(downward(343,2010,[sand,ground]).point.y, 0)
assert.equal(downward(312,2050,[lake,root.getObjectByName('Promenadă și pod')]).object.name,'Promenadă și pod')
assert.ok(downward(560,3100,[sand]).point.y > 3)
for (const z of [0, 500, 1400, 1800, 2010, 2200, 2500, 3100, 3550]) {
  const shore = coast(z)
  const hit = downward(shore, z, [sand])
  assert.ok(hit && Math.abs(hit.point.y-seaLevel) < .24)
}
assert.equal(downward(1099,4498,[ground]).point.y, 0)
assert.equal(downward(1099,4498,[root.getObjectByName('Sfânta Elena de la Mare · siluetă')]).object.isMesh, true)
const eyeRay = new T.Raycaster(), target = new T.Vector3(), frustum = new T.Frustum()
let maxCalls = 0, maxTriangles = 0
for (const [title, pose, label] of shots) {
  const [x,y,z,tx,ty,tz,fov] = pose
  camera.aspect = 16/9
  camera.fov = fov
  camera.updateProjectionMatrix()
  target.set(tx,ty,tz)
  for (const quality of ['high','low']) {
    const view = frame(8, 1, quality, 'festival', y, x, z)
    camera.lookAt(target)
    camera.updateMatrixWorld()
    frustum.setFromProjectionMatrix(new T.Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse))
    const landmark = root.getObjectByName(label)
    assert.ok(landmark.visible && frustum.intersectsObject(landmark))
    if (landmark === ship || landmark === symbol) {
      // La 16:9 silueta întreagă încape în cadru, inclusiv extremitățile.
      for (let j=0; j<landmark.geometry.attributes.position.count; j++) {
        point.fromBufferAttribute(landmark.geometry.attributes.position,j).applyMatrix4(landmark.matrixWorld)
        if (point.y >= seaLevel) assert.ok(frustum.containsPoint(point), title)
      }
    }
    eyeRay.set(camera.position,target.clone().sub(camera.position).normalize())
    const hits = eyeRay.intersectObject(root).filter(h => h.object.visible && !h.object.material.transparent)
    assert.equal(hits[0]?.object.name, label, title)
    if (quality === 'high') console.log(title, view.calls, view.triangles)
    maxTriangles = Math.max(maxTriangles, view.triangles)
    maxCalls = Math.max(maxCalls, view.calls)
  }
}
for (let z = 0; z < 4600; z += 45) {
  const view = frame(-5, 1, 'high', 'park', 14, 150, z)
  maxTriangles = Math.max(maxTriangles, view.triangles)
  maxCalls = Math.max(maxCalls, view.calls)
}
assert.ok(maxCalls < 70 && maxTriangles < 90000, JSON.stringify({maxCalls,maxTriangles}))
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
console.log({day, dusk, night, maxCalls, maxTriangles, edits: edits.size})
