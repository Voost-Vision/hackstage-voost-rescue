import { Batch, mesh, nearby, pose, repeat, tau } from './geometry.js';

const cedar = 0xa65730, oak = 0xd89552, beam = 0x653821, slate = 0x1e363d;
const copper = 0xc9743f, gold = 0xffc077, linen = 0xffe6af, coral = 0xdb6641;

function sign(solid, lit) {
  // Original single-stroke lettering. Each letter occupies a 0.96 × 1.44 m cell.
  const glyphs = {
    B: [[[0,0],[0,6],[3,6],[4,5],[4,4],[3,3],[0,3]],[[3,3],[4,2],[4,1],[3,0],[0,0]]],
    E: [[[4,0],[0,0],[0,6],[4,6]],[[0,3],[3,3]]],
    R: [[[0,0],[0,6],[3,6],[4,5],[4,4],[3,3],[0,3]],[[2,3],[4,0]]],
    Ă: [[[0,0],[0,4],[2,6],[4,4],[4,0]],[[0,2],[4,2]],[[1,7.6],[2,7.15],[3,7.6]]],
    I: [[[2,0],[2,6]],[[1,0],[3,0]],[[1,6],[3,6]]],
  };
  solid.box(slate,0,7.35,3.35,11.86,2.52,0.24);
  for (const [i,c] of [...'BERĂRIE'].entries()) {
    const point = ([x,y]) => [(i-3)*1.5+(x-2)*0.24,6.52+y*0.24,3.54];
    for (const path of glyphs[c]) {
      for (let k=1; k<path.length; k++) lit.beam(linen,point(path[k-1]),point(path[k]),0.088);
    }
  }
  for (const s of [-1,1]) {
    lit.box(gold,0,7.35+s*1.18,3.49,11.8,0.05,0.046);
    for (let k=0; k<6; k++) {
      const a = k*tau/6;
      lit.beam(gold,[s*5.25+Math.cos(a)*0.14,7.35+Math.sin(a)*0.14,3.51],
        [s*5.25+Math.cos(a)*0.37,7.35+Math.sin(a)*0.37,3.51],0.037);
    }
  }
}

function hall(solid, lit, shade, pool, fine) {
  // Raised ventilated ridge. Each folded seam stands above a separate sheet.
  for (const s of [-1,1]) {
    const ridge = [0,11.7], vent = [s*4.52,10.38];
    const high = [s*4.32,9.23], low = [s*18.72,6.05];
    function roof([x,h],[u,k]) {
      for (let i=0; i<28; i++) {
        const z = i*1.2-29.8;
        solid.face([0x28555a,0x2d595b,0x305b5a,0x295459][i%4],
          [x,h,z],[u,k,z],[u,k,z+1.2],[x,h,z+1.2]);
        solid.beam(0x537878,[x,h+0.02,z],[u,k+0.02,z],0.062,3);
      }
    }
    roof(ridge,vent);
    roof(high,low);
    solid.box(copper,18.72*s,5.98,-13,0.18,0.36,33.6);
    lit.box(gold,18.82*s,5.87,-13,0.04,0.073,33.6);
    lit.box(0xffac5f,4.32*s,9.82,-13,0.09,1.15,32);
    for (let i=0; i<=16; i++) {
      solid.box(beam,4.32*s,9.8,-29+i*2,0.23,1.25,0.13);
    }
    for (const x of [6.8,11.2,15.6]) {
      solid.box(cedar,x*s,9.07-(x-4.32)*0.221,-13,0.17,0.27,33.3);
    }
    for (let i=0; i<=4; i++) {
      const z = -29+i*8;
      solid.box(cedar,s*17.84,3.08,z,0.43,6.16,0.43,false);
      solid.box(slate,s*17.84,0.48,z,0.51,0.91,0.51,false);
      solid.beam(oak,[s*17.84,4.05,z],[s*15.3,6.26,z],0.23);
      solid.beam(cedar,[s*18.72,5.92,z],[s*4.3,9.1,z],0.31);
      solid.beam(cedar,[s*4.38,10.2,z],[0,11.52,z],0.29);
      solid.box(beam,s*4.32,8.15,z,0.28,4.36,0.32);
      solid.box(beam,s*8.92,5.91,z,17.84,0.28,0.28);
      for (let k=0; k<3; k++) {
        const x = 4.32+k*3.48;
        const top = [s*(x+1.74),9.03-(x-2.58)*0.221,z];
        solid.beam(oak,[s*x,6.05,z],top,0.127);
        solid.beam(oak,[s*(x+3.48),6.05,z],top,0.127);
      }
      shade.floor(0xffffff,s*17.84,0.046,z,2.84,2.84);
      pool.floor(0xff9949,s*17.84,0.053,z,6,6);
      lit.box(gold,s*17.84,2.44,z,0.52,0.38,0.53);
      for (const y of [0.98,2.16,2.71,4.2,5.6]) fine.box(beam,s*17.84,y,z,0.47,0.082,0.47);
    }
    for (const z of [-29,3.8]) {
      lit.beam(gold,[s*18.72,6.04,z],[s*4.31,9.23,z],0.086);
      lit.beam(gold,[s*4.52,10.38,z],[0,11.7,z],0.086);
    }
  }
  solid.box(beam,0,3,-29,35.65,6,0.23,false);
  for (let i=-32; i<=32; i++) fine.box(cedar,i*0.54,3,-28.84,0.36,6,0.13,false);
  for (const x of [-9,-3,3,9]) for (const z of [-21,-13,-5,3]) {
    solid.beam(slate,[x,4.86,z],[x,5.89,z],0.025,3);
    solid.beam(copper,[x,4.52,z],[x,4.93,z],0.5,8,0.114);
    lit.beam(linen,[x,4.36,z],[x,4.54,z],0.069,6,0.39);
    pool.floor(0xffb051,x,0.054,z,8.2,10.3);
  }
  sign(solid,lit);
}

function barAndStage(solid, metal, lit, shade, pool, fine) {
  solid.box(slate,0,0.52,-25.5,15,1,6.46,false);
  solid.box(cedar,0,1.03,-25.5,15.1,0.19,6.53);
  lit.box(0x70e2e4,0,0.9,-22.21,14.95,0.055,0.06);
  solid.box(slate,0,3.48,-28.48,11.25,4.68,0.37);
  for (let i=-10; i<=10; i++) {
    const h = 0.63+Math.cos(i*0.82)**2*2.88;
    lit.box(i%2 ? gold : coral,i*0.46,3.43,-28.21,0.12,h,0.1);
  }
  for (const s of [-1,1]) {
    for (let i=0; i<3; i++) solid.box(0x18202a,s*6.66,1.6+i*0.996,-23.17,1.21,0.95,1.2);
    for (const z of [-24.9,-23.4]) {
      fine.beam(slate,[s*2.51,1.1,z],[s*2.51,2.84,z],0.035);
      fine.beam(0x33303c,[s*2.51,2.84,z],[s*2.14,2.91,z],0.06);
    }
    // Long timber counters, copper brewing kettles and a continuous manifold.
    solid.box(cedar,s*13.21,0.57,-11,1.11,1.12,15.8,false);
    solid.box(oak,s*13.21,1.18,-11,1.49,0.15,16.05);
    lit.box(gold,s*12.62,1.07,-11,0.08,0.06,15.77);
    metal.beam(copper,[s*16.02,4.42,-18],[s*16.02,4.42,-4],0.113,8);
    shade.floor(0xffffff,s*14.75,0.049,-11,8.8,25);
    pool.floor(0xffbf5b,s*11.54,0.054,-11,7.4,22);
    for (let i=0; i<38; i++) fine.box(beam,s*12.64,0.57,-18.54+i*0.408,0.066,1,0.062);
    for (const z of [-16,-11,-6]) {
      const at = y => [s*16.02,y,z];
      metal.beam(copper,at(0.18),at(2.78),1.19,16);
      metal.beam(0xeb995b,at(2.78),at(3.43),1.19,16,0.38);
      metal.beam(copper,at(3.43),at(4.44),0.19,8);
      for (const y of [0.26,1.14,2.68]) metal.beam(0x7d4428,at(y),at(y+0.1),1.205,16);
      for (const d of [-0.36,0,0.36]) {
        fine.beam(copper,[s*13.41,1.21,z+d],[s*13.41,1.83,z+d],0.049,6);
        fine.beam(slate,[s*13.41,1.72,z+d],[s*13.09,1.72,z+d],0.046,6);
      }
    }
  }
}

function tables(group,m,shade) {
  const seats = [], bench = new Batch(), close = new Batch();
  for (const s of [-1,1]) {
    for (const x of [4.1,8.8]) for (const z of [-16,-11,-6,-1]) seats.push([s*x,z]);
    for (const x of [5.2,14.7]) for (const z of [10,19,28]) {
      for (const d of [-1.57,1.57]) seats.push([s*x,z+d]);
    }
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
  for (const [x,z] of seats) shade.floor(0xffffff,x,0.045,z,4.9,3.92);
  const places = seats.map(([x,z]) => pose(x,0,z));
  repeat(group,'Mese și bănci',bench,m.solid,places);
  return nearby(group,'Blaturi și halbe',close,m.solid,places,17,14);
}

function terrace(solid, lit, shade, pool, fine) {
  for (const s of [-1,1]) for (const x of [5.2,14.7]) for (const z of [10,19,28]) {
    const cx = s*x;
    solid.beam(beam,[cx,0.03,z],[cx,3.94,z],0.079,6);
    solid.box(slate,cx,0.149,z,0.7,0.226,0.7,false);
    const edge = (k,y) => [cx+3.24*Math.cos(k*tau/12),y,z+3.24*Math.sin(k*tau/12)];
    const tip = [cx,3.8,z];
    for (let i=0; i<12; i++) {
      const color = i%2 ? 0xf2d5a5 : (z === 19 ? 0x277274 : coral);
      solid.face(color,tip,edge(i,2.88),edge(i+1,2.88));
      solid.face(color,edge(i,2.88),edge(i,2.68),edge(i+1,2.68),edge(i+1,2.88));
      fine.beam(beam,[cx,3.73,z],edge(i,2.85),0.032,3);
    }
    shade.floor(0xffffff,cx,0.041,z,10.8,10.8);
  }
  // Strings sag between posts. The lowest bulb clears the sunshades.
  for (const z of [5.4,14.5,23.5,32.5]) {
    for (const s of [-1,1]) {
      solid.beam(beam,[s*20,0,z],[s*20,5.62,z],0.119,6);
      solid.box(cedar,s*20,0.37,z,1.9,0.68,1.9,false);
      solid.box(0x687d45,s*20,0.85,z,1.71,0.48,1.71,false);
      shade.floor(0xffffff,s*20,0.046,z,4.21,4.21);
    }
    const wire = x => [x,4.41+1.18*(x/20)**2,z];
    for (let i=-12; i<12; i++) {
      const x = i*20/12;
      solid.beam(slate,wire(x),wire(x+20/12),0.021,3);
      if (i===-12) continue;
      const [,y] = wire(x);
      const bulb = t => [x+Math.cos(t)*0.088,y-0.091,z+Math.sin(t)*0.088];
      for (let k=0; k<4; k++) {
        const a = bulb(k*tau/4), b = bulb((k+1)*tau/4);
        lit.face(linen,[x,y,z],a,b);
        lit.face(linen,[x,y-0.2,z],b,a);
      }
      if (i%4===0) pool.floor(0xffbd63,x,0.051,z,9.4,5.94);
    }
  }
}

export function brewery(group,m) {
  const solid = new Batch(), lit = new Batch(), metal = new Batch(), paving = new Batch();
  const fine = new Batch(), shade = new Batch(), pool = new Batch();
  paving.floor(0xc49572,0,0.029,0,45,68,3.2);
  solid.floor(0x935339,0,0.033,-13,36,32);
  for (let i=-21; i<=21; i++) fine.floor(0x733e2c,i*0.83,0.036,-13,0.016,32);
  for (let i=0; i<17; i++) fine.floor(0x956c55,0,0.033,3.2+i*1.84,45,0.023);
  shade.floor(0xffffff,0,0.04,-13,46,44);
  shade.floor(0xffffff,0,0.044,-25,24,16);
  hall(solid,lit,shade,pool,fine);
  barAndStage(solid,metal,lit,shade,pool,fine);
  terrace(solid,lit,shade,pool,fine);
  const detail = tables(group,m,shade);
  mesh(group,'Curte minerală',paving,m.paving);
  mesh(group,'Șarpantă, terasă și scenă',solid,m.solid).castShadow = true;
  mesh(group,'Cazane de cupru',metal,m.paint);
  mesh(group,'Berărie · luminatoare, litere și ghirlande',lit,m.lit);
  mesh(group,'Berărie · contact',shade,m.shade);
  mesh(group,'Berărie · lumină pe sol',pool,m.glow);
  const joinery = mesh(group,'Tâmplărie, robinete și spițe',fine,m.solid);
  return (eye,high) => {
    joinery.visible = high && eye.lengthSq()<58**2;
    detail(eye,high);
  };
}
