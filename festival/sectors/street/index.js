import * as T from 'three'
import { falloff, storefronts } from './atlas.js'
import { gardens, north } from './courts.js'
import { terraces } from './garden.js'
import { Block, effects } from './mesh.js'
import { level, plaza } from './pavement.js'
import { buildShop, shops } from './shops.js'

export function create({root, edit, rng}) {
  const materials={cladding:storefronts(shops,rng),...effects(falloff())}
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
    block.mount(stand,materials,levels,{distance:35,cast:true})
    edit(stand.name,stand)
  }
  for(const [label,distance,build,gap] of [
    ['Terasele de vest',12,b=>terraces(b,true,rng)],
    ['Terasele de est',14,b=>terraces(b,false,rng)],
    ['Grădinile laterale',7,b=>gardens(b,rng),[-52,-2]],
    ['Galeria de nord',25,b=>north(b,rng)]
  ]) {
    const block=new Block()
    build(block)
    // Curțile au două amprente separate de fronturile comerciale.
    block.mount(group(label),materials,levels,{distance,gap})
  }

  const eye=new T.Vector3(), local=new T.Vector3()
  return (_time,{night,camera,quality})=>{
    const dusk=T.MathUtils.smoothstep(night,.12,.94)
    materials.cladding.emissiveIntensity=.08+1.65*dusk
    materials.glow.opacity=.44*dusk
    materials.glow.visible=dusk>0
    camera.getWorldPosition(eye)
    for(const {mesh,distance,count,gap} of levels) {
      mesh.worldToLocal(local.copy(eye))
      const geo=mesh.geometry
      const range=quality==='high'?distance:distance*.35
      const between=gap && local.z>gap[0]+range && local.z<gap[1]-range
      const near=!between && geo.boundingBox.distanceToPoint(local)<range
      geo.setDrawRange(0,near?geo.index.count:count)
    }
  }
}
