import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {test} from 'node:test'
import * as T from 'three'
import {create} from './index.js'
import {figures} from './figure.js'
import {levels, pitchStep, pivot, rows, span, views} from './atlas.js'
import {walk, zones, summerLanes} from './placement.js'

const rng = () => 0.354
const layout = zones(rng)

test('aceleași 13 chei, în aceeași ordine, cu aceleași poziții și circuite ca în c4b0c36', () => {
  const original = zones(rng).map(({label, x, z, people}) =>
    [label, x, z, people.map(p => [p.x, p.z, p.yaw, p.track])])
  assert.equal(original.length, 13)
  const encoded = JSON.stringify(original, (_, value) => typeof value === 'number' ? value.toFixed(6) : value)
  assert.equal(createHash('sha256').update(encoded).digest('hex'),
    'b4df08521a4bffc7f3b7aa87171e2aa8587726f4afdd24702f9fdf8822374497')
})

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
    assert(group.parent.userData.noExport)
    assert.equal(group.position.y, 0.04)
    assert.equal(label, group.name)
    groups.push(group)
  }
  const update = create({root, rng, edit})
  assert.deepEqual(groups.map(g => g.name), layout.map(a => a.label))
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
      const areas = edition === 'festival' ? layout :
        layout.filter(a => !a.temporary).flatMap(a => a.park ? [a, a.park] : [a]).concat(summerLanes())
      const expected = areas.reduce((sum, a) => sum + Math.round(crowd * a.people.length), 0)
      const result = frame(2, {crowd, edition})
      assert.equal(result.triangles, expected * 2)
      assert.equal(result.calls, areas.filter(a => Math.round(crowd * a.people.length) > 0).length)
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

test('în parc ambele sensuri rămân pe alee, iar prietenii în fâșia lor', () => {
  for (const seed of [0, 0.354, 0.926]) {
    const areas = zones(() => seed)
    const lane = areas[9].park, friends = areas[3].park
    assert(lane.people.length > 30 && lane.people.every(p => p.track))
    assert.equal(friends.people.length, 7)
    assert(friends.people.every(p => !p.track))
    for (const [area, xMin, xMax, zMin, zMax] of [
      [lane, -54, -9, -111, -103], [friends, -33, -28, -48, -38],
    ]) {
      let east = 0, west = 0
      for (let n = -120; n <= 120; n++) {
        const people = area.people
        for (const [i, p] of people.entries()) {
          if (p.track) walk(p, n * 0.41)
          const x = area.x + p.x, z = area.z + p.z
          assert(x > xMin + 0.75 && x < xMax - 0.75 && z > zMin + 0.75 && z < zMax - 0.75)
          if (Math.sin(p.yaw) > 0.99) east++
          if (Math.sin(p.yaw) < -0.99) west++
          for (let j = 0; j < i; j++) {
            assert(Math.hypot(p.x - people[j].x, p.z - people[j].z) >= 0.65)
          }
        }
      }
      if (area === lane) assert(east && west)
    }
  }
})

test('modelele au topologie constantă și cel puțin o talpă pe sol în orice interpolare', () => {
  const models = figures()
  assert.equal(models.length, 30)
  const lengths = new Set()
  for (const [style, poses] of models.entries()) {
    assert.equal(poses.length, 8)
    const {positions} = poses[0]
    assert(positions.length / 9 < 850)
    for (const [frame, a] of poses.entries()) {
      const b = poses[(frame + 1) % poses.length]
      assert.equal(a.positions.length, positions.length)
      assert.equal(a.colors.length * 3, positions.length)
      assert.equal(a.accents.length * 9, positions.length)
      assert(a.positions.every(Number.isFinite) && a.colors.every(Number.isFinite))
      const soles = new Set()
      for (let j = 1; j < positions.length; j += 3) {
        assert(a.positions[j] >= 0)
        // Un vârf la zero în ambele posturi rămâne acolo pe tot intervalul.
        if (a.positions[j] === 0 && b.positions[j] === 0) soles.add(Math.sign(a.positions[j - 1]))
      }
      assert.equal(soles.size, style < 24 ? 2 : 1)
      if (style >= 24) {
        const side = soles.has(-1) ? 0 : 1
        const progress = a.feet[side].z - b.feet[side].z
        lengths.add(Math.round(progress * 800))
        const p = layout[9].park.people.find(p => p.style === style)
        assert(Math.abs(progress * p.scale - p.track.speed * Math.PI / (4 * p.rate)) < 1e-8)
      }
    }
  }
  assert.equal(lengths.size, 6)
})

test('fiecare imagine din atlas are siluetă, contur filtrat și margini transparente', () => {
  const {groups} = fixture()
  const {data, width, height} = groups[0].getObjectByName('Siluete la distanță').material.map.image
  assert(data.byteLength <= 18 * 1024 ** 2)
  const w = width / (views * levels), h = height / rows
  for (let y = 0; y < height; y += h) {
    for (let x = 0; x < width; x += w) {
      let pixels = 0, border = 0
      for (let j = 0; j < h; j++) {
        for (let i = 0; i < w; i++) {
          const pixel = ((y + j) * width + x + i) * 4
          if (data[pixel + 3]) {
            assert(i && j && i < w - 1 && j < h - 1)
            pixels++
          } else if (data[pixel] || data[pixel + 1] || data[pixel + 2]) border++
        }
      }
      assert(pixels > 65 && border > 0)
    }
  }
})

test('la mers, talpa de sprijin și umbra ei rămân pe loc în lungul aleii', () => {
  const {groups, view, frame} = fixture()
  const lane = layout[9].park
  const p = lane.people[0]
  const group = groups[9].getObjectByName(lane.label)
  const options = {edition: 'park', night: 0.45, crowd: 0.01}
  const period = 2 * Math.PI / p.rate
  let time = (0.25 - p.phase / (2 * Math.PI)) * period
  for (let n = 0; n < 100; n++, time += period) {
    walk(p, time)
    if (Math.abs(p.x) < 14) break
  }
  assert(Math.abs(p.x) < 14)
  const x = lane.x + p.x, z = lane.z + p.z
  view(x, 1.6, z + 4, x, 1, z)
  let support
  for (const fraction of [0.03, 0.11, 0.24, 0.34, 0.47]) {
    const t = time + fraction * period
    const result = frame(t, options)
    assert.deepEqual(frame(t, options), result)
    const body = group.getObjectByName('Figuri articulate').geometry
    const shadow = group.getObjectByName('Umbre de contact').geometry
    assert.equal(shadow.drawRange.count, 12)
    const positions = body.attributes.position, ground = shadow.attributes.position
    let min = Infinity, max = -Infinity
    for (let i = 0; i < body.drawRange.count; i++) {
      if (positions.getY(i) !== 0) continue
      min = Math.min(min, positions.getX(i))
      max = Math.max(max, positions.getX(i))
    }
    const center = (min + max) / 2
    support ??= center
    assert(Math.abs(support - center) < 0.00001)
    assert(Math.abs((ground.getX(4) + ground.getX(6)) / 2 - center) < 0.00001)
    for (let i = 0; i < 8; i++) assert.equal(ground.getY(i), 0)
  }
  assert.equal(frame(time, {...options, crowd: 0}).calls, 0)
})

test('în plan mediu, balansul păstrează proiecția punctului de sprijin la schimbarea elevației', () => {
  const {groups, view, frame} = fixture()
  const area = layout[3].park, p = area.people[0]
  const group = groups[3].getObjectByName(area.label)
  const x = area.x + p.x, z = area.z + p.z
  const mesh = group.getObjectByName('Siluete la distanță')
  for (const degrees of [0, 8.9, 9.1, 26.9, 27.1, 53, 78, 89]) {
    const pitch = degrees * Math.PI / 180
    const up = Math.cos(pitch), tilt = Math.sin(pitch)
    view(x, 0.04 + pivot * p.scale + 34 * tilt, z + 34 * up, x, 0.04 + pivot * p.scale, z)
    for (const t of [0, 0.8]) {
      frame(t, {edition: 'park', crowd: 0.1})
      assert(mesh.visible && mesh.geometry.drawRange.count === 6)
      const {position, uv} = mesh.geometry.attributes
      const column = Math.round(uv.getX(0) * views * levels)
      const elevation = Math.floor(column / views) * pitchStep
      const point = i => new T.Vector3().fromBufferAttribute(position, i)
      const middle = point(0).lerp(point(2), 0.5)
      const foot = middle.addScaledVector(point(0).sub(point(3)), pivot * Math.cos(elevation) / (2 * span))
      assert(Math.abs(foot.x - p.x) < 1e-6)
      assert(Math.abs(foot.y * up - (foot.z - p.z) * tilt) < 1e-6)
    }
  }
})

test('completările moștenesc editările și dispar integral la schimbarea ediției', () => {
  const {groups, view, frame} = fixture()
  view(0, 550, 60, 0, 0, 0)
  for (const index of [3, 9]) {
    const parent = groups[index], area = layout[index].park
    const child = parent.getObjectByName(area.label)
    frame(0, {edition: 'park'})
    assert(child.parent.visible)
    const world = child.getWorldPosition(new T.Vector3())
    assert(world.distanceTo(new T.Vector3(area.x, 0.04, area.z)) < 1e-6)
    parent.position.x += 2
    parent.rotation.y = Math.PI / 2
    frame(0, {edition: 'park'})
    const expected = new T.Vector3(parent.position.x + area.z - layout[index].z, 0.04,
      parent.position.z - area.x + layout[index].x)
    assert(child.getWorldPosition(world).distanceTo(expected) < 1e-6)
    parent.visible = false
    frame(0, {edition: 'park'})
    assert(!child.parent.visible)
    parent.visible = true
    frame(0, {edition: 'park'})
    assert(child.parent.visible)
    frame(0, {edition: 'festival'})
    assert(!child.parent.visible)
  }
})

test('bugetul de geometrie la apus, la densitate maximă', t => {
  const {view, frame} = fixture()
  for (const [edition, camera] of [
    ['festival', [0, 550, 60, 0, 0, 0]],
    ['festival', [-106, 8, 134, -106, 0, 108]],
    ['festival', [-140, 38, 158, -140, 0, 48]],
    ['park', [0, 550, 60, 0, 0, 0]],
    ['park', [-53, 1.64, -107, -23, 1.38, -107]],
    ['park', [-30.5, 2, -36, -30.5, 1.2, -43]],
  ]) {
    view(...camera)
    for (const quality of ['high', 'low']) {
      const {calls, bodies, triangles} = frame(3.43, {edition, quality, night: 0.45})
      assert(bodies <= (quality === 'high' ? 40 : 16) * 850)
      t.diagnostic(`${edition} (${camera.slice(0, 3).join(', ')}) ${quality} · ${calls} apeluri, ${triangles} triunghiuri`)
    }
  }
})
