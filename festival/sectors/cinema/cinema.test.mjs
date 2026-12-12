import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {create} from '../../commons.js';
import {places} from '../../paths.js';

const root=new T.Group(),items=[],camera=new T.PerspectiveCamera();
let seed=55;
const update=create({root,edit:(name,node)=>{node.name=name;items.push(node)},
  rng:()=>((seed=seed*16807%2147483647)/2147483647)});
const screen=items[7],lit=screen.getObjectByName('Unde de culoare');
const radius=33/.29;

function frame(edition,night,time=5){
  update(time,{edition,camera,quality:'low',night});
  root.updateMatrixWorld(true);
}

test('commons-7 păstrează pivotul, ordinea, edițiile și editările manuale',()=>{
  assert.equal(screen.name,'Space Theater · ecran panoramic');
  assert.equal(items[6].name,'Insulele Arenei');
  assert.equal(items[8].name,'The Bus · pupitru pe acoperiș');
  assert.deepEqual(screen.position.toArray(),[120,0,11]);
  assert.equal(screen.rotation.y,0);
  assert.equal(screen.visible,true);
  const pivot=screen.position.clone();
  try{
    screen.position.x+=2;
    screen.rotation.y=.27;
    screen.visible=false;
    for(const edition of ['festival','park']){
      frame(edition,.45);
      assert.equal(screen.visible,false);
      assert.equal(screen.position.x,122);
      assert.equal(screen.rotation.y,.27);
    }
  }finally{
    screen.position.copy(pivot);
    screen.rotation.y=0;
    screen.visible=true;
    frame('festival',0);
  }
});

test('Toate piesele și efectele încap în limite, deasupra pavajului, cu un buget mic',t=>{
  const {min,max}=new T.Box3().setFromObject(screen,true);
  assert.ok(min.x>=118.5 && max.x<=125.5 && min.z>=-6.36 && max.z<=28.36);
  assert.ok(min.y>.025 && Math.abs(max.y-10.68)<1e-5);
  let calls=0,triangles=0;
  screen.traverse(o=>{
    assert.ok(!o.isLight);
    if(!o.isMesh)return;
    const g=o.geometry,idx=g.index.array,pos=g.attributes.position;
    for(const a of Object.values(g.attributes))assert.ok(a.array.every(Number.isFinite));
    assert.ok(g.attributes.color.array.every(c=>c>=0 && c<=1));
    assert.ok(idx.every(i=>i<pos.count));
    const a=new T.Vector3(),b=new T.Vector3(),c=new T.Vector3();
    for(let i=0;i<idx.length;i+=3){
      a.fromBufferAttribute(pos,idx[i]);
      b.fromBufferAttribute(pos,idx[i+1]);
      c.fromBufferAttribute(pos,idx[i+2]);
      assert.ok(b.sub(a).cross(c.sub(a)).length()>1e-6,o.name);
    }
    if(o.material.transparent){
      assert.ok(o.userData.noExport && !o.material.depthWrite);
    }else assert.ok(!o.userData.noExport);
    calls++;
    triangles+=idx.length/3;
  });
  assert.ok(calls<=4 && triangles<=4222);
  t.diagnostic(calls+' geometrii, '+triangles+' triunghiuri, inclusiv efectele');
});

test('Arc util continuu de 33 × 8,16 m, cu două serii simetrice de 24 de nervuri',()=>{
  const pos=lit.geometry.attributes.position;
  const arc=new Map(),edges=[new Set(),new Set()];
  const p=new T.Vector3();
  for(let i=0;i<pos.count;i++){
    const {x,y,z}=p.fromBufferAttribute(pos,i);
    const depth=radius-Math.hypot(radius-x,z),s=radius*Math.atan2(-z,radius-x);
    if(Math.abs(depth)<1e-5){
      if(!arc.has(s))arc.set(s,new Set());
      arc.get(s).add(y);
    }
    if(Math.abs(s)>16.55 && Math.abs(depth-.15)<1e-5)edges[Number(s>0)].add(y);
  }
  const spans=[...arc.keys()].sort((a,b)=>a-b);
  assert.ok(Math.abs(spans.at(-1)-spans[0]-33)<1e-5);
  for(const [i,s] of spans.entries()){
    if(i>0)assert.ok(s-spans[i-1]<.7);
    const ys=arc.get(s);
    assert.ok(Math.abs(Math.min(...ys)-.06)<1e-5 && Math.abs(Math.max(...ys)-8.22)<1e-5);
  }
  assert.deepEqual(edges[0],edges[1]);
  const heights=[...edges[0]].sort((a,b)=>a-b);
  assert.equal(heights.length,48);
  for(let i=2;i<heights.length;i++)assert.ok(Math.abs(heights[i]-heights[i-2]-.44)<1e-5);
});

function cinemaCamera(){
  const shot=places.flatMap(([,a])=>a).find(([key])=>key==='cinema')[2];
  camera.position.fromArray(shot);
  camera.lookAt(new T.Vector3().fromArray(shot,3));
  camera.fov=shot[6];
  camera.aspect=16/9;
  camera.updateProjectionMatrix();
  camera.updateMatrixWorld(true);
}

test('Din camera cinema se văd ecranul și frontonul printre piesele spațiilor comune',()=>{
  cinemaCamera();
  for(const edition of ['park','festival']){
    frame(edition,.72);
    const opaque=[];
    root.traverseVisible(o=>{if(o.isMesh && !o.material.transparent)opaque.push(o)});
    for(const s of [-16,-8,0,8,16])for(const y of [2.4,5.1,7.8,9.3,10.6]){
      const target=new T.Vector3(120+radius*(1-Math.cos(s/radius)),y,11-radius*Math.sin(s/radius));
      const ndc=target.clone().project(camera);
      assert.ok(ndc.toArray().every(v=>Math.abs(v)<1));
      const ray=new T.Raycaster(camera.position,target.sub(camera.position).normalize());
      const first=ray.intersectObjects(opaque,false)[0];
      assert.ok(first?.object===lit,edition+' / '+s+' / '+y+' / '+first?.object.name);
    }
  }
});

// Aproximarea locală a compoziției din light.js pentru o suprafață uniformă.
// La calitate redusă, fără ocluzie de contact. Haloul real depinde și de vecini.
function display(c,f,g){
  const x=(c+.46*Math.max(0,c-.69))*f;
  const code=Math.min(1,x*(2.51*x+.03)/(x*(2.43*x+.59)+.14))**g;
  return code<=.04045?code/12.92:((code+.055)/1.055)**2.4;
}

function percentiles(values){
  values.sort((a,b)=>a-b);
  return [.1,.5,.9].map(p=>{
    const i=p*(values.length-1);
    return T.MathUtils.lerp(values[Math.floor(i)],values[Math.ceil(i)],i%1);
  });
}

// Se interpolează în RGB liniar la intersecție, înainte de limitarea canalelor.
function luminance(low,high,left,right,fromTop,toBottom){
  const raw=[],estimated=[],ray=new T.Raycaster(),p=new T.Vector3(),v=new T.Vector3();
  for(let i=0;i<112;i++)for(let j=0;j<24;j++){
    const u=left+(right-left)*(i+.5)/112,a=(.5-u)*.29;
    const y=high-(high-low)*(fromTop+(toBottom-fromTop)*(j+.5)/24);
    p.set(radius*(1-Math.cos(a)),y,radius*Math.sin(a));
    v.set(-Math.cos(a),0,Math.sin(a));
    p.add(screen.position);
    const ndc=p.clone().project(camera);
    ray.set(p.addScaledVector(v,-1),v);
    const hit=ray.intersectObject(screen,true)[0];
    assert.ok(hit?.object===lit);
    const {face,barycoord:w}=hit,c=lit.geometry.attributes.color;
    const channel=(k,m)=>m*(w.x*c.getComponent(face.a,k)+
      w.y*c.getComponent(face.b,k)+w.z*c.getComponent(face.c,k));
    const {r,g,b}=lit.material.color;
    const R=channel(0,r),G=channel(1,g),B=channel(2,b);
    raw.push(.2126*Math.min(1,R)+.7152*Math.min(1,G)+.0722*Math.min(1,B));
    const f=(.88+.15*(.72-.45)/.55)*(1.04-.67*.25*(ndc.x**2+ndc.y**2));
    estimated.push(.2126*display(R,f,.47)+.7152*display(G,f,.46)+.0722*display(B,f,.455));
  }
  return [percentiles(raw),percentiles(estimated)];
}

test('Lumina revine după derulare, iar desenul și frontonul păstrează contrastul de seară',t=>{
  cinemaCamera();
  const glow=screen.getObjectByName('Reflexe pe pavaj').material;
  frame('festival',.72,5);
  const energy=lit.material.color.r;
  frame('park',1,21);
  assert.ok(lit.material.color.r>energy && glow.opacity>0);
  frame('park',0,0);
  assert.ok(lit.material.color.r<energy && glow.opacity===0);
  frame('festival',.72,5);
  assert.equal(energy,lit.material.color.r);
  const samples=[
    ['Ecran',luminance(.06,8.22,.05,.67,.04,.54),[.112,.319,.875]],
    ['Fronton',luminance(8.64,10.38,.09,.79,.10,.84),[.157,.333,.775]]
  ];
  for(const [name,[actual,estimated],reference] of samples){
    t.diagnostic(name+' · P10 / P50 / P90 = '+actual.map(x=>x.toFixed(4)).join(' / '));
    t.diagnostic(name+' · după curba aproximată = '+estimated.map(x=>x.toFixed(4)).join(' / '));
    assert.ok(Math.abs(estimated[1]-reference[1])<.05,name);
    assert.ok(actual.every((x,i)=>Math.abs(x-reference[i])<.05),name);
  }
});
