import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import model from './analiza/nocturna.json' with {type:'json'};
import {irradiance,reflectors,peTeren,dinAer,flood} from './fotometrie.js';
import {cameraMatrix} from './perspectiva.js';
import {gap} from './terenuri.js';

test('Scala folosită de WebGL reproduce cele cinci citiri independente din Python',()=>{
  for(const [x,z,y] of model.probes)assert.ok(Math.abs(irradiance(x,z)-y)<1e-6);
  for(let x=-13;x<=47;x+=.5)for(let z=-2;z<=22;z+=.5){
    const val=irradiance(x,z);
    assert.ok(val>=0&&val<255/128);
  }
});
test('Intensitatea reglabilă controlează dioda și lumina incidentă pe teren',()=>{
  const rig=flood(new T.MeshStandardMaterial(),new T.MeshBasicMaterial());
  const shader={uniforms:{},vertexShader:'',fragmentShader:''};
  rig.material.onBeforeCompile(shader);
  for(const [night,lamps,expected] of [[0,2,0],[1,1,1],[1,0,0],[1,2,2]]){
    assert.equal(reflectors(night,lamps),expected);
    rig.update({night,lamps});
    assert.equal(shader.uniforms.uPower.value,expected);
    assert.equal(rig.emit.color.r,.35+expected*6.4);
  }
  assert.equal(shader.uniforms.uField.value.image.data.length,241*97);
});
test('Colțurile pereților portocalii respectă măsurătorile video pentru ambele camere',()=>{
  for(const [shot,uv] of [[dinAer,[[417,485],[707,458]]],[peTeren,[[315,483],[671,461]]]]){
    const cam=new T.PerspectiveCamera(shot[6],1,.16,8500);
    cam.position.fromArray(shot);
    cameraMatrix(cam,new T.Vector3().fromArray(shot,3),shot[7]);
    for(const [i,[x,y]] of uv.entries()){
      const p=new T.Vector3(-18.7-gap-10*i,.08,-63.2).project(cam);
      assert.ok(Math.hypot((1+p.x)*540-x,(1-p.y)*540-y)<5);
    }
  }
});
