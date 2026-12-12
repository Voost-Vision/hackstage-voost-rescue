import assert from 'node:assert/strict';
import test from 'node:test';
import {sunPosition} from './soare.js';
import {summerLanes,walk} from './sectors/crowd/placement.js';
import {storefronts} from './terase.js';
import {materials} from './sectors/edge/geometry.js';
import * as T from 'three';
import positions from './analiza/repere.json' with {type:'json'};

test('Direcția locală a umbrei, azimutul, rotația și orizontul',()=>{
  const {x,y,z,azimuth,height}=sunPosition(.45);
  assert.ok(x<0&&y>0&&z<0);
  assert.ok(Math.abs(Math.atan(z/x)*180/Math.PI-.495)<1e-6);
  assert.ok(Math.abs(azimuth-293.3)<.03);
  assert.ok(Math.abs(height-8.7)<1e-6);
  assert.ok(sunPosition(1).height<0);
  for(let i=0;i<101;i++){
    const a=sunPosition(i/100),b=sunPosition(i/100,90);
    assert.ok(Math.abs(a.x-b.z)<1e-7&&Math.abs(a.z+b.x)<1e-7);
  }
});
test('Cele trei pavilioane își păstrează editările și culoarul de 13 m',()=>{
  const r=new T.Group(),items=[];
  const update=storefronts(r,materials(()=>.82),(_,o)=>items.push(o));
  assert.equal(items.length,3);update({edition:'park'});
  for(const node of items){
    node.updateWorldMatrix(true,true);
    const bounds=new T.Box3();
    node.traverseVisible(o=>{if(o.isMesh&&!o.userData.noExport)bounds.expandByObject(o,true)});
    assert.ok(bounds.max.x<=37&&bounds.max.z<-89,[bounds.max.x,bounds.max.z].join(' '));
    assert.ok(bounds.max.y>6&&bounds.max.y<7.2);
  }
  items[2].visible=false;
  update({edition:'festival'});assert.equal(items[0].parent.visible,false);
  update({edition:'park'});assert.ok(items[0].parent.visible&&!items[2].visible);
});
test('Pietonii de vară ocolesc stâlpii și rămân pe diagonala dintre globuri',()=>{
  const lanes=summerLanes();
  assert.equal(lanes.length,4);
  assert.ok(lanes[3].people.length>75&&lanes[3].people.every(p=>!p.track));
  assert.equal(lanes.slice(0,3).reduce((sum,a)=>sum+a.people.length,0),342);
  for(let i=0;i<128;i++)for(const [n,area] of lanes.entries()){
    for(const p of area.people){
      if(p.track)walk(p,i*1.25);
      const a=area.yaw||0;
      const x=area.x+p.x*Math.cos(a)+p.z*Math.sin(a),z=area.z+p.z*Math.cos(a)-p.x*Math.sin(a);
      if(n===0){
        assert.ok(z< -105.8&&z> -113.45&&(x<37||x>50));
        for(const key of ['umbrar_est','umbrar_centru','umbrar_vest']){
          const [sx,,sz]=positions[key].xyz;
          assert.ok(Math.hypot(sx-x,sz-z)>1.3);
        }
      } else if(n===1)assert.ok(x< -65.8&&x> -72.1);
      else if(n===2)assert.ok(Math.abs(.8*(x+41)+(z+3))/Math.hypot(1,.8)<3.15);
    }
  }
});

import {beds} from './gradini.js';
import {front,market} from './sectors/street/market.js';
test('Rondurile identificate ocolesc vitrinele și figurația',()=>{
  assert.equal(beds.length,4);
  const crowd=summerLanes()[3];
  for(const {line} of beds)for(let i=1;i<line.length;i++)for(let j=0;j<=32;j++){
    const [x,z]=line[i].map((v,k)=>T.MathUtils.lerp(line[i-1][k],v,j/32));
    for(const shop of [...market,...front]){
      const {x:u,z:v,angle=v< -29?0:Math.PI,width,depth=8.83}=shop;
      const a=Math.cos(angle)*(x-u)-Math.sin(angle)*(z-v);
      const b=Math.sin(angle)*(x-u)+Math.cos(angle)*(z-v);
      const d=Math.hypot(Math.max(0,Math.abs(a)-width/2-.14),Math.max(0,-depth-b,b-1.9));
      assert.ok(d>1.8,shop.name+' '+x+' '+z+' '+d);
    }
    for(const p of crowd.people)assert.ok(Math.hypot(crowd.x+p.x-x,crowd.z+p.z-z)>2.25);
  }
});
