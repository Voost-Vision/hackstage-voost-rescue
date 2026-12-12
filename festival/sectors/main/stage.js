import { coal, ice, ink, iris, rose, steel, sun, zinc } from './structure.js';
import { screens } from './screens.js';
import { beams } from './lights.js';

// Montanții, grinda de sus și fețele teșite au aceeași secțiune în planul fațadei.
function portal({ bar, lights, strut }, x, z, half, base, top, cut, accent, width) {
  const edges = [
    [-half, base], [-half, top-cut], [cut-half, top],
    [half-cut, top], [half, top-cut], [half, base],
  ];
  for (let i = 1; i < edges.length; i++) {
    const [xa, ya] = edges[i-1], [xb, yb] = edges[i];
    const length = Math.hypot(yb-ya, xb-xa);
    const point = (fraction, offset, depth) => [
      x + xa + fraction*(xb-xa) - offset*(yb-ya)/length,
      ya + fraction*(yb-ya) + offset*(xb-xa)/length,
      z + depth,
    ];
    bar(point(0,0,0), point(1,0,0), width, coal, undefined, 0.96);
    for (const s of [-1, 1]) {
      const d = s*width*0.41;
      bar(point(0,d,-0.5), point(1,d,-0.5), 0.1, steel);
      bar(point(0,d,-0.59), point(1,d,-0.59), 0.131, s > 0 ? accent : 0xffe6c6, lights);
    }
    const bays = Math.ceil(length / 1.45);
    for (let j = 0; j < bays; j++) {
      if (width > 1 && (j%4 === 0 || j%4 === 1)) {
        bar(point((j+0.12)/bays, 0, -0.65), point((j+0.88)/bays, 0, -0.65),
          0.27, j%4 ? accent : sun, lights, 0.1);
      }
      const d = (j%2 ? 1 : -1)*width*0.36;
      strut(point(j/bays, d, -0.55), point((j+1)/bays, -d, -0.55), 0.11, zinc);
    }
  }
}

function speakers({ box, bar, strut }, x, y, z, count) {
  box(x, y, z, 2.45, 0.32, 1.65, ink);
  for (const s of [-1, 1]) strut([x+s, y, z], [x, y+0.93, z], 0.09);
  for (let i = 0; i < count; i++) {
    const d = Math.max(0, i-count+5);
    const p = z + d*d*0.055;
    const h = y-0.6-0.85*i;
    box(x, h, p, 2.16, 0.795, 1.17, ink);
    box(x, h+0.25, p-0.6, 2.05, 0.046, 0.06, steel);
    if (i%2 === 0) box(x+0.8, h-0.2, p-0.6, 0.14, 0.065, 0.06, zinc);
  }
  bar([x, y, z+0.58], [x, y-count*0.81, z+1.23], 0.23, coal);
}

function roof(r) {
  const { box, tower, truss, strut } = r;
  // La +Z, structura rămâne lizibilă și într-un cadru de dronă dinspre culise.
  for (const s of [-1, 1]) {
    for (const z of [4, 24]) tower(s*20, z, 2.4, 3.2, 27.1, 11);
    truss([s*20, 25.7, 0], [s*20, 25.7, 27], [0, 1.6, 0], 16);
    for (let z = 1; z < 27; z += 5) {
      strut([s*20, 27.75, z], [0, 27.75, z+5], 0.22, steel);
    }
    box(s*20, 13.2, 13.8, 0.22, 21, 14.8, ink);
    box(s*25, 1.05, 19, 8, 2.1, 13, ink);
    for (let j = 0; j < 12; j++) box(s*25, 1.99-0.17*j, 25.7+0.34*j, 3.2, 0.17, 0.36, steel);
  }
  for (const z of [1, 7, 13, 19, 26]) {
    truss([-21, 25.9, z], [21, 25.9, z], [0, 1.5, 0], 23);
    for (const x of [-18, -9, 0, 9, 18]) box(x, 25.26, z, 1, 1.02, 0.88, ink);
  }
  for (const x of [-15, -12, -6, 0, 6, 12, 15]) {
    strut([x, 21.76, 12.35], [x, 25.9, 13], 0.14);
    box(x, 25.41, 12.82, 0.39, 0.66, 0.47, coal);
  }
  truss([-16, 22.14, 12.42], [16, 22.14, 12.42], [0, 0.74, 0], 24);
  box(0, 27.5, 13.6, 42, 0.24, 27.4, 0x303d50);
  box(0, 13.7, 25.6, 38, 23.2, 0.2, ink);
  portal(r, 0, 0.7, 20.2, 1.45, 27.45, 3.9, ice, 1.22);
  portal(r, 0, 5.2, 18.9, 2.13, 25.3, 3.3, rose, 0.85);
  portal(r, 0, 10.1, 17.2, 2.13, 23.75, 2.45, sun, 0.7);
}

function wings(r, s) {
  const { box, truss, tower, neon, strut } = r;
  for (const [x, z, top, span, color] of [[32, 1.25, 29.8, 8.75, rose], [52, 3.4, 22.25, 7.65, ice]]) {
    for (const sign of [-1, 1]) {
      const u = s*(x+sign*span);
      tower(u, z+3, 1.75, 3.6, top-0.7, 11);
      strut([u, top-1.6, z+4], [u, 0.2, z+15], 0.38, steel);
      box(u, 0.48, z+15, 2, 0.96, 2);
    }
    truss([s*(x-span), top-1.2, z+4], [s*(x+span), top-1.2, z+4], [0, 1.2, 0], 11);
    portal(r, s*x, z, span, 0, top, 2.8, color, 1.31);
    portal(r, s*x, z+2.7, span-1.53, 0, top-3, 1.7, iris, 0.65);
    for (const sign of [-1, 1]) {
      const u = s*x + sign*(x === 32 ? 4 : 3);
      const bottom = x === 32 ? 22.72 : 18.52;
      strut([u, top-1, z+4], [u, bottom, x === 32 ? 5.3 : 8.3], 0.16);
      box(u+sign*2, top-6.86, z+0.28, 1, 3.06, 0.38, ink);
      box(u+sign*2, top-6.86, z+1.66, 0.25, 0.32, 2.8, coal);
      for (let j = 0; j < 5; j++) neon(u+sign*2, top-5.8-j*0.52, z, 0.84, 0.18, 0.33, j%2 ? sun : color);
    }
  }
  tower(s*67, 11, 3, 4, 18.7, 9);
  truss([s*58, 18, 9], [s*71, 18, 9], [0, 1.2, 0], 10);
  truss([s*66, 17.8, 9], [s*66, 17.8, 3], [0, 1.0, 0], 6);
  speakers(r, s*66, 16.8, 3, 11);
  truss([s*19, 23, 1.4], [s*24, 23, 1.4], [0, 1, 0], 5);
  speakers(r, s*21.75, 22, 1.4, 14);
  for (const [x, h] of [[44, 20], [63, 17]]) {
    box(s*x, h/2, 7.54, 1.1, h, 2.1, steel);
    neon(s*x, h+0.1, 7.54, 1.1, 0.22, 2.1, rose);
  }
  box(s*43, 0.79, 10, 43.8, 1.58, 16, ink);
  for (let i = 0; i < 22; i++) {
    const x = s*(22.7+1.92*i);
    box(x, 0.74, 1.25, 1.82, 1.48, 1.43, coal);
    box(x, 0.74, 0.51, 1.61, 1.23, 0.08, ink);
    for (const j of [-1, 1]) box(x+j*0.68, 0.72, 0.45, 0.05, 0.84, 0.055, steel);
    neon(x, 1.6, 0.66, 1.7, 0.105, 0.33, i%3 ? rose : sun);
  }
}

function deck({ box, neon, strut }) {
  box(0, 1.05, 13, 42, 2.10, 26, ink);
  box(0, 2.14, 13, 42.24, 0.08, 26, steel);
  box(0, 2.74, 9, 16, 1.12, 4.7, ink);
  for (let i = 0; i < 6; i++) {
    box(0, 2.24+i*0.18, 4.72+i*0.35, 10, 0.17, 0.35, coal);
    neon(0, 2.31+i*0.18, 4.54+i*0.35, 10, 0.04, 0.05, i%2 ? sun : ice);
  }
  box(0, 3.87, 8.42, 6, 1.14, 1.23, coal);
  neon(0, 4.41, 7.8, 5.84, 0.065, 0.07, ice);
  for (const s of [-1, 1]) {
    neon(s*12, 1.97, -0.04, 18, 0.13, 0.19, ice);
    for (let j = 0; j < 11; j++) {
      const x = s*(3.92+j*1.63);
      box(x, 0.92, -0.07, 1.56, 1.76, 0.12, coal);
      box(x, 0.98, -0.14, 1.41, 1.42, 0.045, ink);
      neon(x, 0.21, -0.17, 1.37, 0.076, 0.08, j%3 ? iris : ice);
    }
    box(s*1.8, 4.55, 8.3, 1.04, 0.22, 0.72, ink);
    for (let i = 0; i < 7; i++) {
      const x = s*(3.8+2.55*i);
      box(x, 2.42, 1.7, 1.25, 0.47, 0.91, ink);
      strut([x-0.55, 2.65, 1.63], [x+0.55, 2.65, 1.63], 0.046);
    }
    for (let i = 0; i < 4; i++) {
      box(s*(13+i*1.2), 2.72, 7, 1.14, 1.08, 0.76, ink);
      box(s*(13+i*1.2), 3.22, 7, 1.18, 0.085, 0.82, zinc);
    }
  }
}

export function stage(r, wash) {
  roof(r);
  // Cadru suspendat, independent de grafica originală de pe ecrane.
  for (const [width,depth,top,bottom,color] of [[6.2,-.54,28.8,22.4,ice],[4.9,-.6,28.26,23.24,rose]]) {
    for(const side of [-1,1]) r.bar([side*width,top,depth],[0,bottom,depth],.32,color,r.lights);
    r.bar([-width,top,depth],[width,top,depth],.32,color,r.lights);
  }
  for (const s of [-1, 1]) wings(r, s);
  deck(r);
  const video = screens(r);
  let move;
  wash(r.group, spot => {
    move = beams(r, spot);
    for (const s of [-1, 1]) {
      spot(s*32, 15, 0.29, 27, 30, rose);
      spot(s*52, 12, 2.6, 20, 24, iris);
      for (let i = 0; i < 6; i++) {
        const x = s*(6.3+i*11.4);
        spot(x, 0.012, 2, 25, 17, 0, true);
        spot(x, 0.017, -1.3, 21, 24, i%2 ? rose : ice, true);
      }
      spot(s*10, 2.192, 4, 14, 18, iris, true);
      spot(s*5, 2.194, 2, 12, 9, rose, true);
    }
  });
  r.finish();
  return (time, state) => {
    video(time, state);
    move(time, state);
  };
}

export function delay(r, wash) {
  const { tower, box, strut, neon } = r;
  tower(0, 0, 2.8, 3.4, 16.3, 8);
  box(0, 16.4, -1.8, 3.4, 0.57, 7.2, ink);
  speakers(r, 0, 15.4, -4.18, 9);
  for (const s of [-1, 1]) {
    neon(s*1.48, 8.4, -1.8, 0.12, 15.4, 0.17, ice);
    strut([s*1.35, 14.8, 0], [s*3.1, 0, 3], 0.2);
    neon(s, 16.84, -3.72, 0.5, 0.45, 0.64, sun);
  }
  wash(r.group, spot => {
    spot(0, 0.012, 0, 8, 10, 0, true);
    spot(0, 16.83, -4.3, 6, 5, sun);
  });
  r.finish();
}
