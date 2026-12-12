import test from 'node:test'
import assert from 'node:assert/strict'
import { ShaderLib } from '../../festival/node_modules/three/build/three.module.js'
import { makeMesh } from '../viewer/geometry.mjs'
import { dress } from './surfaces.mjs'

const box = color => ({ kind: 'box', args: [3,5,1,6,.1,2,45], color })
function sample(id, ...colors) {
  const group = { id, sector: id.split('-')[0], parts: colors.map(box) }
  const mesh = makeMesh(group)
  const { material, geometry } = mesh
  const original = mesh.matrix.clone()
  const attributes = Object.keys(geometry.attributes)
  const before = geometry.attributes.color.array.slice()
  const update = dress(mesh, group)
  const shader = { ...ShaderLib.standard, uniforms: {} }
  material.onBeforeCompile(shader)
  update?.(5, { night: 1, lamps: 1, edition: 'festival', quality: 'high' })
  assert.equal(mesh.material, material)
  assert.ok(material.clone().isMeshStandardMaterial && material.vertexColors)
  assert.equal(mesh.geometry, geometry)
  assert.deepEqual(Object.keys(geometry.attributes), attributes)
  assert.deepEqual(geometry.attributes.color.array, before)
  assert.equal(mesh.children.length, 0)
  mesh.updateMatrix()
  assert.ok(mesh.matrix.equals(original))
  return { shader, update, key: material.customProgramCacheKey(), before, version: material.version, material }
}

test('LED și structură metalică rămân pe același mesh, cu mască RGB liniară', () => {
  const { shader, before, update, material, version } = sample('arena-disc', '#4468d6', '#263748')
  const { cadPaint, cadFrame } = shader.uniforms
  assert.deepEqual([...cadPaint.value.slice(0,3)], [...before.slice(0,3)])
  assert.equal(cadPaint.value[3], -1)
  assert.ok(cadPaint.value.slice(4).every(v => v === 0))
  assert.deepEqual(cadFrame.value.toArray(), [5,1,1,1])
  update(2, { night: 0, lamps: 0, edition: 'park', quality: 'low' })
  assert.deepEqual(cadFrame.value.toArray(), [2,0,0,0])
  assert.equal(material.version, version)
})

test('aceeași sursă GLSL pentru ecrane diferite și pentru standuri cu sau fără firmă', () => {
  for (const [a,b] of [
    [sample('main-led-portret','#15a4ba'), sample('arena-aripi','#2154ac')],
    [sample('street-moda-1','#316070'), sample('street-cafea-49','#ffebc8')]
  ]) {
    assert.equal(a.key,b.key)
    assert.equal(a.shader.vertexShader,b.shader.vertexShader)
    assert.equal(a.shader.fragmentShader,b.shader.fragmentShader)
    assert.notEqual(a.shader.uniforms.cadFrame.value,b.shader.uniforms.cadFrame.value)
  }
})

test('apa se animă, pavajul și blaturile de aceeași culoare cu lămpile rămân statice', () => {
  assert.equal(typeof sample('coast-mare','#356f91').update, 'function')
  assert.equal(sample('street-pavaj','#ffedd6').update, undefined)
  assert.equal(sample('street-terase','#ffebc8').update, undefined)
  assert.equal(typeof sample('street-lampi','#ffebc8').update, 'function')
})
