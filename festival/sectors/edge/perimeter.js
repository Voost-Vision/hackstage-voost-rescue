import { Batch, mesh, nearby, pose, repeat, tau } from './geometry.js';

// On each edge local +Z looks into the site. The values in openings are
// distances along the fence from its midpoint in that local frame.
const sides = [
  { x: 0, z: -198, yaw: 0, half: 258, openings: [-226, 43.5, 162] },
  { x: 258, z: 0, yaw: -tau/4, half: 198, openings: [-29] },
  { x: 0, z: 198, yaw: tau/2, half: 258, openings: [-124.5, 17] },
  { x: -258, z: 0, yaw: tau/4, half: 198, openings: [73] },
];
const iron = 0x243b41, brass = 0xb4784e, ice = 0x65e7f2, amber = 0xffb457;

function portal(group, m, entries) {
  const shell = new Batch(), strip = new Batch(), pool = new Batch();
  // Swept lintel with a deep soffit. Recessed fins continue around the piers.
  const path = [[-6.8,0.12],[-6.8,4.35],[-6.4,5.55],[-5.3,6.45],[-2,7.2],
    [2,7.2],[5.3,6.45],[6.4,5.55],[6.8,4.35],[6.8,0.12]];
  for (let i = 1; i < path.length; i++) {
    const [x,y] = path[i-1], [u,v] = path[i];
    for (const q of [-0.74, 0.74]) {
      shell.beam(iron,[x,y,q],[u,v,q],0.46);
      strip.beam(ice,[x,y,q*1.48],[u,v,q*1.48],0.062);
    }
    shell.face(0x9b5638,[x,y,-0.75],[u,v,-0.75],[u,v,0.75],[x,y,0.75]);
    for (let k = 0; k < 4; k++) {
      const t = k/4, a = x+(u-x)*t, b = y+(v-y)*t;
      shell.beam(brass,[a,b,-1],[a,b,1],0.085);
    }
  }
  for (const s of [-1,1]) {
    shell.box(iron,s*7.33,2.4,0,0.85,4.8,2.22,false);
    for (let i = 0; i < 4; i++) {
      const x = s*(7.04+i*0.19), h = 6.1-i*0.55;
      shell.box(brass,x,h/2,0,0.115,h,2.38,false);
      strip.box(amber,x,h-0.12,0,0.12,0.19,2.42);
    }
    pool.floor(ice,s*6.3,0.044,0.56,4.2,5.04);
    pool.floor(amber,s*7.45,0.045,0.8,3.8,5.55);
  }
  // Two overlapping luminous discs seen as rings on both approaches.
  for (const side of [-1,1]) for (const s of [-1,1]) {
    const point = (a,r) => [s*0.49 + Math.cos(a)*r,7.25 + Math.sin(a)*r,side*(1.26+s*0.02)];
    for (let i = 0; i < 24; i++) {
      const a=i*tau/24, b=(i+1)*tau/24;
      strip.face(s > 0 ? amber : ice,point(a,1.06),point(b,1.06),point(b,1.2),point(a,1.2));
    }
  }
  repeat(group,'Portaluri · deschideri',shell,m.solid,entries).castShadow = true;
  repeat(group,'Portaluri · inele și contur',strip,m.lit,entries);
  repeat(group,'Portaluri · lumină la bază',pool,m.glow,entries);
}

function panels(group, m, bays) {
  const screen = new Batch(), joints = new Batch();
  // Nominal span of 3.6 m. The darker hem and canted pattern read from both sides.
  screen.beam(iron,[-1.8,0,0],[-1.8,2.24,0],0.07,3);
  screen.beam(iron,[-1.8,2.12,0],[1.8,2.12,0],0.05,3);
  screen.face([0x293d54,0x354d60,0x59818c,0x53989b],
    [-1.8,0.13,0],[0.65,0.13,0],[1.56,2.085,0],[-1.8,2.085,0]);
  screen.face([0x955357,0x494257,0x774e63,0xe68c62],
    [0.65,0.13,0],[1.8,0.13,0],[1.8,2.085,0],[1.56,2.085,0]);
  joints.box(0x675e55,-1.8,0.111,0,0.32,0.16,0.79,false);
  joints.beam(iron,[-1.8,0.14,0],[1.8,0.14,0],0.033);
  for (const h of [0.33,1.92]) joints.box(0xa6a39b,-1.8,h,0,0.13,0.08,0.12);
  for (const z of [-0.017,0.017]) {
    joints.beam(0xedb175,[0.58,0.16,z],[1.47,2.085,z],0.014);
    joints.beam(0x829c99,[-1.74,2.052,z],[1.74,2.052,z],0.012);
  }
  repeat(group,'Gard · pânze și montanți',screen,m.leaf,bays);
  return nearby(group,'Gard · balast, cusături și bride',joints,m.solid,bays,38,26);
}

export function perimeter(group, m) {
  const paving = new Batch(), trim = new Batch(), light = new Batch();
  const pools = new Batch(), shadows = new Batch(), entries = [], bays = [];
  for (const { x,z,yaw,half,openings } of sides) {
    for (const b of [paving,trim,light,pools,shadows]) b.frame(x,z,yaw);
    const at = (u, scale = 1) => pose(x + Math.cos(yaw)*u,0,z - Math.sin(yaw)*u,yaw,scale);
    const length = x ? 386 : 517.8;
    paving.floor(0xc5ac90,0,0.024,1.275,length,4.35,4.2);
    trim.floor(0x856854,0,0.028,3.29,length,0.15);
    trim.floor(0xebd2b2,0,0.028,2.96,length,0.075);
    if (!x) paving.floor(0xb49b82,0,0.024,4.225,length,1.55,4.2);
    // Ground strips stop exactly at the openings, as do the fence bays.
    let start = -half;
    for (const center of [...openings, half + 7.7]) {
      const end = center - 7.7;
      const n = Math.round((end - start)/3.6), width = (end - start)/n;
      for (let i = 0; i < n; i++) {
        const u = start + width * (i+0.5);
        if (x===258 && u > -169 && u < -98) continue; // corpul magazinului sezonier
        bays.push(at(u,width/3.6));
        shadows.floor(0xffffff,u,0.034,0,6.6,1.46);
        if (i%7 !== 3) continue;
        trim.box(iron,u,1.46,0.24,0.11,2.92,0.14,false);
        trim.box(brass,u,2.81,0.47,0.27,0.35,0.7);
        light.box(amber,u,2.66,0.47,0.28,0.14,0.72);
        pools.floor(0xffaf52,u,0.04,1.48,6.3,4.6);
      }
      if (center < half) {
        entries.push(at(center));
        for (const s of [-1,1]) shadows.floor(0xffffff,center+s*7,0.034,0,4.4,3.96);
      }
      start = center + 7.7;
    }
  }
  mesh(group,'Alei perimetrale',paving,m.paving);
  mesh(group,'Borduri și aplice',trim,m.solid);
  mesh(group,'Aplice · sticlă',light,m.lit);
  mesh(group,'Aplice · lumină pe alei',pools,m.glow);
  mesh(group,'Împrejmuire · contact',shadows,m.shade);
  portal(group,m,entries);
  return panels(group,m,bays);
}
