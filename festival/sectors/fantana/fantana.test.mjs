import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {experiences} from '../../spots.js';
import {places} from '../../paths.js';
import {materials} from '../edge/geometry.js';
import frames from '../tonuri/zone.json' with {type:'json'};

function model(){
  const root=new T.Group(),m=materials(()=>.23),items=[];
  const update=experiences(root,m,(name,obj)=>{obj.name=name;items.push(obj)});
  const fountain=items[6];
  assert.equal(fountain.name,'Fântâna sferică și copertinele');
  const draw=(time,night,edition)=>{
    update(time,{edition});
    m.light(night);
    root.updateMatrixWorld(true);
  };
  draw(5,.72,'festival');
  return {root,fountain,draw};
}

test('În ambele ediții păstrăm pivotul, piesele, ascunderea și revenirea în timp',()=>{
  const {root,fountain,draw}=model();
  assert.deepEqual(fountain.position.toArray(),[242,0,172]);
  assert.deepEqual(fountain.children.map(o=>o.name),
    ['Sferă ajurată','Jeturi','Construcție','Tuburi și lămpi','Lumină pe sol','Contact']);
  const jets=fountain.getObjectByName('Jeturi');
  const initial=jets.scale.y;
  for(const edition of ['park','festival']){
    draw(-1,1,edition);
    assert.notEqual(jets.scale.y,initial);
    let visible=false;
    root.traverseVisible(o=>{if(o===jets)visible=true});
    assert.ok(visible);
    draw(5,.72,edition);
    assert.equal(jets.scale.y,initial);
  }
  fountain.position.x=0;fountain.rotation.y=.4;fountain.visible=false;
  draw(0,0,'park');
  assert.equal(fountain.visible,false);
  assert.equal(fountain.rotation.y,.4);
  assert.equal(fountain.position.x,0);
});

test('Geometria păstrează amprenta, bugetul și separarea efectelor la export',()=>{
  const {fountain}=model();
  const box=new T.Box3();
  let triangles=0;
  for(const obj of fountain.children){
    assert.ok(obj.isMesh);
    const fx=['Jeturi','Lumină pe sol','Contact'].includes(obj.name);
    assert.equal(!!obj.userData.noExport,fx);
    if(!fx)box.expandByObject(obj,true);
    if(obj.material.transparent)assert.equal(obj.material.depthWrite,false);
    const {index,attributes}=obj.geometry;
    triangles+=index.count/3;
    for(const attr of Object.values(attributes))assert.ok(attr.array.every(Number.isFinite));
    const triangle=new T.Triangle();
    for(let i=0;i<index.count;i+=3){
      triangle.a.fromBufferAttribute(attributes.position,index.getX(i));
      triangle.b.fromBufferAttribute(attributes.position,index.getX(i+1));
      triangle.c.fromBufferAttribute(attributes.position,index.getX(i+2));
      assert.ok(triangle.getArea()>1e-6,obj.name);
    }
  }
  assert.ok(triangles<=13964,triangles+' triunghiuri');
  box.translate(fountain.position.clone().negate());
  for(const [a,b] of [[box.min.x,-8.062225],[box.max.x,8.062225],[box.min.z,-38.062225],[box.max.z,7.920448]])
    assert.ok(Math.abs(a-b)<.00001);
  const all=new T.Box3().setFromObject(fountain,true).translate(fountain.position.clone().negate());
  assert.deepEqual([all.min.x,all.max.x,all.min.z,all.max.z],[-11.5,11.5,-41,11.5]);
});

test('Sfera are goluri reale, iar razele din centru întâlnesc muchiile în jurul razei de 4,15 m',()=>{
  const {fountain}=model();
  const ball=fountain.getObjectByName('Sferă ajurată');
  const ray=new T.Raycaster(fountain.position.clone().add(new T.Vector3(0,5.04,0)));
  let hits=0;
  for(let i=0;i<256;i++){
    const z=i/128-1,r=Math.sqrt(1-z*z),a=i*Math.PI*(3-Math.sqrt(5));
    ray.ray.direction.set(r*Math.cos(a),r*Math.sin(a),z);
    const [hit]=ray.intersectObject(ball,false);
    if(!hit)continue;
    assert.ok(hit.distance>3.9&&hit.distance<4.151);
    hits++;
  }
  assert.ok(hits>40&&hits<160);
});

// Estimăm numai efectul petelor pe același fond, fără rasterizare.
// Folosim alfa celui mai apropiat texel și culoarea uniformă a fiecărei pete.
function sample(ray,mesh){
  const rgb=new T.Color(0,0,0);
  const {data,width,height}=mesh.material.map.image;
  for(const {face,uv} of ray.intersectObject(mesh,false)){
    const texel=Math.min(width-1,Math.floor(uv.x*width))+width*Math.min(height-1,Math.floor(uv.y*height));
    const color=new T.Color().fromBufferAttribute(mesh.geometry.attributes.color,face.a);
    rgb.add(color.multiplyScalar(data[texel*4+3]/255*mesh.material.opacity));
  }
  return rgb;
}
function luminance(rgb){
  return rgb.reduce((sum,x,i)=>{
    const c=Math.min(1,x*(2.51*x+.03)/(x*(2.43*x+.59)+.14))**[.47,.46,.455][i];
    const linear=c<=.04045?c/12.92:((c+.055)/1.055)**2.4;
    return sum+linear*[.2126,.7152,.0722][i];
  },0);
}

test('Reflexul roz se separă de pavaj la apus și noaptea, fără să modifice pata aurie',t=>{
  const {fountain,draw}=model();
  const [,,shot]=places.flatMap(([,group])=>group).find(([id])=>id==='fantana');
  const {dimensiuni:[w,h],zone}=frames['studio-fantana'];
  const camera=new T.PerspectiveCamera(shot[6],w/h);
  camera.position.fromArray(shot);camera.lookAt(new T.Vector3().fromArray(shot,3));camera.updateMatrixWorld();
  const glow=fountain.getObjectByName('Lumină pe sol'),shadow=fountain.getObjectByName('Contact');
  const ray=new T.Raycaster();
  // Intrările în curba finală pentru RGB median al pavajului din tonuri/masuratori.csv.
  const background=[.067087,.064598,.072295],pavingY=.06692863;
  const exposure=.88+(.72-.45)/.55*.15;
  function contrast([left,top,right,bottom],night){
    draw(5,night,'festival');
    const values=[];
    for(let y=top;y<bottom;y++)for(let x=left;x<right;x++){
      const u=(x+.5)/w-.5,v=.5-(y+.5)/h;
      ray.setFromCamera({x:2*u,y:2*v},camera);
      const light=sample(ray,glow).multiplyScalar(exposure*(1.04-.67*(u*u+v*v)));
      const shade=sample(ray,shadow).r;
      const rgb=light.toArray().map((c,i)=>c+(1-shade)*background[i]);
      values.push(luminance(rgb));
    }
    values.sort((a,b)=>a-b);
    const middle=(values.length-1)/2;
    return (values[Math.floor(middle)]+values[Math.ceil(middle)])/(2*pavingY);
  }
  const day=contrast(zone.roz,0),dusk=contrast(zone.roz,.72),night=contrast(zone.roz,1);
  assert.ok(day<=1&&dusk>2.9&&dusk<3.25&&night>dusk&&night<4);
  const gold=contrast(zone.auriu,.72);
  t.diagnostic(`Raport estimat pe pavaj fix · roz la 0,72 și 1 ×${dusk.toFixed(2)} și ×${night.toFixed(2)}, auriu la 0,72 ×${gold.toFixed(2)}`);
  assert.ok(gold>6.5&&gold<7);
  assert.ok(Math.abs(contrast(zone.pavaj,.72)-1)<.02);
});
