import { Batch, mesh } from './geometry.js';

// Repere în grila locală a curții. Frontul acoperișului fixează scara
// proiecțiilor. Valorile în metri rămân convenții de filmare.
const front = -21.1, eave = 7.2, half = 4.8;
const steel = 0x69757a, dark = 0x161b22, linen = 0xfff0cf;

function sign(solid, lit) {
  const glyphs = {
    B: [[[0,0],[0,6],[3,6],[4,5],[4,4],[3,3],[0,3]],[[3,3],[4,2],[4,1],[3,0],[0,0]]],
    E: [[[4,0],[0,0],[0,6],[4,6]],[[0,3],[3,3]]],
    R: [[[0,0],[0,6],[3,6],[4,5],[4,4],[3,3],[0,3]],[[2,3],[4,0]]],
    Ă: [[[0,0],[0,4],[2,6],[4,4],[4,0]],[[0,2],[4,2]],[[1,7.6],[2,7.15],[3,7.6]]],
    I: [[[2,0],[2,6]],[[1,0],[3,0]],[[1,6],[3,6]]],
  };
  solid.box(0x152846,0,eave-0.29,front-0.06,2*half,0.58,0.12);
  for (const s of [-1,1]) {
    const x = s*half, end = s*1.6;
    lit.face([0x13449b,0x469fc2,0x18699b,0x132947],
      [x,6.62,front+0.01],[end,6.62,front+0.01],[end,eave,front+0.01],[x,eave,front+0.01]);
  }
  for (const [i,c] of [...'BERĂRIE'].entries()) {
    const point = ([x,y]) => [(i-3)*0.41+(x-2)*0.061,6.68+y*0.061,front+0.039];
    for (const path of glyphs[c]) {
      for (let k=1; k<path.length; k++) lit.beam(linen,point(path[k-1]),point(path[k]),0.024);
    }
  }
}

function canopy(group, m, solid, lit) {
  const roof = new Batch(), ridge = 8.36, rear = front-7.35;
  for (const s of [-1,1]) {
    const x = s*half;
    roof.face(s<0 ? 0x8c929e : 0x747983,
      [x,eave,front],[0,ridge,front],[0,ridge,rear],[x,eave,rear]);
    for (const z of [front,rear]) {
      roof.face(0x777e89,[0,ridge,z],[x,eave,z],[0,eave,z]);
      solid.beam(steel,[x,eave,z],[0,ridge,z],0.042);
      solid.box(steel,s*5.03,3.68,z-0.12,0.24,7.36,0.24,false);
    }
    solid.beam(steel,[x,eave,front],[x,eave,rear],0.092);
    solid.face(0x242c38,[x,0.86,front],[x,6.62,front],[x,6.62,rear],[x,0.86,rear]);
    // Eșarfă bombată pe latura dinspre sală.
    solid.face([0x132335,0x384554,0x213040,0x192331],
      [s*4.54,0.86,front],[s*4.97,0.86,front],[s*4.87,6.62,front],[s*4.73,6.62,front]);
  }
  mesh(group,'Berărie · acoperiș în două ape',roof,m.solid).castShadow = true;
  sign(solid,lit);
}

function display(group, m) {
  const sky = new Batch(), strips = new Batch();
  // Peisaj luminos original. Fiecare șir de culoare are două capete fixe.
  const colors = [0x10437a,0x067ca4,0x7ad4ea,0xffdb9c,0xfff3d9,0x54cade,0x1664b6];
  const point = (i,j) => [
    (i/12-0.5)*6.54,
    1.32+j*4.35/6+(j===0 || j===6 ? 0 : 0.21*Math.sin(i*0.68+j)),
    front-4.55,
  ];
  for (let j=0; j<6; j++) for (let i=0; i<12; i++) {
    const a=colors[j], b=colors[j+1];
    sky.face([a,a,b,b],point(i,j),point(i+1,j),point(i+1,j+1),point(i,j+1));
  }
  for (const s of [-1,1]) {
    for (const [offset,lo,hi] of [[6.17,0.71,6.71],[8.21,1.32,6.12]]) {
      const l=s*offset-0.29, r=l+0.58, z=front;
      strips.face(linen,[l,lo,z],[r,lo,z],[r,hi,z],[l,hi,z]);
      for (let j=0; j<4; j++) {
        const a=[0x132854,0x127cba,0x5bcfdf,0x145398,0x142038];
        const at=(x,k)=>[x,lo+0.044+(hi-lo-0.088)*k/4,z+0.014];
        strips.face([a[j],a[j],a[j+1],a[j+1]],at(l+0.04,j),at(r-0.04,j),at(r-0.04,j+1),at(l+0.04,j+1));
      }
    }
  }
  mesh(group,'Berărie · peisaj LED',sky,m.lit);
  mesh(group,'Berărie · patru benzi LED',strips,m.lit);
}

function towers(solid, fine, lit) {
  for (const s of [-1,1]) {
    const start=s*5.93, end=s*8.46;
    for (const z of [front-0.23,front-2.25]) {
      for (const x of [start,end]) solid.box(steel,x,4.6,z,0.093,9.2,0.093,false);
      for (let i=0; i<5; i++) {
        const y=i*1.84;
        solid.beam(steel,[start,y+0.04,z],[end,y+0.04,z],0.045);
        solid.beam(steel,[i%2 ? start : end,y+0.04,z],[i%2 ? end : start,y+1.84,z],0.046);
      }
      solid.beam(steel,[start,9.2,z],[end,9.2,z],0.06);
    }
    for (const x of [start,end]) {
      for (let i=0; i<=5; i++) solid.beam(steel,[x,0.04+i*1.84,front-2.25],[x,0.04+i*1.84,front-0.23],0.04);
    }
    const x=s*7.31;
    solid.beam(dark,[x,6,front-0.4],[x,9.2,front-0.4],0.04);
    for (let i=0; i<7; i++) {
      const z=front-0.78+0.022*Math.max(0,i-3)**2;
      solid.box(0x0d151a,x,5.83-0.4*i,z,0.74,0.39,0.68);
      fine.box(0x252731,x,5.68-0.4*i,z+0.345,0.67,0.027,0.019);
    }
    for (const x of [6.4,7.91]) {
      solid.box(dark,s*x,8.48,front-0.35,0.62,0.33,0.34);
      for (const d of [-0.14,0.14]) lit.box(0xffaf55,s*x+d,8.48,front-0.17,0.122,0.16,0.044);
    }
    for (const x of [1.32,3.97]) {
      solid.box(dark,s*x,6.44,front-0.36,0.91,0.32,0.59);
      for (const d of [-0.29,0,0.29]) lit.box(linen,s*x+d,6.44,front-0.05,0.13,0.13,0.07);
    }
  }
}

export function concert(group,m,solid,lit,fine) {
  solid.box(0x171b23,0,0.42,front-3.54,10.36,0.78,7.58,false);
  solid.box(0x3e444d,0,0.84,front-3.54,10.5,0.08,7.64);
  solid.box(dark,0,3.48,front-4.75,6.66,4.5,0.38);
  for (const s of [-1,1]) {
    solid.box(steel,s*3.46,3.59,front-4.89,0.14,5.46,0.14);
    for (const x of [2.67,4.02]) {
      solid.box(dark,s*x,1.08,front-0.37,0.72,0.4,0.51);
      fine.box(steel,s*x,1.11,front-0.10,0.46,0.045,0.02);
    }
  }
  canopy(group,m,solid,lit);
  towers(solid,fine,lit);
  display(group,m);
}
