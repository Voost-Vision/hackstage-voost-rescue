import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import model from './analiza/masuratori.json' with {type:'json'};
import repere from './analiza/repere.json' with {type:'json'};
import {sport} from './terenuri.js';
import {materials} from './sectors/edge/geometry.js';
import {residuals,cameraMatrix,flight,reference,mark,matchAspect,cameras,stations} from './perspectiva.js';
import {pathAt} from './paths.js';

const root=new T.Group();
let pivot;
const run=sport(root,materials(()=>.63),(label,node)=>pivot=node);
const plane=root.getObjectByName('Grila survolului');
const camera=new T.PerspectiveCamera();
function lens(shot,aspect=1){
  const a=matchAspect(shot,aspect);
  camera.position.fromArray(a);camera.aspect=aspect;
  camera.fov=a[6];camera.updateProjectionMatrix();
  cameraMatrix(camera,new T.Vector3().fromArray(a,3),a[7]);
}

test('Toate cele 48 de camere sunt recuperate pe traseu, inclusiv înclinarea',()=>{
  assert.equal(flight.length,48);assert.equal(cameras[0].frame,0);assert.equal(cameras.at(-1).frame,453);
  for(const [i,a] of flight.entries()){
    if(i>0)assert.ok(cameras[i].frame>cameras[i-1].frame);
    pathAt(flight,stations[i]).forEach((value,k)=>assert.ok(Math.abs(a[k]-value)<.00001));
  }
  assert.equal(cameras[stations.indexOf(mark)].frame,372);
  const old=reference.slice(0,7);
  assert.equal(pathAt([old,old],.2).length,7);
  assert.equal(pathAt([old,reference],.5)[7],reference[7]/2);
});

test('Controlul raportat la 1.080 px rămâne același pe telefon, pătrat și monitor',()=>{
  for(const aspect of [1,390/844,16/9,.28]){
    lens(reference,aspect);
    const rows=residuals(camera,plane);
    const errors=rows.map(o=>o.err).sort((a,b)=>a-b);
    assert.ok(errors[4]<1.3 && errors.at(-1)<2.06, errors.join());
    pivot.position.x+=1;
    assert.ok(Math.max(...residuals(camera,plane).map(o=>o.err))>7);
    pivot.position.x-=1;
  }
});

test('Marcajele de serviciu se proiectează ca în calculul optic în alte două vederi',()=>{
  for(const {frame,obs,predicted} of model.service){
    lens(cameras.find(c=>c.frame===frame).shot);
    const rows=residuals(camera,plane).slice(7);
    rows.forEach(({x,y},i)=>{
      assert.ok(Math.hypot(x-predicted[i][0],y-predicted[i][1])<.009);
      assert.ok(Math.hypot(x-obs[i][0],y-obs[i][1])<3.76);
    });
  }
});
test('Butucul estimat se proiectează și în cadrele omise la intersecția razelor',()=>{
  for(const [frame,u,v] of [[144,356,23],[198,508,28],[372,1035,76]]){
    lens(cameras.find(c=>c.frame===frame).shot);
    const d=point=>{
      const p=new T.Vector3(...point).project(camera);
      return Math.hypot((1+p.x)*540-u,(1-p.y)*540-v);
    };
    assert.ok(d(repere.butuc.xyz)<5.2);
    assert.ok(d([-141,21.7,-71])>95);
  }
});
test('Firmele și mobilierul dispar în iulie, portalul de recuzită înlocuiește întregul grup',()=>{
  const visible=()=>{const names=[];root.traverseVisible(o=>{if(o.isMesh)names.push(o.name)});return names};
  for(const edition of ['park','festival','park']){
    run({edition,prop:false,night:0});
    assert.equal(visible().includes('Firme luminoase'),edition==='park');
    assert.ok(visible().includes('Fileuri'));
    run({edition,prop:true,night:0});
    assert.equal(visible().length,0);
  }
});

test('Traseul de 32 de secunde nu păstrează accelerările din montaj',()=>{
  let last=pathAt(flight,0);
  const steps=[];
  for(let i=1;i<=768;i++){
    const p=pathAt(flight,i/768);
    steps.push(Math.hypot(...p.slice(0,3).map((v,j)=>v-last[j])));
    last=p;
  }
  assert.ok(Math.max(...steps)/Math.min(...steps)<1.02);
});
