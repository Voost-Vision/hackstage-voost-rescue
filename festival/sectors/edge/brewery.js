import * as T from 'three';
import { Batch, mesh, nearby, pose, repeat, tau } from './geometry.js';
import { concert } from './concert.js';
import { pottedTrees } from './garden.js';

const cedar = 0x916047, oak = 0xaa856d, beam = 0x252326;
const gold = 0xffb95e, linen = 0xffe6af, wall = 0x4d423a;

function tables(group,m,shade) {
  const seats = [], bench = new Batch(), close = new Batch();
  for (const s of [-1,1]) for (const x of [1.85,5.8,9.7,13.65]) {
    for (const z of [-3,1.3,5.6,9.9,14.2]) seats.push([s*x,z]);
  }
  bench.box(oak,0,0.805,0,2.46,0.083,0.81);
  for (const s of [-1,1]) {
    bench.box(cedar,0,0.48,s*0.79,2.45,0.077,0.33);
    bench.box(beam,s*0.87,0.401,0,0.136,0.102,1.88);
    for (const d of [-1,1]) bench.beam(beam,[d*0.87,0.051,s*0.65],[d*0.87,0.77,s*0.21],0.094);
    close.floor(beam,0,0.521,s*0.79,2.44,0.012);
    const mug = y => [s*0.71,y,s*0.13];
    close.beam(0xc17221,mug(0.85),mug(0.986),0.048,8,0.056);
    close.beam(linen,mug(0.986),mug(1.007),0.056,8,0.056,true);
  }
  for (const d of [-1,0,1]) close.floor(beam,0,0.849,d*0.206,2.46,0.011);
  for (const [x,z] of seats) shade.floor(0xffffff,x,0.045,z,3.92,4.9);
  const places = seats.map(([x,z]) => pose(x,0,z,tau/4));
  repeat(group,'Mese și bănci',bench,m.solid,places);
  return nearby(group,'Blaturi și halbe',close,m.solid,places,17,14);
}

// Un profil de tablă repetat la aproximativ 9 cm. Mipurile reduc
// pâlpâirea pe muchiile subțiri în vederile aeriene.
function ribbed(m) {
  const levels = [124,144,195,249,245,206,173,136];
  const map = new T.DataTexture(new Uint8Array(levels.flatMap(v=>[v,v,v,255])),levels.length,1);
  map.wrapS = T.RepeatWrapping;
  map.magFilter = T.LinearFilter;
  map.minFilter = T.LinearMipmapLinearFilter;
  map.generateMipmaps = true;
  map.needsUpdate = true;
  const material = m.paint.clone();
  material.map = map;
  material.roughness = 0.63;
  return material;
}

function facades(group,m,solid,lit,fine,shade,pool) {
  const skin = new Batch();
  for (const s of [-1,1]) {
    // Două aripi întunecate mai joase decât coama. Panourile luminoase
    // au un desen geometric propriu, fără însemne comerciale.
    solid.box(0x28272a,s*15.1,3.31,-28.61,13.2,6.58,2.77,false);
    skin.face(wall,[s*8.5,0.04,-27.2],[s*21.7,0.04,-27.2],
      [s*21.7,6.6,-27.2],[s*8.5,6.6,-27.2],147);
    solid.box(0x1d2123,s*15.1,1.63,-26.97,13.2,3.2,0.42,false);
    for (const x of [11.05,16.9]) {
      const color = x<12 ? linen : 0xe94a32;
      for (let k=0; k<5; k++) {
        const h = 0.86-0.21*Math.abs(k-2);
        lit.box(color,x*s+0.32*(k-2),4.93,-27.15,0.17,h,0.05);
      }
    }

    // Cele două tejghele sunt pe laturile curții.
    const x = s*19.86;
    solid.box(0x242126,x,1.62,-5.7,4.36,3.18,17.2,false);
    solid.box(0x312c2c,x,4.94,-5.7,4.6,3.5,17.2);
    skin.face(0x38323a,[s*17.54,3.19,-14.3],[s*17.54,3.19,2.9],
      [s*17.54,6.69,2.9],[s*17.54,6.69,-14.3],191);
    skin.face(0x38323a,[s*17.56,0.04,2.92],[s*22.16,0.04,2.92],
      [s*22.16,6.69,2.92],[s*17.56,6.69,2.92],51);
    solid.box(cedar,s*17.27,0.57,-5.7,0.8,1.1,16.8,false);
    solid.box(oak,s*17.27,1.18,-5.7,1.08,0.15,17);
    lit.box(gold,s*16.86,1.06,-5.7,0.07,0.06,16.8);
    lit.box(gold,s*17.59,3.19,-5.7,0.08,0.12,16.96);
    for (let i=0; i<5; i++) {
      solid.box(beam,s*17.48,2.19,-13.94+i*4.12,0.22,2.06,0.18);
      lit.box(linen,s*17.51,4.87,-6.9+i*0.6,0.045,1.6-0.48*Math.abs(i-2),0.34);
    }
    for (let i=0; i<38; i++) {
      const z = -13.69+i*0.43;
      fine.box(beam,s*16.84,0.55,z,0.057,0.95,0.058,false);
      if (i%3!==1) continue;
      fine.box(i%3 ? 0xb15623 : 0x808749,s*17.49,1.41,z,0.14,0.31,0.13,false);
      fine.box(0xc39657,s*17.49,1.61,z,0.05,0.09,0.05,false);
    }
    shade.floor(0xffffff,s*18.57,0.049,-5.7,8.8,25);
    pool.floor(0xff982e,s*16.84,0.054,-5.7,7.4,22);
  }
  mesh(group,'Berărie · placare cu nervuri',skin,ribbed(m));
}

function garlands(group,m,solid,pool) {
  const lights = new Batch();
  // O curbă prin puncte de prindere la înălțimi diferite. Săgeata
  // față de coardă e proporțională cu deschiderea în plan.
  function string([x,y,z],[u,v,w],sag = 0.013) {
    const span = Math.hypot(u-x,w-z);
    const n = Math.round(span/0.93);
    const wire = t => [x+t*(u-x), y+t*(v-y)-4*sag*span*t*(1-t), z+t*(w-z)];
    for (let i=1; i<=n; i++) {
      const end = wire(i/n);
      solid.beam(beam,wire((i-1)/n),end,0.015,3);
      if (i===n) continue;
      const [a,b,c] = end;
      const bulb = t => [a+0.067*Math.cos(t),b-0.075,c+0.067*Math.sin(t)];
      for (let k=0; k<4; k++) {
        const l = bulb(k*tau/4), r = bulb((k+1)*tau/4);
        lights.face(linen,end,l,r);
        lights.face(gold,[a,b-0.158,c],r,l);
      }
      if (i%5===0) pool.floor(0xffbd63,a,0.051,c,7.5,6.1);
    }
  }
  function pole(x,z) {
    solid.beam(0x948679,[x,0.035,z],[x,6.32,z],0.074,5);
    return [x,6.3,z];
  }
  const last = pole(0,22.4);
  for (const s of [-1,1]) {
    const a = pole(s*13.9,-8.7), b = pole(s*11.16,3.56), c = pole(s*16.5,21.5);
    string([s*8.46,9.2,-21.33],a);
    string(a,b);
    // Cele două diagonale se încrucișează la cote diferite.
    string(a,[-b[0],b[1],b[2]],s<0 ? 0.013 : 0.022);
    string(b,c);
    string(c,last);
  }
  string([-11.16,6.3,3.56],[11.16,6.3,3.56]);
  mesh(group,'Berărie · becuri suspendate',lights,m.lit);
}

export function brewery(group,m) {
  const solid = new Batch(), lit = new Batch(), paving = new Batch();
  const fine = new Batch(), shade = new Batch(), pool = new Batch();
  paving.floor(0x82858b,0,0.029,0,45,68,3.2);
  for (let i=-28; i<=28; i++) fine.floor(0x555459,i*0.79,0.033,0,0.015,68);
  for (let i=-42; i<=42; i++) fine.floor(0x54565a,0,0.034,i*0.79,45,0.015);
  shade.floor(0xffffff,0,0.044,-25,24,16);
  concert(group,m,solid,lit,fine);
  facades(group,m,solid,lit,fine,shade,pool);
  garlands(group,m,solid,pool);
  pottedTrees(group,m,shade);
  const detail = tables(group,m,shade);
  mesh(group,'Curte minerală',paving,m.paving);
  mesh(group,'Terasă, portic și scenă',solid,m.solid).castShadow = true;
  mesh(group,'Berărie · firme și proiectoare',lit,m.lit);
  mesh(group,'Berărie · contact',shade,m.shade);
  mesh(group,'Berărie · lumină pe sol',pool,m.glow);
  const joinery = mesh(group,'Tâmplărie, tejghele și rosturi',fine,m.solid);
  return (eye,high) => {
    joinery.visible = high && eye.lengthSq()<41**2;
    detail(eye,high);
  };
}
