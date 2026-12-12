import test from 'node:test';
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import * as T from 'three';
import {create} from './commons.js';
import {create as rides} from './sectors/rides/index.js';
import {detailsTour,places,pathAt} from './paths.js';
import {observation} from './observations.js';

const root=new T.Group(),items=new Map(),camera=new T.PerspectiveCamera();
let seed=55;
const config={root,edit:(name,node)=>{node.name=name;items.set(name,node)},rng:()=>((seed=seed*16807%2147483647)/2147483647)};
const draw=[rides(config),create(config)];
function frame(edition){
  for(const update of draw)update(5,{edition,camera,quality:'low',night:.34});
  root.updateMatrixWorld(true);
}
test('Varianta de vară permite editarea trenulețului și a pavilionului, separat de iulie',()=>{
  const train=items.get('Trenulețul promenadei'), blue=items.get('Pavilion albastru cu vele');
  assert.ok(train&&blue);
  for(const ed of ['park','festival','park']){
    frame(ed);
    const visible=new Set();root.traverseVisible(o=>visible.add(o.name));
    for(const n of [train.name,blue.name,'Culori și împrejmuire de vară'])assert.equal(visible.has(n),ed==='park');
    for(const n of ['Corturi clopot','Corturi'])assert.equal(visible.has(n),ed==='festival');
    assert.equal(visible.has('Terenul nordic de vară'),ed==='park');
    assert.equal(visible.has('Cești rotitoare'),false);
  }
  assert.ok(root.getObjectByName('Corturi clopot').count>0);
  assert.ok(root.getObjectByName('Corturi').count>0);
  train.visible=false;frame('park');assert.equal(train.visible,false);train.visible=true;
});

test('Turul de detaliu trece deasupra obiectelor filmate, fără salturi de cameră',()=>{
  const project=JSON.parse(readFileSync(new URL('./regie-detalii.json',import.meta.url)));
  assert.equal(project.settings.edition,'park');
  assert.equal(project.sequence,'mine');assert.equal(project.duration,36);
  assert.deepEqual(project.shots,detailsTour);
  assert.deepEqual(project.camera,detailsTour[0]);
  assert.equal(new Set(project.objects.map(o=>o.key)).size,96);
  frame('park');
  const box=new T.Box3().setFromObject(items.get('Pavilioanele de jocuri'),true);
  assert.ok(box.max.y>14&&box.min.x>130&&box.max.x<247);
  const scope=['Tobogane și cupolă albă','Fântâna sferică și copertinele','Pavilioanele de jocuri'].map(k=>items.get(k));
  const ray=new T.Raycaster(),up=new T.Vector3(0,1,0),pos=new T.Vector3(),prev=new T.Vector3();
  for(let i=0;i<=864;i++){
    const shot=pathAt(detailsTour,i/864);
    pos.fromArray(shot);
    if(i>0)assert.ok(prev.distanceTo(pos)<.62);
    prev.copy(pos);
    if(i%6===0){
      ray.set(pos,up);
      assert.equal(ray.intersectObjects(scope,true).length,0,'Obstacol în tur la '+i);
    }
  }
});

test('Cadrele revizuite au explicații în ghid, disponibile fără rețea',()=>{
  const all=places.flatMap(([,a])=>a.map(([key])=>key));
  for(const id of ['arena','main','essence','central','jocuri','escalada','gonflabile','tobogane','cupola',
      'umbrare','arcada','tren','vele','fantana','cinema','terenuri','corturi','comedie','planete']){
    assert.ok(all.includes(id),id);assert.notEqual(observation(id),observation(''),id);
    assert.doesNotMatch(observation(id),/https?:/);
  }
});
