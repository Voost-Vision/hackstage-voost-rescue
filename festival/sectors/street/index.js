import * as T from 'three'
import { falloff, storefronts } from './atlas.js'
import { gardens, northCourt, textileCourt, eastCourt } from './courts.js'
import { crescent, lane, market, north, south } from './market.js'
import { stalls } from './stalls.js'
import { comedy, square, titles } from './stages.js'
import { terraces } from './garden.js'
import { Block, effects } from './mesh.js'
import { level, plaza } from './pavement.js'
import { buildShop, shops } from './shops.js'

export function create({root, edit, rng}) {
  const materials={cladding:storefronts([...shops,...market,...titles],rng),...effects(falloff())}
  const levels=[]
  plaza(root,rng)
  function group(label,x=0,z=0,angle=0) {
    const obj=new T.Group()
    obj.name=label
    obj.position.set(x,level,z)
    obj.rotation.y=angle
    root.add(obj)
    return obj
  }
  for(const shop of shops) {
    const stand=group('Stand · '+shop.name,shop.x,shop.z,shop.z<-29?0:Math.PI)
    const block=new Block()
    buildShop(block,shop,rng)
    block.mount(stand,materials,levels,{distance:25,cast:true})
    edit(stand.name,stand)
  }
  for(const [label,distance,build] of [
    ['Terasele de vest',12,b=>terraces(b,true,rng)],
    ['Terasele de est',14,b=>terraces(b,false,rng)],
    ['Grădinile laterale',10,b=>gardens(b,rng)]
  ]) {
    const block=new Block()
    build(block)
    block.mount(group(label),materials,levels,{distance})
  }

  // După cele 18 ID-uri ale studioului, o singură editare pe ansamblu.
  // Amplasamentele vitrinelor sunt în grila globală, pivotul pe pavaj.
  for(const [zone,x,z,court] of [
    [north,34,-143,northCourt],[lane,115,-69,textileCourt],
    [crescent,222,-12,eastCourt],[south,190,19,null]
  ]) {
    const block=new Block(), pivot=group(zone,x,z)
    block.at(-x,-z,0,()=>{
      stalls(block,zone)
      if(court) court(block,rng)
    })
    block.mount(pivot,materials,levels,{distance:12,cast:true})
    edit(zone,pivot)
  }
  const firstTitle=shops.length+market.length
  for(const [label,x,z,angle,build,id] of [
    ['Amfiteatrul The Fool',155,41,Math.PI,comedy,firstTitle],
    ['Piațeta Nibiru',133,6,Math.PI/2,square,firstTitle+1]
  ]) {
    const block=new Block(), pivot=group(label,x,z,angle)
    build(block,id)
    block.mount(pivot,materials,levels,{distance:30,cast:true})
    edit(label,pivot)
  }
  const eye=new T.Vector3(), local=new T.Vector3()
  return (_time,{night,camera,quality})=>{
    const dusk=T.MathUtils.smoothstep(night,.12,.94)
    materials.cladding.emissiveIntensity=.08+1.65*dusk
    materials.glow.opacity=.44*dusk
    materials.glow.visible=dusk>0
    camera.getWorldPosition(eye)
    for(const {mesh,distance,count,shadow} of levels) {
      mesh.worldToLocal(local.copy(eye))
      const geo=mesh.geometry
      const range=quality==='high'?distance:distance*.35
      const gap=geo.boundingBox.distanceToPoint(local)
      const near=gap<range
      if(shadow) shadow.visible=gap<(quality==='high'?34:22)
      geo.setDrawRange(0,near?geo.index.count:count)
    }
  }
}
