import * as T from 'three';
import { batch, coal, ice, ink, iris, rose, steel, sun, zinc } from './structure.js';
import { screens } from './screens.js';
import { beams } from './lights.js';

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
    for (const z of [4, 24]) tower(s*20, z, 2.4, 3.2, 23.1, 11);
    truss([s*20, 21.7, 0], [s*20, 21.7, 27], [0, 1.6, 0], 16);
    for (let z = 1; z < 27; z += 5) {
      strut([s*20, 23.75, z], [0, 23.75, z+5], 0.22, steel);
    }
    box(s*20, 11.7, 13.8, 0.22, 19, 14.8, ink);
    box(s*25, 1.05, 19, 8, 2.1, 13, ink);
    for (let j = 0; j < 12; j++) box(s*25, 1.99-0.17*j, 25.7+0.34*j, 3.2, 0.17, 0.36, steel);
  }
  for (const z of [1, 7, 13, 19, 26]) {
    truss([-21, 21.9, z], [21, 21.9, z], [0, 1.5, 0], 23);
    for (const x of [-18, -9, 0, 9, 18]) box(x, 21.26, z, 1, 1.02, 0.88, ink);
  }
  for (const x of [-15, -12, -6, 0, 6, 12, 15]) {
    strut([x, 20.96, 12.35], [x, 21.9, 13], 0.14);
    box(x, 22.41, 12.82, 0.39, 0.66, 0.47, coal);
  }
  truss([-16, 22.14, 12.42], [16, 22.14, 12.42], [0, 0.74, 0], 24);
  box(0, 23.5, 13.6, 42, 0.24, 27.4, 0x303d50);
  box(0, 12.2, 25.6, 38, 20.2, 0.2, ink);
  box(0, 22.7, 0.6, 42, 1.8, 1.6, steel);
  r.neon(0, 22.7, -0.24, 41, 0.18, 0.1, ice);
}

// Prisme cu vârful în jos, cu baza la y. O singură geometrie pentru toată fațada.
function facets(r) {
  const parts = [];
  function plate(x, y, z, width, height, depth, color) {
    const matrix = new T.Matrix4().makeScale(width, height, depth).setPosition(x, y, z);
    parts.push({ matrix, color });
  }
  plate(0, 24.3, -1.02, 13.1, 10.4, 0.76, 0x9aca53);
  plate(0, 23.66, -1.44, 10.6, 8.36, 0.14, ink);
  for (const s of [-1, 1]) {
    r.strut([s*5, 24, -1], [s*5, 23, 1], 0.18);
    wings(r, s, plate);
  }
  const prism = new T.CylinderGeometry(1, 1, 1, 3).rotateX(Math.PI/2)
    .translate(0, -0.5, 0).scale(1/Math.sqrt(3), 2/3, 1);
  batch(r.group, 'Fațete triunghiulare', prism, new T.MeshStandardMaterial({
    roughness: 0.34, metalness: 0.32,
  }), parts);
}

// Două fețe oblice se întâlnesc spre public. Montanții sunt retrași la capete.
function corner(r, plate, s, x, z, span, top, base, accent) {
  const { box, neon, strut, truss } = r;
  const depth = span*0.68;
  const forward = z < 3;
  const foot = forward ? Math.min(z, 0.6) : z;
  const length = Math.hypot(span, depth);
  for (const side of [-1, 1]) {
    const dx = s*side*span, end = s*x+dx;
    const yaw = -s*side*Math.atan2(depth, span);
    box(end, (top+base)/2, z+depth, 1.45, top-base, 1.45, steel);
    box(end, (top+base)/2, z+depth-0.76, 0.67, top-base, 0.09, coal);
    neon(end, top-3.1, z+depth-0.84, 0.18, 4.2, 0.1, accent);
    for (const y of [base, top]) {
      const front = y === base ? foot : z;
      box(s*x+dx/2, y, front+depth/2, length+0.45, 1.46, 1.36, steel, yaw);
      box(s*x+dx/2, y, front+depth/2-0.85, length, 0.84, 0.15, coal, yaw);
      for (const k of [0.36, 0.73]) {
        neon(s*x+dx*k, y, front+depth*k-0.99, length*0.31, 0.19, 0.12, accent, yaw);
      }
    }
    for (let j = 0; j < 3; j++) {
      const t = 0.19+j*0.16;
      box(s*x+dx*t, top-1.04, z+depth*t, 0.42, 0.66, 0.44, ink);
      neon(s*x+dx*t, top-1.27, z+depth*t-0.23, 0.28, 0.12, 0.09, sun);
    }
    if (z > foot) box(end, base, depth+(z+foot)/2, 1.36, 1.46, z-foot, steel);
    strut([end, base, z+depth], [end, 0.24, z+depth+4], 0.24, steel);
  }
  truss([s*x-span, top-0.8, z+depth], [s*x+span, top-0.8, z+depth], [0, 0.8, 0], 10);
  for (const y of forward ? [base, top] : [top]) {
    const front = y === base ? foot : z;
    plate(s*x, y+0.78, front-1.19, 3.25, 2.67, 0.42, 0xdce9ea);
    box(s*x, y+0.47, front-1.5, 0.4, 0.52, 0.38, ink);
  }
}

function wings(r, s, plate) {
  const { box, tower, truss, strut } = r;
  // Două planuri decalate la înălțimi diferite.
  for (const args of [
    [16, 9.5, 7, 26, 6.1, ice], [32, 3.6, 8.6, 29.8, 5.2, rose],
    [52, 5.1, 8, 23.5, 4, ice], [21, 0, 5.1, 23.8, 5.7, iris],
    [39, 0.7, 5.8, 26, 3.8, rose], [47, 1.9, 6, 21, 5.1, iris],
    [63, 2.5, 7.1, 17.5, 3.45, ice],
  ]) corner(r, plate, s, ...args);
  for (const [x, h] of [[23.4, 29], [40.6, 29], [60, 22.7], [69, 16.8]]) {
    tower(s*x, 11, 1.9, 4, h, 13);
    strut([s*x, h, 12], [s*x, 0.3, 19], 0.29, steel);
  }
  // File de schelă în spatele golurilor, retrase față de panouri.
  for (const [left, right, h] of [[21, 32, 26], [32, 41, 28], [41, 52, 21], [52, 60, 22], [60, 69, 16]]) {
    for (let j = 0; j < 4; j++) {
      const a = s*(left+(right-left)*j/4), b = a+s*(right-left)/4;
      strut([a, 1, 13], [a, h, 13], 0.095);
      for (let y = 5; y < h; y += 2) {
        strut([a, y, 13], [b, y, 13], 0.09);
        strut([a, y, 13], [b, Math.min(h, y+2), 13], 0.075);
      }
    }
  }
  for (const [x, y, z, count] of [[18, 21, 1, 14], [21, 18.8, 2.4, 12], [44, 19.8, 1.8, 14]]) {
    truss([s*x, y+1, z], [s*x, y+1, 10], [0, 0.78, 0], 6);
    speakers(r, s*x, y, z, count);
  }
  for (const [x, top, bottom, z] of [[32, 29, 22.8, 2.8], [52, 22.7, 18.6, 4.3]]) {
    for (const i of [-1, 1]) strut([s*x+i*3, top, 10], [s*x+i*3, bottom, z], 0.13);
  }
  // Soclu continuu, în trepte, cu rosturi și o culoare plată, fără imprimeu.
  for (const [start, end, h] of [[21, 38, 5.7], [38, 56, 4.86], [56, 71, 3.34]]) {
    const n = Math.ceil((end-start)/3), width = (end-start)/n;
    box(s*(start+end)/2, h/2, 9.1, end-start, h, 17, ink);
    for (let i = 0; i < n; i++) {
      box(s*(start+(i+0.5)*width), h/2, 0.47, width-0.025, h, 0.24, 0x89ad4e);
    }
  }
  for (let i = 0; i < 10; i++) {
    const x = s*(23+i*5);
    box(x, 0.79, -0.17, 1.64, 1.58, 1.06, coal);
    box(x, 0.79, -0.72, 1.46, 1.4, 0.06, ink);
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
  facets(r);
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
  for (const s of [-1, 1]) {
    const x = s*1.35;
    r.truss([x, 16, -5.3], [x, 16, 1.7], [0, 0.83, 0], 7);
    strut([x, 12, -1.7], [x, 16, -4.7], 0.17, steel);
  }
  box(0, 16.02, -4.18, 3, 0.16, 1.58, coal);
  box(0, 0.62, 0, 4.6, 1.24, 4.8, ink);
  speakers(r, 0, 15.4, -4.18, 9);
  for (const s of [-1, 1]) {
    box(s*1.48, 8.4, -1.8, 0.12, 15.4, 0.17, zinc);
    strut([s*1.35, 14.8, 0], [s*3.1, 0, 3], 0.2);
    neon(s, 16.84, -3.72, 0.5, 0.45, 0.64, sun);
  }
  wash(r.group, spot => {
    spot(0, 0.012, 0, 8, 10, 0, true);
    spot(0, 16.83, -4.3, 6, 5, sun);
  });
  r.finish();
}
