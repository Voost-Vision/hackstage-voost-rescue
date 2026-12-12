import assert from 'node:assert/strict'
import { test } from 'node:test'
import * as T from 'three'
import { frames } from './cadre.mjs'
import { measure } from './comparatie.mjs'
import reference from './referinta-76b3792.json' with {type: 'json'}

test('O cameră sintetică independentă se recuperează din opt repere', () => {
  const frame = structuredClone(frames[0])
  const model = reference.arena
  const camera = new T.PerspectiveCamera(
    T.MathUtils.radToDeg(2 * Math.atan(frame.height / (1.6 * frame.width))), frame.width / frame.height
  )
  camera.position.set(-11, frame.eye, 65)
  const euler = new T.Euler(-0.035, 0.145, -0.02, 'ZXY')
  camera.quaternion.setFromEuler(euler).invert()
  camera.updateMatrixWorld()
  for (const [id, point] of Object.entries(frame.points)) {
    if (!Array.isArray(point)) continue
    const p = new T.Vector3(...model[id]).project(camera)
    frame.points[id] = [(1 + p.x) * frame.width / 2, (1 - p.y) * frame.height / 2]
  }
  const {pose, scores} = measure(frame, model)
  const expected = [-11, 65, ...[euler.y, euler.x, euler.z].map(T.MathUtils.radToDeg)]
  pose.forEach((v, i) => assert.ok(Math.abs(v - expected[i]) < 0.00001))
  assert.ok(scores.cameră.max < 0.00001 && scores.colțuri.max < 0.00001)
})

test('Un colț în afara calibrării și o margine de disc greșite nu mută camera', () => {
  const frame = structuredClone(frames[0])
  const before = measure(frame, reference.arena)
  frame.points.L2KT[0] += 300
  frame.points.DL += 400
  const after = measure(frame, reference.arena)
  assert.deepEqual(after.pose, before.pose)
  assert.ok(after.scores.colțuri.max > 200 && after.scores.disc.max > 250)
})

test('Datele de bază păstrează discul, aripile și frontonul din 76b3792', () => {
  assert.deepEqual(reference.arena.D, [14.45,14.45,19,-2.96])
  assert.deepEqual(reference.arena.L2OT, [-34.4,18.56,-1.68])
  assert.deepEqual(reference.central.arc[12], [0,18.29,-2])
  assert.deepEqual(reference.central.RMOT, [21.33,6.45,-2.05])
})
