import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {join} from 'node:path'
import {Group,Matrix4,Vector3} from '../../festival/node_modules/three/build/three.module.js'
import {cadModules} from './scene.mjs'

const atlas=process.env.CAD_ATLAS
test('Studioul reproduce ambele inventare și păstrează cabinele pe axele roții',
  {skip:!atlas&&'Necesită directorul CAD_ATLAS'},()=>{
    const {groups}=JSON.parse(readFileSync(join(atlas,'model.json'),'utf8'))
    const scene=new Group(),edits=[],updates=[]
    for(const [id,factory] of Object.entries(cadModules(groups,[]))){
      if(id==='crowd')continue
      const root=new Group()
      scene.add(root)
      const update=factory({root,edit:(_,node)=>edits.push(node)})
      updates.push((time,state)=>update(time,state))
    }
    function frame(edition,time=0){
      for(const update of updates)update(time,{edition,night:.48,quality:'low',lamps:1})
      scene.updateMatrixWorld(true)
      const meshes=[]
      scene.traverseVisible(node=>{if(node.userData.solids)meshes.push(node)})
      return meshes
    }
    for(const [edition,count] of [['festival',6407],['park',5858],['festival',6407]]){
      const meshes=frame(edition)
      const actual=new Map()
      for(const m of meshes){
        assert(m.matrixWorld.elements.every(Number.isFinite),m.name)
        actual.set(m.name,(actual.get(m.name)||0)+m.userData.solids)
        if(!m.name.startsWith('sport-')){
          const unit=new Matrix4()
          assert(m.matrixWorld.elements.every((x,i)=>Math.abs(x-unit.elements[i])<1e-8),m.name)
        }
      }
      const expected=groups.filter(g=>g.edition==='both'||g.edition===edition)
      assert.equal(actual.size,222)
      assert.deepEqual(actual,new Map(expected.map(g=>[g.id,g.parts.length])))
      assert.equal([...actual.values()].reduce((a,b)=>a+b),count)
    }
    const parts=groups.find(g=>g.id==='rides-roata').parts
    const pins=parts.filter(p=>p.kind==='beam'&&p.args[0][1]!==p.args[1][1])
    assert.equal(pins.length,20)
    const moving=frame('festival',11)
    const rim=moving.find(m=>m.name==='rides-roata')
    const cabins=moving.filter(m=>m.name==='rides-cabine')
    assert.equal(cabins.length,20)
    for(const [i,cabin] of cabins.entries()){
      const [x,z,h]=pins[i].args[0],pin=new Vector3(x,h,z)
      assert(pin.clone().applyMatrix4(rim.matrixWorld).distanceTo(pin.clone().applyMatrix4(cabin.matrixWorld))<1e-8)
      assert(new Vector3(0,1,0).transformDirection(cabin.matrixWorld).equals(new Vector3(0,1,0)))
      assert(cabin.position.length()>1)
    }
    const planet=edits.find(node=>node.getObjectByName('sport-glob-01'))
    assert.equal(planet.parent.visible,false)
    planet.visible=false
    assert(!frame('park').some(m=>m.name==='sport-glob-01'))
    assert.equal(planet.parent.visible,true)
  })
