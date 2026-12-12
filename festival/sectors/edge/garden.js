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

function tree(group, m, rng, name, places, bark, leaf, trunk, lobes) {
  const silhouette = new Batch(), detail = new Batch();
  const elbow = [0.09,trunk*0.63,-0.06];
  silhouette.beam(bark,[0,0,0],elbow,0.21,6,0.14);
  silhouette.beam(bark,elbow,[0,trunk,0],0.15,5,0.075);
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
    const a = tau*k/6;
    detail.beam(bark,[0,0.73,0],[Math.cos(a)*0.44,0.04,Math.sin(a)*0.44],0.1,4,0.075);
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
    tree(group,m,rng,'Plopi',poplars,0x726454,0x819353,7.8,
      [[0,4.85,0,1.1,2.82],[0.06,7.8,-0.13,0.91,2.7]]),
    tree(group,m,rng,'Pini',pines,0x734937,0x496a4d,5.9,
      [[-1.42,5.95,0.24,1.6,1.46],[1.09,6.42,0.69,1.75,1.63],
       [0.43,6.74,-1.34,1.65,1.65],[0.08,7.81,0.13,1.91,1.19]]),
    tree(group,m,rng,'Salcâmi',locusts,0x685544,0x658449,5.4,
      [[-1.22,4.67,0.37,1.62,2.05],[1.1,5.04,0.48,1.67,1.93],[0,6.1,-0.85,2.11,2.3]]),
    scrub(group,m,rng,shrubs),
  ];
  return (eye,high) => { for (const update of updates) update(eye,high); };
}
