import assert from 'node:assert/strict'
import { test } from 'node:test'
import * as T from 'three'
import { create } from './index.js'
import { caption, finish, sign, uv } from './atlas.js'
import { measure, plane } from './masuratori.mjs'
import { front, market, food, cafe, fashion, north, lane, crescent, south } from './market.js'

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
  for(const {geometry,material,visible} of meshes) {
    if(visible && material.visible) total+=Math.min(geometry.drawRange.count,geometry.index.count)/3
  }
  return total
}

test('geometrie finită în cele două amprente, culoare libere pe toată înălțimea',()=>{
  assert.equal(stands.size,24)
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
      if(l<1 && s> -100) assert.fail('Intră peste cinema sau cupole '+bounds())
      if(Math.max(p.y,q.y,r.y)<.04) continue
      if((l<235 && e> -25 && n< -23 && s> -35) ||
         (l<50 && e>37 && n<49 && s> -152)) assert.fail('Obstacol '+bounds())
    }
  }
})

test('la 1,66 m se vede panoul de înghețată și pavajul este la 25 mm',t=>{
  camera.position.set(95,1.66,-28)
  camera.lookAt(78,2.47,-37.4)
  camera.updateMatrixWorld()
  frame(8,1)
  const matrix=new T.Matrix4().multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse)
  const frustum=new T.Frustum().setFromProjectionMatrix(matrix)
  const visible=meshes.filter(o=>o.visible && o.material.visible && frustum.intersectsObject(o))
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
  let peak=0, calls=0, where
  for(let x=-38;x<=252;x++) for(let z=-186;z<=49;z++){
    camera.position.set(x,1.66,z)
    frame(0,1)
    const total=triangles()
    calls=Math.max(calls,meshes.filter(o=>o.visible && o.material.visible).length)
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
  t.diagnostic(JSON.stringify({meshes:meshes.length,calls,peak,where,close,low,far}))
  assert.ok(calls<70 && peak<90000)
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
  edited.visible=true
  edited.rotation.y=0
  edited.position.x=83
  root.updateMatrixWorld(true)
})

test('83 de identificatori distincți, cu numerele complete pe fiecare categorie și ID-urile inițiale',()=>{
  const vendors=[...front,...market]
  assert.equal(new Set(vendors.map(o=>o.name)).size,83)
  for(const [kind,start,count] of [[food,1,48],[cafe,49,8],[fashion,1,27]]){
    assert.deepEqual(vendors.filter(o=>o.kind===kind).map(o=>o.number).sort((a,b)=>a-b),
      Array.from({length:count},(_,i)=>start+i))
  }
  assert.deepEqual([...stands.keys()].slice(0,18),[
    'NISIP FIN','VAL DE SEARĂ','JAR ȘI SARE','CAISĂ','MAREA MICĂ','ORA ALBASTRĂ',
    'FRUNZĂ','COAJĂ','SÂMBURE','LUNĂ PLINĂ','FOC DOMOL','ROUĂ','FELIE DE SOARE',
    'VIOREA','ZORI DE ZI','CIMBRU','STROP','SPUMĂ DE MARE'
  ].map(name=>'Stand · '+name))
  for(const [i,vendor] of vendors.entries()) assert.equal(vendor.id,i)
})

test('amprentele tarabelor și ale standurilor sunt disjuncte',()=>{
  // Proiecții pe normalele a două dreptunghiuri orientate, inclusiv copertine.
  const footprints=[...front,...market].map(({x,z,width,depth=8.83,angle=z< -29?0:Math.PI,name})=>{
    const u=new T.Vector2(Math.cos(angle),-Math.sin(angle))
    const v=new T.Vector2(Math.sin(angle),Math.cos(angle))
    const points=[]
    for(const a of [-1,1]) for(const b of [-depth,1.9]) {
      points.push(new T.Vector2(x,z).addScaledVector(u,a*(width/2+.14)).addScaledVector(v,b))
    }
    return {points,u,v,name}
  })
  for(const [i,a] of footprints.entries()) for(const b of footprints.slice(0,i)){
    assert.ok([a.u,a.v,b.u,b.v].some(axis=>{
      const A=a.points.map(p=>axis.dot(p)), B=b.points.map(p=>axis.dot(p))
      return Math.max(...A)<=Math.min(...B) || Math.max(...B)<=Math.min(...A)
    }),a.name+' / '+b.name)
  }
})

test('cadrele noi au deschidere spre firme și spre ambele scene, în fiecare ediție',()=>{
  const ray=new T.Raycaster()
  for(const [label,eye,target] of [
    [north,[67,2.1,-145],[78,3.535,-163.048]],
    [north,[98,2,-141],[106,3.535,-128.752]],
    [lane,[122,2,-72.6],[113.5,3.535,-57.552]],
    [crescent,[199,4.5,-52],[212.835,3.535,-68.689]],
    [south,[211,3.5,15],[194.352,3.535,19.6]],
    ['Amfiteatrul The Fool',[145,7.3,14],[155,6.285,45.41]],
    ['Piațeta Nibiru',[151,4.7,10.5],[131.35,2.375,6]]
  ]){
    camera.position.fromArray(eye)
    camera.lookAt(...target)
    camera.updateMatrixWorld()
    for(const edition of ['park','festival']){
      frame(12,.75,edition)
      ray.setFromCamera(new T.Vector2(),camera)
      const [hit]=ray.intersectObjects(solids,false)
      assert.ok(hit?.object.parent===stands.get(label) && hit.point.distanceTo(new T.Vector3(...target))<.01,
        label+' '+hit?.object.parent.name+' '+hit?.point.toArray())
    }
  }
})

test('panourile comerciale indică produse sau categorii, fără numele din editor',()=>{
  const vendors=[...front,...market]
  const ids=new Set(vendors.map(shop=>shop.name))
  for(const shop of vendors){
    assert.ok(!ids.has(caption(shop)))
    assert.equal(caption(shop),shop.food ?? shop.kind.toUpperCase())
  }
  assert.equal(caption(front[3]),'ÎNGHEȚATĂ')
})

test('la nivelul ochilor se văd coloanele, meniul și peretele scenei în ambele ediții',()=>{
  const ray=new T.Raycaster()
  for(const edition of ['festival','park']){
    for(const [x,z,name,depth] of [
      [82,-28,'Terasele de est',-19.54],
      [110,-28,'Terasele de est',-19.54],
      [161,-28,'Terasele de est',-19.54],
      [196,-28,'Terasele de est',-19.54],
      [83+18*.69*.218,-28,'Stand · CAISĂ',-38.945],
      [150,35,'Amfiteatrul The Fool',45.54]
    ]){
      camera.position.set(x,1.66,z)
      frame(0,.45,edition)
      ray.set(camera.position,new T.Vector3(0,0,Math.sign(depth-z)))
      const [hit]=ray.intersectObjects(solids,false)
      assert.equal(hit?.object.parent.name,name)
      const delta=Math.abs(hit.point.z-depth)
      if(name==='Terasele de est') assert.ok(delta>.45 && delta<.65)
      else assert.ok(delta<.003)
    }
  }
})

test('omografia păstrează colțurile și respinge o fațadă fără arie',()=>{
  const corners=[[11,7],[105,9],[122,95],[19,97]]
  const project=plane(corners)
  for(const [i,[x,y]] of [[0,0],[1,0],[1,1],[0,1]].entries()){
    const [a,b]=project(x,y)
    assert.ok(Math.hypot(a-corners[i][0],b-corners[i][1])<1e-8)
  }
  assert.throws(()=>plane([[1,0],[2,0],[3,0],[4,0]]),/degenerat/)
})

test('reproiecția geometriei și a pasului din texturile emise',async()=>{
  const {holes,screen,theater:[front,oblique],restaurant,periods,shade}=await measure()
  assert.deepEqual(holes,{columns:110,rows:34})
  assert.ok(Math.abs(screen.width-6.3)<1e-5)
  assert.ok(front.corners.max<5 && front.edges.max<5)
  assert.ok(oblique.corners.max<23 && oblique.edges.max<25)
  assert.equal(restaurant.px.length,16)
  assert.ok(restaurant.max<9)
  assert.ok(periods.trim.meanError<.5 && periods.counter.meanError<.25)
  assert.ok(shade.day.mean<16 && shade.aerial.mean<6)
  assert.ok(shade.hemX>415 && shade.hemX<450 && shade.hemError<5)
  assert.ok(shade.videoDelta<.1)
})

test('harta liniară distinge pânza de aluminiu și păstrează textele separate',()=>{
  const body=stands.get('Amfiteatrul The Fool').children[0]
  const {roughnessMap,metalnessMap,emissiveMap}=body.material
  assert.equal(roughnessMap,metalnessMap)
  assert.equal(roughnessMap.colorSpace,T.NoColorSpace)
  const sample=(id,channel)=>{
    const {width,height,data}=roughnessMap.image
    const [u,v,s,t]=uv[id]
    return data[(Math.floor((v+t)*height/2)*width+Math.floor((u+s)*width/2))*4+channel]
  }
  assert.ok(sample(finish.linen,1)>sample(finish.aluminium,1))
  assert.ok(sample(finish.aluminium,2)>sample(finish.linen,2))
  const signs=Array.from({length:front.length+market.length+2},(_,i)=>sign(i))
  assert.ok(Object.values(finish).every(id=>!signs.includes(id)))
  const [u,v,s,t]=uv[finish.bar]
  const {width,height,data}=emissiveMap.image
  let lit=0
  for(let y=t*height;y<v*height;y++) for(let x=u*width;x<s*width;x++){
    const i=4*(width*y+x)
    if(data[i]>200 && data[i+2]>130) lit++
  }
  assert.ok(lit>300)
})

test('frontul dinspre exterior rămâne pe scenă și urmează pivotul The Fool',()=>{
  const stage=stands.get('Amfiteatrul The Fool')
  const ray=new T.Raycaster()
  assert.equal([...stands.keys()][22],stage.name)
  assert.ok(stage.children[0].geometry.boundingBox.min.z>=-5.156)
  for(const angle of [Math.PI,.41]){
    stage.rotation.y=angle
    stage.updateMatrixWorld(true)
    const origin=stage.localToWorld(new T.Vector3(1,6.115,-13))
    const goal=stage.localToWorld(new T.Vector3(1,6.115,-4.978))
    ray.set(origin,goal.clone().sub(origin).normalize())
    const [hit]=ray.intersectObject(stage.children[0])
    assert.ok(hit && hit.point.distanceTo(goal)<1e-4)
  }
  stage.rotation.y=Math.PI
  stage.updateMatrixWorld(true)
})

test('șapte cote de acoperiș sunt prezente în geometria exportabilă',async()=>{
  const heights=(await import('../../analiza/inaltimi.json',{with:{type:'json'}})).default
  const samples=[
    ['turcoaz_vest',64,-59],['turcoaz_est',74,-59],['turcoaz_sud',86,-45],
    ['turcoaz_sud_vest',57,-44],['lamela',105,-46],['galben',110.35,-82],
    ['terasa_nord',106,-126]
  ]
  assert.deepEqual(samples.map(p=>p[0]).sort(),Object.keys(heights).filter(k=>heights[k].retained).sort())
  for(const [name,x,z] of samples) {
    const ray=new T.Raycaster(new T.Vector3(x,16,z),new T.Vector3(0,-1,0))
    const [hit]=ray.intersectObjects(solids,false)
    const h=heights[name].fit.q_m[1]
    assert.ok(hit&&Math.abs(hit.point.y-h)<.001,name+' · '+hit?.point.y+' m')
    assert.ok(Math.abs(h-heights[name].check.q_m[1])<=.5,name)
  }
})
