import {stageLights} from './lights.mjs'
import * as T from '../../festival/node_modules/three/build/three.module.js'
import {makeMesh} from '../viewer/geometry.mjs'
import {create as crowd} from '../../festival/sectors/crowd/index.js'
import {flood} from '../../festival/fotometrie.js'
import survey from '../../festival/analiza/masuratori.json' with {type:'json'}
import {dress} from './surfaces.mjs'

// Aceleași chei pe care le urmăresc festival/labels.js și festival/effects.js.
// Ordinea celorlalte grupuri este cea a inventarului CAD.
const slots={
  edge:{1:'edge-berarie-scena',2:'edge-parcare'},
  main:{1:'main-scena'},
  arena:{0:'arena-podium',4:'arena-est-podium'},
  street:{0:'street-mancare-1',22:'street-fool-scena',23:'street-piateta'},
  rides:{0:'rides-roata',6:'rides-rampe',7:'sport-glob-01'},
  commons:{2:'edge-camping',8:'com-autobuz',9:'com-eclipse',10:'com-pergola'}
}
const sectorOf=g=>{
  if(g.id.startsWith('sport-glob-'))return 'rides'
  if(['edge-camping','edge-corturi','edge-glamping'].includes(g.id)||g.sector==='sports')return 'commons'
  return g.sector==='coast'?'terrain':g.sector
}
const court=g=>/^sport-(baza|padel|perete|baschet|galerii)/.test(g.id)
function inventory(groups){
  const sectors={}
  for(const g of groups){
    const target=sectors[sectorOf(g)]??=[]
    if(court(g)&&g.id!=='sport-baza')continue
    target.push({id:g.id,label:court(g)?'Padel și baschet':g.name,
      parts:court(g)?groups.filter(court):[g]})
  }
  for(const [key,pins] of Object.entries(slots)){
    const list=sectors[key]
    for(const [index,name] of Object.entries(pins)){
      const old=list.findIndex(a=>a.id===name)
      if(old<0||index>=list.length)throw Error('Lipsește reperul CAD '+name)
      ;[list[index],list[old]]=[list[old],list[index]]
    }
  }
  return sectors
}

function center(g){
  const [x,z,,u,t]=g.bounds
  if(g.id==='sport-glob-01')return [-165,0,40]
  if(g.id==='edge-leagane')return [-113,0,-129]
  return [(x+u)/2,0,(z+t)/2]
}

// Janta se rotește în jurul butucului. Translația unei cabine este cea
// a punctului de suspensie, fără înclinarea podelei.
function wheel(group){
  const [x,,h]=group.parts[0].args[0]
  const radius=Math.max(...group.parts.filter(p=>p.kind==='hoop').map(p=>p.args[1]))
  return {x,h,radius}
}

function populate(root,edit,items,hub){
  const ticks=[]
  for(const {parts,label} of items){
    const pivot=new T.Group(),local=new T.Group()
    pivot.position.fromArray(center(parts[0]))
    local.position.copy(pivot.position).negate()
    pivot.add(local)
    // Etichetele și selecția respectă ediția fără a suprascrie opțiunea „Ascunde”.
    if(parts.length===1&&parts[0].edition!=='both'){
      const variant=new T.Group()
      root.add(variant);variant.add(pivot)
      ticks.push((_,state)=>{variant.visible=parts[0].edition===state.edition})
    }else root.add(pivot)
    edit(label,pivot)
    if(court(parts[0])){
      const plane=new T.Group()
      plane.name='Grila survolului'
      plane.position.fromArray(survey.offset);plane.rotation.y=Math.PI
      plane.userData.noExport=true;local.add(plane)
    }
    for(const g of parts){
      const layer=new T.Group()
      layer.name=g.id;local.add(layer)
      const actions=[]
      const light=stageLights(g.id,layer)
      if(light)actions.push(light)
      const add=piece=>{
        const mesh=makeMesh(piece)
        if(court(g)){
          // Profilul fotometric din studio este definit în axele terenurilor.
          const origin=new T.Vector3().fromArray(survey.offset)
          mesh.geometry.translate(-origin.x,-origin.y,-origin.z).rotateY(Math.PI)
          mesh.position.copy(origin);mesh.rotation.y=Math.PI
          const rig=flood(mesh.material,new T.MeshBasicMaterial())
          mesh.material=rig.material
          actions.push((_,state)=>rig.update(state))
        }else{
          const update=dress(mesh,piece)
          if(update)actions.push(update)
        }
        layer.add(mesh)
        return mesh
      }
      if(g.id==='rides-cabine'){
        for(let i=0;i<20;i++){
          const cab=add({...g,parts:g.parts.slice(4*i,4*i+4)})
          const angle=Math.PI*i/10
          actions.push(t=>{
            const a=t*.083
            cab.position.set(hub.radius*(Math.sin(angle+a)-Math.sin(angle)),
              hub.radius*(Math.cos(angle)-Math.cos(angle+a)),0)
          })
        }
      }else if(g.id==='rides-roata'){
        const rim=add(g),carrier=new T.Group()
        layer.add(carrier);carrier.add(rim)
        carrier.position.set(hub.x,hub.h,(g.bounds[1]+g.bounds[4])/2)
        rim.position.copy(carrier.position).negate()
        actions.push(t=>carrier.rotation.z=t*.083)
      }else if(g.id==='edge-leagane'){
        const rig=new T.Group(),chairs=add(g)
        layer.add(rig);rig.add(chairs)
        rig.position.copy(pivot.position);chairs.position.copy(rig.position).negate()
        actions.push(t=>rig.rotation.y=t*.39)
      }else add(g)
      ticks.push((time,state)=>{
        layer.visible=g.edition==='both'||g.edition===state.edition
        if(layer.visible&&pivot.visible)for(const fn of actions)fn(time,state)
      })
    }
  }
  return (time,state)=>{for(const tick of ticks)tick(time,state)}
}

// Studioul înscrie pozițiile editabile în momentul creării fiecărui sector.
// Reconstruim regia inițială din aceleași chei, fără transformările decorului vechi.
export function cadModules(groups,objects){
  const hub=wheel(groups.find(g=>g.id==='rides-roata'))
  const factories=Object.fromEntries(Object.entries(inventory(groups)).map(([id,list])=>[
    id,({root,edit})=>populate(root,edit,list,hub)
  ]))
  factories.crowd=crowd
  return Object.fromEntries(Object.entries(factories).map(([id,factory])=>[id,ctx=>{
    let n=0
    return factory({...ctx,edit:(name,node)=>{
      objects.push({key:id+'-'+n++,position:[0,0,0],angle:0,visible:node.visible})
      ctx.edit(name,node)
    }})
  }]))
}
