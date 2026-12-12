import { Batch, mesh, nearby, pose, repeat, tau, tint } from './geometry.js';

// Each crown is built from overlapping irregular volumes. Preserve its dark
// underside and lit upper leaves even in the flat, distant light of dusk.
function tuft(batch, rng, color, x, y, z, w, h, n) {
  const phase = rng()*tau;
  const tip = [x+(rng()-0.5)*w*0.52, y+h, z+(rng()-0.5)*w*0.45];
  const base = [x, y-h*0.84, z];
  const top = tint(color,1.42), bottom = tint(color,0.22);
  const points = [];
  for (let i=0; i<n; i++) {
    const a = i*tau/n+phase;
    const dx = w*Math.cos(a)*(0.86+rng()*0.16);
    const dz = w*Math.sin(a)*(0.86+rng()*0.16);
    const j = (rng()-0.5)*0.46;
    points.push({
      low: [x+dx,y+h*(j-0.31),z+dz], high: [x+dx*0.8,y+h*(j+0.38),z+dz*0.8],
      dark: tint(color,0.38+rng()*0.3), light: tint(color,0.73+rng()*0.48),
    });
  }
  for (const [i,a] of points.entries()) {
    const b = points[(i+1)%n];
    batch.face([bottom,a.dark,b.dark],base,a.low,b.low);
    batch.face([a.dark,a.light,b.light,b.dark],a.low,a.high,b.high,b.low);
    batch.face([a.light,top,b.light],a.high,tip,b.high);
  }
}

// Arbuști pe mai multe tulpini, în vase. Sămânța locală lasă neschimbat
// șirul primit de la studio pentru parcare și vegetația de pe contur.
export function pottedTrees(group, m, shade) {
  let seed = 29;
  const rng = () => (seed = Math.imul(48271,seed) >>> 0) / 2**32;
  const plant = new Batch(), places = [];
  plant.box(0x3e4144,0,0.34,0,0.9,0.6,0.9,false);
  plant.box(0x756157,0,0.63,0,0.97,0.1,0.97);
  plant.floor(0x30271e,0,0.685,0,0.85,0.85);
  for (let i=0; i<3; i++) {
    const a = i*tau/3, x = Math.cos(a), z = Math.sin(a);
    plant.beam(0x786046,[x*0.1,0.68,z*0.1],[x*0.19,1.97,z*0.19],0.057);
    plant.beam(0x776853,[x*0.19,1.97,z*0.19],[x*0.53,3.3,z*0.53],0.047,4,0.02);
    tuft(plant,rng,0x405725,x*0.48,3.14,z*0.48,0.77,0.78,6);
  }
  tuft(plant,rng,0x58722c,0,3.55,0,0.94,0.72,7);
  for (const s of [-1,1]) {
    for (const [x,z,height] of [[10.25,-25.5,0.96],[14.4,-25.5,1],[16.65,-25.5,0.9],
      [20.7,-25.5,0.94],[16.18,5,0.87],[15.2,16,0.8]]) {
      places.push(pose(s*x,0,z,rng()*tau,1,height,1));
      shade.floor(0xffffff,s*x,0.043,z,3.2,3.2);
    }
  }
  repeat(group,'Berărie · arbori în vase',plant,m.leaf,places);
}

function tree(group, m, rng, name, places, bark, leaf, trunk, lobes, radius = 0.21) {
  const silhouette = new Batch(), detail = new Batch();
  const elbow = [0.09,trunk*0.63,-0.06];
  silhouette.beam(bark,[0,0,0],elbow,radius,6,radius*0.67);
  silhouette.beam(bark,elbow,[0,trunk,0],radius*0.71,5,radius*0.36);
  for (const [x,y,z,w,h] of lobes) {
    if (Math.hypot(x,z)>0.42) silhouette.beam(bark,elbow,[x,y,z],0.103,4,0.044);
    tuft(silhouette,rng,leaf,x,y,z,w,h,5);
    for (let i=0; i<6; i++) {
      const a = tau*(i+rng()*0.6)/6;
      const dx = Math.cos(a)*w*0.83, dz = Math.sin(a)*w*0.83;
      const dy = (rng()-0.5)*h*1.1;
      const color = tint(leaf,0.65+0.55*(dy/h+0.5));
      tuft(detail,rng,color,x+dx,y+dy,z+dz,0.45*w,h*0.52,5);
      detail.beam(bark,[x,y-h*0.6,z],[x+dx,y+dy,z+dz],0.044,3,0.012);
      // Small, folded sprays catch light on the outline. They never face
      // the camera automatically and therefore have parallax in a flyby.
      for (let k=0; k<5; k++) {
        const f = a+(rng()-0.5)*1.8;
        const u = x+dx+w*0.27*Math.cos(f), v = z+dz+w*0.27*Math.sin(f);
        const t = y+dy+(rng()-0.5)*h*0.78;
        const tip = [u+w*0.29*Math.cos(f),t+h*(rng()-0.48)*0.57,v+w*0.29*Math.sin(f)];
        const mid = [u,t+0.12,v];
        const shade = tint(color,0.94+rng()*0.6);
        for (const s of [-1,1]) {
          detail.face(shade,mid,[u+s*0.17*Math.sin(f),t-0.1,v-s*0.17*Math.cos(f)],tip);
        }
      }
    }
  }
  for (let k=0; k<6; k++) {
    const a = tau*k/6, r = radius/0.21;
    detail.beam(bark,[0,0.73*r,0],[Math.cos(a)*0.44*r,0.04,Math.sin(a)*0.44*r],0.1*r,4,0.075*r);
  }
  repeat(group,name,silhouette,m.leaf,places);
  return nearby(group,name+' · ramuri și frunze',detail,m.leaf,places,39,6,true);
}

function scrub(group, m, rng, places) {
  const base = new Batch(), sprigs = new Batch();
  tuft(base,rng,0x829453,0,0.55,0,0.87,0.65,5);
  tuft(base,rng,0x617546,0.57,0.38,0.19,0.64,0.45,4);
  for (let i=0; i<54; i++) {
    const a = rng()*tau, x = Math.cos(a), z = Math.sin(a);
    const h = 0.53+rng()*0.78, r = 0.5+rng()*0.48;
    const color = i%4 ? 0xb9ac66 : 0x798351;
    sprigs.face([0x505432,color,0xe6cc83],[x*r*0.68,0,z*r*0.68],
      [x*r+0.085*z,0.48*h,z*r-0.085*x],[x*r*1.25,h,z*r*1.25]);
    if (i%5 === 0) sprigs.beam(0xe4c18b,[x*r*1.25,h,z*r*1.25],
      [x*r*1.32,h+0.18,z*r*1.32],0.048,3,0.022);
  }
  repeat(group,'Tufe de coastă',base,m.leaf,places);
  return nearby(group,'Spice și ierburi',sprigs,m.leaf,places,26,12,true);
}

export function garden(group, m, rng) {
  const poplars = [], pines = [], locusts = [], shrubs = [], shade = new Batch();
  function plant(list, x, z, width, height, radius) {
    const hue = tint(rng()<0.5 ? 0xedffed : 0xffe6bc,0.74+rng()*0.49);
    list.push(pose(x,0.015,z,rng()*tau,width,height,width,hue));
    shade.floor(0xffffff,x,0.037,z,radius*width*3.1,radius*width*2.7);
    if (list !== shrubs) shade.floor(0xffffff,x,0.039,z,1.85*width,1.85*width);
  }
  // Recessed tree pits cut through the paved border.
  const grates = new Batch();
  function pit(x,z) {
    const edge = angle => [x+0.79*Math.cos(angle),0.03,z+0.79*Math.sin(angle)];
    for (let i=0; i<8; i++) {
      grates.face(i%2 ? 0x524633 : 0x64533a,[x,0.03,z],edge(i*tau/8),edge((i+1)*tau/8));
    }
  }
  // Slim crowns stay in the 4–8 m border beside the reserved stage areas.
  for (const side of [-1,1]) {
    const gaps = side < 0 ? [-226,43.5,162] : [-17,124.5];
    for (let i=0; i<35; i++) {
      const x = -246+i*14.5+rng()*3;
      if (gaps.some(g => Math.abs(x-g)<11)) continue;
      const z = side*(193.96+rng()*0.33);
      pit(x,z);
      if (side < 0 && i%3 === 0) plant(locusts,x,z,0.76,0.69+rng()*0.22,2.7);
      else plant(poplars,x,z,0.78+rng()*0.16,0.64+rng()*0.52,1.46);
      if (rng()<0.72) plant(shrubs,x+1.25,z,0.8,0.71+rng()*0.32,1.25);
    }
    for (let i=0; i<24; i++) {
      const z = -184+i*16+rng()*3;
      if (Math.abs(z-(side < 0 ? -73 : -29))<12) continue;
      if (side > 0 && z > -175 && z < -98) continue;
      const x = side*255.58;
      if (i%4 !== 0) {
        pit(x,z);
        plant(poplars,x,z,0.73,0.62+rng()*0.48,1.34);
      }
      plant(shrubs,x,z+1.45,0.8,0.52+rng()*0.5,1.16);
    }
  }
  // A pair of groves frame the west opening. Keep its axis clear to the rides.
  for (const z of [-100,-90,-56,-49]) for (let i=0; i<5; i++) {
    const x = -248+i*8+rng()*2;
    const depth = z+rng()*1.7;
    const type = i%2 ? pines : locusts;
    plant(type,x,depth,0.82+rng()*0.23,0.87+rng()*0.32,3.2);
    plant(shrubs,x+2,depth+1,1.25,0.8+rng()*0.72,1.3);
  }
  mesh(group,'Alveole pentru arbori',grates,m.solid);
  mesh(group,'Arbori și tufe · contact',shade,m.shade);
  const updates = [
    tree(group,m,rng,'Plopi',poplars,0x736047,0x618c32,3.92,
      [[0,3.18,0,1.36,1.23],[0.06,4.29,-0.13,0.92,1.11]],0.115),
    tree(group,m,rng,'Pini',pines,0x734937,0x496a4d,5.9,
      [[-1.42,5.95,0.24,1.6,1.46],[1.09,6.42,0.69,1.75,1.63],
       [0.43,6.74,-1.34,1.65,1.65],[0.08,7.81,0.13,1.91,1.19]]),
    tree(group,m,rng,'Salcâmi',locusts,0x685544,0x658449,5.4,
      [[-1.22,4.67,0.37,1.62,2.05],[1.1,5.04,0.48,1.67,1.93],[0,6.1,-0.85,2.11,2.3]]),
    scrub(group,m,rng,shrubs),
  ];
  return (eye,high) => { for (const update of updates) update(eye,high); };
}
