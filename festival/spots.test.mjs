import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {experiences} from './spots.js';
import {materials} from './sectors/edge/geometry.js';
import {create as rides} from './sectors/rides/index.js';
import {zones} from './sectors/crowd/placement.js';

const root=new T.Group(),items=[];
const update=experiences(root,materials(()=>.23),(title,node)=>items.push({title,node}));
function snapshot(t,edition='festival'){
  update(t,{edition});
  root.updateMatrixWorld(true);
  const a=[];
  root.traverseVisible(o=>{
    if(!o.isMesh)return;
    a.push(...o.matrixWorld.elements);
    if(o.isInstancedMesh)a.push(...o.instanceMatrix.array);
  });
  return a;
}

test('Amprentele punctelor muzicale, fântâna, jocurile și platforma se încadrează în rezerve',()=>{
  const bounds=[
    [-118,-104,-36,-30],[221,237,-101,-93],[-98,-86,-156,-140],
    [-198,-150,-37,-29],[163,253,-185,-75],[-84,-26,-36,21],
    [232,252,133,180],[-465,-333,-357,-253],[-243,-205,-31,-5],[-113,-67,113,141],[251,272,-168,-98],[-101,-83,-34,-19],[191,209,52,54],
  ];
  snapshot(0,'park');
  assert.equal(items.length,bounds.length);
  for(const [i,{title,node}] of items.entries()){
    const [west,east,north,south]=bounds[i],box=new T.Box3();
    node.traverseVisible(o=>{
      if(!o.isMesh || o.userData.noExport)return;
      box.expandByObject(o,true);
      assert.ok(o.geometry.attributes.position.array.every(Number.isFinite));
      assert.ok(o.geometry.index.array.every(k=>k<o.geometry.attributes.position.count));
    });
    const {min,max}=box;
    assert.ok(min.x>=west && max.x<=east && min.z>=north && max.z<=south && min.y>=-.01,
      title+' '+JSON.stringify(box));
  }
});
test('Cărucioarele, jeturile și benzile luminoase revin la aceeași stare',()=>{
  const a=snapshot(1.7);
  assert.notDeepEqual(a,snapshot(4.5));
  assert.deepEqual(a,snapshot(1.7));
  for (const t of [-1,0,1.3,25,90])assert.ok(snapshot(t,'park').every(Number.isFinite));
  for(const {node} of items.slice(8,10))assert.ok(node.parent.visible);
  snapshot(1);
  for(const {node} of items.slice(8,10))assert.ok(!node.parent.visible);
  const bus=items[0].node;
  bus.position.x-=3;bus.visible=false;
  snapshot(0);
  assert.equal(bus.position.x,-114);assert.equal(bus.visible,false);
  bus.position.x+=3;bus.visible=true;
});
test('Terenul de joc lasă loc cupolei, pistelor și bazinului fântânii',()=>{
  const parent=new T.Group(),camera=new T.PerspectiveCamera();
  camera.position.set(233,2,83);
  let seed=5;
  const draw=rides({root:parent,edit(){},rng:()=>((seed=seed*16807%2147483647)/2147483647)});
  draw(0,{edition:'park',camera,quality:'high',night:.8});parent.updateMatrixWorld(true);
  const vertex=new T.Vector3(),world=new T.Matrix4();
  parent.getObjectByName('Pavilioanele de jocuri').traverseVisible(obj=>{
    if(!obj.isMesh||obj.material.transparent)return;
    const pos=obj.geometry.attributes.position;
    for(let i=0;i<(obj.count??1);i++){
      if(obj.isInstancedMesh){obj.getMatrixAt(i,world);world.premultiply(obj.matrixWorld)}
      else world.copy(obj.matrixWorld);
      for(let j=0;j<pos.count;j++){
        const {x,y,z}=vertex.fromBufferAttribute(pos,j).applyMatrix4(world);
        if(y<.15)continue;
        const ok=Math.hypot(x-233,z-83)>9.1 && Math.hypot(x-242,z-172)>6.91 &&
          (x<205.4 || x>216.5 || z<65.8 || z>93.3);
        assert.ok(ok,obj.name+' '+vertex.toArray());
      }
    }
  });
});
test('Figurația suplimentară respectă amprentele scenei și teraselor',()=>{
  const people=zones(()=>.354);
  for(const [k,left,right,north,south] of [[5,222,236,-93,-82],[6,-96,-88,-148,-138],
    [7,-237,-218,-125,-120],[8,141,149,1,10]]){
    const area=people[k];
    for(const p of area.people){
      const x=area.x+p.x,z=area.z+p.z;
      assert.ok(x>left&&x<right&&z>north&&z<south,area.label);
    }
  }
});
