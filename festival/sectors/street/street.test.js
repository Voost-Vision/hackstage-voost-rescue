import assert from 'node:assert/strict'
import { test } from 'node:test'
import * as T from 'three'
import { create } from './index.js'

const camera = new T.PerspectiveCamera(48,16/9,.08,780)
const root = new T.Group()
const stands = new Map()
const meshes = []
const solids = []
let seed = 123
const update = create({
  root,
  rng: () => (seed = Math.imul(seed,1664525)+1013904223 >>> 0) / 4294967296,
  edit(label,stand) {
    assert.equal(stand.parent,root)
    assert.equal(stand.position.y,.025)
    assert.ok(stand.isGroup && !stands.has(label))
    stands.set(label,stand)
  }
})
root.updateMatrixWorld(true)
root.traverse(o => {
  assert.ok(!o.isLight)
  if (!o.isMesh) return
  meshes.push(o)
  if (!o.userData.noExport) solids.push(o)
})

function frame(time,night,edition='festival',quality='high') {
  update(time,{night,camera,crowd:1,edition,quality})
}
function triangles() {
  let total=0
  for(const {geometry,material} of meshes) {
    if(material.visible) total+=Math.min(geometry.drawRange.count,geometry.index.count)/3
  }
  return total
}

test('geometrie finită în cele două amprente, culoare libere pe toată înălțimea',()=>{
  assert.equal(stands.size,18)
  const p=new T.Vector3(), q=new T.Vector3(), r=new T.Vector3()
  for(const mesh of meshes) {
    const {geometry,material,matrixWorld}=mesh
    if(material.transparent){
      assert.ok(mesh.userData.noExport && !material.depthWrite && material.forceSinglePass)
    }
    const {position,normal,color,uv}=geometry.attributes
    for(const attr of [position,normal,color,uv]) {
      assert.equal(attr.count,position.count)
      assert.ok(attr.array.every(Number.isFinite))
    }
    const vertex=(vec,i)=>vec.fromBufferAttribute(position,geometry.index.getX(i)).applyMatrix4(matrixWorld)
    for(let i=0;i<geometry.index.count;i+=3) {
      vertex(p,i)
      vertex(q,i+1)
      vertex(r,i+2)
      const l=Math.min(p.x,q.x,r.x), e=Math.max(p.x,q.x,r.x)
      const n=Math.min(p.z,q.z,r.z), s=Math.max(p.z,q.z,r.z)
      const bounds=()=>[mesh.parent.name,mesh.name,l,e,n,s].join(' ')
      if(!((l>=-38 && e<=252 && n>=-100 && s<=49) ||
           (l>=-85 && e<=157 && n>=-186 && s<=-102))) assert.fail(bounds())
      if(l< -22 && s> -42) assert.fail('Intră pe platoul principal '+bounds())
      if(Math.max(p.y,q.y,r.y)<.04) continue
      if((l<235 && e> -25 && n< -23 && s> -35) ||
         (l<50 && e>37 && n<49 && s> -152)) assert.fail('Obstacol '+bounds())
    }
  }
})

test('la 1,66 m se vede firma CAISĂ și pavajul este la 25 mm',t=>{
  camera.position.set(95,1.66,-28)
  camera.lookAt(78,2.47,-37.4)
  camera.updateMatrixWorld()
  frame(8,1)
  const matrix=new T.Matrix4().multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse)
  const frustum=new T.Frustum().setFromProjectionMatrix(matrix)
  const visible=meshes.filter(o=>o.material.visible && frustum.intersectsObject(o))
  const faces=visible.reduce((sum,{geometry:g})=>sum+Math.min(g.index.count,g.drawRange.count)/3,0)
  t.diagnostic(JSON.stringify({calls:visible.length,triangles:faces}))
  const ray=new T.Raycaster()
  for(const x of [81.7,83,84.3]) for(const y of [3.77,4.23]) {
    const point=new T.Vector3(x,y,-38.478)
    const ndc=point.clone().project(camera)
    assert.ok(Math.abs(ndc.x)<1 && Math.abs(ndc.y)<1)
    ray.set(camera.position,point.sub(camera.position).normalize())
    const [hit]=ray.intersectObjects(solids,false)
    assert.ok(hit?.object.parent===stands.get('Stand · CAISĂ'))
    assert.ok(Math.abs(hit.point.z+38.478)<.004)
  }
  for(const [x,z] of [[43.5,-29],[95,-28],[43,-112],[43,31]]) {
    ray.set(new T.Vector3(x,12,z),new T.Vector3(0,-1,0))
    const [hit]=ray.intersectObjects(solids,false)
    assert.ok(Math.abs(hit.point.y-.025)<1e-6)
  }
})

test('zi, apus, noapte și derulare înapoi cu aceleași grupuri în ambele ediții',()=>{
  camera.position.set(95,1.66,-28)
  const body=stands.get('Stand · CAISĂ').children[0]
  const glows=meshes.filter(o=>o.material.blending===T.AdditiveBlending)
  assert.ok(glows.length>0)
  const trial=(t,night,edition)=>{
    frame(t,night,edition)
    assert.ok([...stands.values()].every(o=>o.visible))
    assert.ok(glows.every(o=>o.material.visible===(night>0)))
    return [body.material.emissiveIntensity,glows[0].material.opacity,triangles()]
  }
  const day=trial(11,0,'festival')
  const dusk=trial(25,.45,'park')
  const night=trial(33,1,'park')
  for(const i of [0,1]) assert.ok(day[i]<dusk[i] && dusk[i]<night[i])
  assert.deepEqual(trial(11,0,'park'),day)
  assert.deepEqual(trial(33,1,'festival'),night)
})

test('buget pe grilă de 1 m, inclusiv volumele din spatele camerei',t=>{
  let peak=0, where
  for(let x=-38;x<=252;x++) for(let z=-186;z<=49;z++){
    camera.position.set(x,1.66,z)
    frame(0,1)
    const total=triangles()
    if(total>peak) {
      peak=total
      where=[x,z]
    }
  }
  camera.position.set(95,1.66,-28)
  frame(0,1)
  const close=triangles()
  frame(0,1,'park','low')
  const low=triangles()
  camera.position.set(95,250,-28)
  frame(0,1)
  const far=triangles()
  t.diagnostic(JSON.stringify({meshes:meshes.length,peak,where,close,low,far}))
  assert.ok(meshes.length<70 && peak<90000)
  assert.ok(close>low && low>far)
})

test('editarea unui stand rămâne locală și supraviețuiește schimbării ediției',()=>{
  const edited=stands.get('Stand · CAISĂ')
  const other=stands.get('Stand · VIOREA')
  const before=other.position.clone()
  edited.visible=false
  edited.rotation.y=.71
  edited.position.x+=2
  frame(102,1,'park')
  frame(1,0,'festival','low')
  assert.equal(edited.visible,false)
  assert.equal(edited.position.x,85)
  assert.equal(edited.rotation.y,.71)
  assert.ok(other.visible && other.position.equals(before))
})
