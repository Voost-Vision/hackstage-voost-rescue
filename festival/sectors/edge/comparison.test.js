import assert from 'node:assert/strict';
import test from 'node:test';
import * as T from 'three';
import { create } from './index.js';

// Coordonate proprii din galeria Berăriei, în pixeli de la stânga sus.
// Fiecare patrulater începe cu muchia superioară, de la stânga la dreapta.
const day = {
  label: '07', left: 662, right: 938, top: 555, pitch: 0.14, distance: 4.1,
  screen: [[715,611],[884,611],[714,725],[886,725]],
  wings: [[555,586],[1043,586],[550,726],[1048,726]],
};
const close = {
  label: '09', left: 347, right: 1165, top: 54, pitch: 0, distance: Infinity,
  screen: [[499,207],[1013,207],[499,550],[1013,551]],
  wings: [[38,142],[1466,148],[38,549],[1465,554]],
};

function corners(left, right, bottom, top, z) {
  return [[left,top,z],[right,top,z],[left,bottom,z],[right,bottom,z]];
}

// Fețele frontale ale acoperișului, panoului din spate și bannerelor
// din 76b3792. Păstrăm doar cotele pentru a putea rula fără Git.
const before = {
  width: 17.4, eave: 9.355, front: -20.775,
  screen: corners(-5.625,5.625,1.14,5.82,-28.295),
  wings: corners(-12.58,12.58,0.365,9.155,-21.84),
};

let seed = 2026;
const root = new T.Group();
const update = create({
  root, edit() {},
  rng: () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 2**32,
});
const get = name => root.getObjectByName(name);
function vertices(name, instance) {
  const mesh = get(name), a = mesh.geometry.attributes.position, m = new T.Matrix4();
  if (instance !== undefined) mesh.getMatrixAt(instance,m);
  return Array.from({length:a.count},(_,i) => new T.Vector3().fromBufferAttribute(a,i).applyMatrix4(m));
}

function extent(points) {
  const {min,max} = new T.Box3().setFromPoints(points);
  return corners(min.x,max.x,min.y,max.y,max.z);
}

const roof = new T.Box3().setFromPoints(vertices('Berărie · acoperiș în două ape'));
const strips = vertices('Berărie · patru benzi LED');
const outside = Math.max(...strips.map(p=>p.x));
const after = {
  width: roof.max.x-roof.min.x, eave: roof.min.y, front: roof.max.z,
  screen: extent(vertices('Berărie · peisaj LED')),
  wings: extent(strips.filter(p => Math.abs(p.x)===outside)),
};

// Două capete ale streșinii stabilesc originea și scara imaginii.
// distanța orizontală e exprimată în lățimi, pitch în radiani.
function projection({left,right,top,pitch,distance},{width,eave,front}) {
  const c=Math.cos(pitch), s=Math.sin(pitch), scale=(right-left)/width;
  return ([x,y,z]) => {
    const back=front-z, h=y-eave;
    const k=scale/(1+c*(back*c+h*s)/(distance*width));
    return [(left+right)/2+k*x,top+k*(back*s-h*c)];
  };
}

function rms(observed,predicted) {
  assert.equal(predicted.length,observed.length);
  const errors = observed.map(([x,y],i) => Math.hypot(x-predicted[i][0],y-predicted[i][1]));
  return Math.sqrt(errors.reduce((sum,d)=>sum+d*d,0)/errors.length);
}

function errors(frame,model) {
  const project = projection(frame,model);
  const screen = model.screen.map(project), wings = model.wings.map(project);
  return [
    rms(frame.screen,screen), rms(frame.wings,wings),
    rms([...frame.screen,...frame.wings],[...screen,...wings]),
  ];
}
const rounded = a => a.map(x=>+x.toFixed(3));

test('Aceeași normalizare a streșinii reduce eroarea la cele opt colțuri, inclusiv în 09', () => {
  for (const frame of [day,close]) {
    const old = errors(frame,before), current = errors(frame,after);
    console.log(frame.label, 'RMSE în px · ecran, laterale, total',rounded(old),rounded(current));
    current.forEach((value,i)=>assert(value<old[i]));
    assert(current[2]/(frame.right-frame.left)<0.04);
  }
  for (const distance of [3.1,5.1]) {
    const frame = {...day,distance};
    console.log('07 · D/B',distance,rounded(errors(frame,after)));
    assert(errors(frame,after)[2]<errors(frame,before)[2]);
  }
});

test('Coamă, fațade, arbori și patru benzi distincte în curte', () => {
  const project = projection(day,after);
  const cladding = vertices('Berărie · placare cu nervuri').filter(p=>p.z<-25);
  const facade = extent(cladding).slice(0,2).map(project);
  const ridge = project([0,roof.max.y,roof.max.z]);
  const banner = get('Berărie · placare cu nervuri');
  assert(banner.material.map.generateMipmaps);
  assert.equal(new Set(strips.map(p=>Math.round(p.x/2))).size,4);
  const cornersError = rms([[250,592],[1336,590]],facade);
  console.log('07 · fațade, coamă (px)',rounded([cornersError,rms([[800,522]],[ridge])]));
  assert(cornersError<10);
  assert(rms([[800,522]],[ridge])<3);
  const crowns = [];
  for (let i=0; i<get('Berărie · arbori în vase').count; i++) {
    const tree = vertices('Berărie · arbori în vase',i);
    const top = tree.reduce((a,b)=>a.y>b.y ? a : b);
    if (top.z<-23 && Math.abs(top.x)>13 && Math.abs(top.x)<15) crowns.push(project(top.toArray()));
  }
  const crownError = rms([[425,652],[1173,641]],crowns.sort((a,b)=>a[0]-b[0]));
  console.log('07 · vârfurile a doi arbori (px)',rounded([crownError]));
  assert(crownError<12);
});

test('Silueta arborilor de contur în proiecție frontală', () => {
  const ratios = [];
  for (let i=0; i<get('Plopi').count; i++) {
    const size = new T.Box3().setFromPoints(vertices('Plopi',i)).getSize(new T.Vector3());
    ratios.push(size.x/size.y);
  }
  assert.equal(ratios.length,79);
  const median = ratios.sort((a,b)=>a-b)[39];
  const sample = [23/57,26/61,27/59,23/59];
  const mae = r => sample.reduce((sum,d)=>sum+Math.abs(d-r),0)/sample.length;
  console.log('Arbori · mediană nouă, erori medii absolute veche și nouă',rounded([median,mae(0.1729865),mae(median)]));
  assert(mae(median)<mae(0.1729865));
});

test('Din camera studioului, centrul și sferturile ecranului se văd în ambele ediții', () => {
  const [,court] = root.children;
  assert.deepEqual(root.children.map(o=>o.name),[
    'Gard, alei și portaluri','Berăria de nord-vest','Parcare dinspre câmp','Vegetația de pe contur',
  ]);
  assert.deepEqual(court.position.toArray(),[-227.5,0,-142.5]);
  assert.equal(court.rotation.y,Math.PI);
  const camera = new T.PerspectiveCamera(50,16/9,0.1,200);
  camera.position.set(-234,4.5,-152);
  camera.lookAt(-226,4,-117);
  camera.updateMatrixWorld();
  const screen = get('Berărie · peisaj LED');
  for (const edition of ['festival','park']) {
    update(0,{camera,edition,quality:'high',night:0.45,crowd:0});
    root.updateMatrixWorld(true);
    for (const x of [-1.6,0,1.6]) for (const y of [2.4,3.5,4.6]) {
      const point = screen.localToWorld(new T.Vector3(x,y,after.screen[0][2]));
      const ndc = point.clone().project(camera);
      assert(Math.abs(ndc.x)<1 && Math.abs(ndc.y)<1);
      const ray = new T.Raycaster(camera.position,point.sub(camera.position).normalize());
      const hit = ray.intersectObject(court,true).find(h=>h.object.visible);
      assert.equal(hit?.object.name,screen.name);
    }
  }
});

// Verificăm numai proporțiile componentelor sRGB ale paletei, înainte
// de iluminare. Acesta nu este un test al culorii finale din WebGL.
test('Nuanțele materialelor de exterior față de medianele citite în imagini', () => {
  function difference(rgb,reference) {
    const fractions = a => a.map(x=>x/a.reduce((s,v)=>s+v,0));
    const a = fractions(rgb), b = fractions(reference);
    return 100*a.reduce((sum,c,i)=>sum+Math.abs(c-b[i]),0)/3;
  }
  function swatch(name,index) {
    const data = get(name).geometry.attributes.color;
    return new T.Color().fromBufferAttribute(data,index).convertLinearToSRGB()
      .toArray().map(x=>Math.round(x*255));
  }
  const fabric = 'Gard · pânze și montanți';
  // Ultimele două patrulatere sunt pânzele, după structura metalică.
  const fabricStart = get(fabric).geometry.attributes.color.count-8;
  const samples = [
    ['pavaj',[82,94,105],[196,149,114],swatch('Curte minerală',0)],
    ['acoperiș',[100,100,114.5],[30,54,61],swatch('Berărie · acoperiș în două ape',0)],
    ['pânză roz',[141,47,105.5],[89,129,140],swatch(fabric,fabricStart+2)],
    ['pânză albastră',[31,37,93],[41,61,84],swatch(fabric,fabricStart)],
  ];
  for (const [label,reference,old,current] of samples) {
    const a=difference(old,reference), b=difference(current,reference);
    console.log(label,'· eroare medie absolută în puncte procentuale',rounded([a,b]));
    assert(b<a);
  }
});

test('Curbura relativă a ghirlandei transversale în cadrul de la 16,85 s', () => {
  const bulbs = vertices('Berărie · becuri suspendate').filter(p=>Math.abs(p.z-3.56)<0.001 && p.y>6);
  const mid = Math.max(...bulbs.filter(p=>Math.abs(p.x)<0.01).map(p=>p.y));
  // Capetele firului se află pe cei doi stâlpi la 6,3 m, distanți cu 22,32 m.
  const observed = (182-(173+179)/2)/(573-87);
  const current = (6.3-mid)/22.32;
  console.log('Săgeată / deschidere · cadru video, veche, nouă',rounded([observed,1.18/40,current]));
  assert(Math.abs(current-observed)<Math.abs(1.18/40-observed));
});

test('Detaliile curții și ale arborilor rămân în buget când sunt vizibile împreună', () => {
  const parent = new T.Group(), camera = new T.PerspectiveCamera();
  let studioSeed = Array.from('edge').reduce((n,c)=>n*31+c.charCodeAt(0),11);
  const draw = create({
    root:parent, edit() {},
    rng: () => (studioSeed = (Math.imul(1664525,studioSeed)+1013904223)>>>0)/2**32,
  });
  let max = 0;
  for (let x=-260; x<=-205; x++) for (let z=-190; z<=-40; z++) {
    camera.position.set(x,2,z);
    draw(0,{camera,quality:'high',night:0.65,edition:'park',crowd:0});
    let triangles = 0;
    parent.traverseVisible(o=>{
      if (o.isMesh) triangles += o.geometry.index.count/3 * (o.count ?? 1);
    });
    max = Math.max(max,triangles);
  }
  console.log('Grila de 8.456 de poziții · maxim triunghiuri',max);
  assert(max<90000);
});
