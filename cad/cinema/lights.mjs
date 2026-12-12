import * as T from '../../festival/node_modules/three/build/three.module.js'
import {beams,lights} from '../../festival/sectors/main/lights.js'
import {projectors} from '../../festival/sectors/arena/light.js'
import {feather} from '../../festival/sectors/arena/textures.js'

// Numai efectele optice ale studioului, fără carcase de decor adăugate
// peste solidele parametrice. Se deplasează cu scena și lipsesc din GLB.
const noFixture=()=>{}
export function stageLights(id,layer){
  if(!['main-scena','arena-disc','arena-est-led'].includes(id))return
  const group=new T.Group()
  group.name='Lumină simulată'
  group.userData.noExport=true
  layer.add(group)
  if(id==='main-scena'){
    group.position.set(-140,.025,142)
    const {wash,update}=lights()
    let move
    wash(group,spot=>{
      move=beams({group,box:noFixture,neon:noFixture},spot)
      for(let i=-5;i<=5;i++)spot(i*10,.025,-3,19,24,i%2?0x49adff:0xff3262,true)
    })
    const cue=new T.Vector3()
    return (t,s)=>{update(s.night);move(t,s,cue)}
  }
  const main=id==='arena-disc'
  group.position.set(main?54:221,.025,main?155:-142)
  group.rotation.y=main?Math.PI:-Math.PI/4
  const additive={vertexColors:true,transparent:true,side:T.DoubleSide,forceSinglePass:true,
    depthWrite:false,toneMapped:false,blending:T.AdditiveBlending}
  const glow=new T.MeshBasicMaterial({...additive,map:feather()}),rays=new T.MeshBasicMaterial(additive)
  const move=projectors(group,{body:{box:noFixture},lights:{panel:noFixture}},{glow,rays},main)
  return (time,{night,edition})=>{
    glow.opacity=night*(.66+.22*Math.sin(time*1.6))
    rays.opacity=night**2*(edition==='festival'?.22:.14)
    move(time,night,edition==='festival')
  }
}
