import * as T from 'three';
import { batch, coal, ice, ink, iris, rose, steel, sun, zinc } from './structure.js';
import { frames, fronton, halfSpan, portraits, setback } from './facade.js';
import { screens } from './screens.js';
import { beams, ribbons } from './lights.js';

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
    for (const z of [15, 24]) tower(s*19, z, 2.4, 3.2, 20, 10);
    truss([s*19, 18.9, 12], [s*19, 18.9, 27], [0, 1.6, 0], 16);
    for (let z = 11; z < 27; z += 5) {
      strut([s*20, 20.65, z], [0, 20.65, z+5], 0.22, steel);
    }
    box(s*19, 10.1, 19, 0.22, 16, 13.5, ink);
    box(s*25, 1.05, 19, 8, 2.1, 13, ink);
    for (let j = 0; j < 12; j++) box(s*25, 1.99-0.17*j, 25.7+0.34*j, 3.2, 0.17, 0.36, steel);
  }
  for (const z of [12, 16, 20, 26]) {
    truss([-21, 19, z], [21, 19, z], [0, 1.5, 0], 23);
    for (const x of [-18, -9, 0, 9, 18]) box(x, 18.36, z, 1, 1.02, 0.88, ink);
  }
  box(0, 20.55, 19.6, 42, 0.24, 15.4, 0x303d50);
  box(0, 11.2, 25.6, 38, 18.2, 0.2, ink);
  // Sub fronton, un acoperiș îngust lasă lumina să treacă prin ambele aripi.
  box(0, 20.25, 8.91, 16.4, 0.35, 6, coal);
  for (const s of [-1, 1]) {
    const yaw = -s*Math.atan2(4, 8);
    box(s*4, 20.13, 4.1, 9, 1.65, 1.32, steel, yaw);
    r.neon(s*4.3, 20.13, 3.4, 7.3, 0.24, 0.14, ice, yaw);
    truss([s*8, 20, 6], [s*8, 20, 14], [0, 0.7, 0], 6);
    box(s*8, 11, 6.4, 1.38, 18, 1.8, coal);
    r.neon(s*8, 11, 5.43, 0.37, 17.9, 0.11, ice);
  }
}

// Motivul eclipsei în planul înclinat al frontonului. Tuburile folosesc
// același lot de instanțe și același reglaj zi/noapte ca benzile portalurilor.
function corona({ lights }) {
  const plane = new T.Matrix4().makeRotationX(-Math.atan2(fronton.retreat, fronton.drop))
    .setPosition(0, fronton.y, fronton.z);
  function stripe([x,y], [u,v], width, color) {
    const matrix = new T.Matrix4().makeRotationZ(Math.atan2(v-y,u-x))
      .scale(new T.Vector3(Math.hypot(u-x,v-y), width, 0.065))
      .setPosition((x+u)/2, (y+v)/2, -0.13);
    lights.push({ matrix: matrix.premultiply(plane), color });
  }
  for (const s of [-1, 1]) stripe([s*4.8,-0.41], [0,-8.66], 0.14, 0xc3fa65);
  stripe([-4.8,-0.41], [4.8,-0.41], 0.14, 0xc3fa65);
  const orbit = a => [1.46*Math.cos(a), 1.46*Math.sin(a)-3.04];
  for (let i = 0; i < 36; i++) {
    const a = i*Math.PI/18;
    stripe(orbit(a), orbit(a+Math.PI/18), i < 18 ? 0.28 : 0.12, i < 18 ? sun : ice);
  }
  for (let j = 0; j < 3; j++) {
    const w = 1.3-j*0.32;
    stripe([-w,-4.95-j*0.36], [w,-4.95-j*0.36], 0.13, ice);
  }
}

// Prisma are muchia de sus la Y local 0, vârful la −1 și fața la Z local −0,5.
// Înclinăm în jurul muchiei vizibile, fără forfecare în instanțele GLB.
function facets(r) {
  const parts = [];
  function plate(x, y, z, width, height, depth, color, retreat = 0) {
    const angle = -Math.atan2(retreat, height);
    const matrix = new T.Matrix4().makeRotationX(angle)
      .scale(new T.Vector3(width, Math.hypot(height, retreat), depth));
    matrix.setPosition(x, y-Math.sin(angle)*depth/2, z+Math.cos(angle)*depth/2);
    parts.push({ matrix, color });
  }
  const { y, z, width, drop, retreat } = fronton;
  plate(0, y, z, width, drop, 0.58, 0x9aca53, retreat);
  plate(0, y-0.47, z+0.33, 8.85, 5.9, 0.08, ink, 5.9*retreat/drop);
  corona(r);
  for (const s of [-1, 1]) {
    r.strut([s*4.8, y, z+0.25], [s*4.8, 25.4, 3.7], 0.16);
    r.strut([0, y-drop+0.1, z+retreat+0.25], [s*3, 20.3, 6.4], 0.14);
    wings(r, s, plate);
  }
  const prism = new T.CylinderGeometry(1, 1, 1, 3).rotateX(Math.PI/2)
    .translate(0, -0.5, 0).scale(1/Math.sqrt(3), 2/3, 1);
  batch(r.group, 'Fațete triunghiulare', prism, new T.MeshStandardMaterial({
    roughness: 0.34, metalness: 0.32,
  }), parts);
}

// Două traverse în V. Cele patru tălpi au altă adâncime decât muchiile de sus.
function corner(r, plate, s, { x, y, z, foot, stop, accent, span = halfSpan }) {
  const { box, neon, strut, truss, strip } = r;
  const top = y+1.29, base = foot ? foot[0]+1.29 : stop;
  const length = Math.hypot(span, setback);
  const levels = foot ? [[y,z], foot] : [[y,z]];
  for (const side of [-1, 1]) {
    const dx = s*side*span, end = s*x+dx;
    const yaw = -s*side*Math.atan2(setback, span);
    const back = z+setback+1.4;
    box(end, (top+base)/2, back, 1.6, top-base, 1.56, zinc);
    box(end, (top+base)/2, back-0.8, 0.88, top-base, 0.09, coal);
    for (const k of [0.25, 0.75]) {
      strip(end, base+(top-base)*k, back-0.89, 0.54, (top-base)*0.43, accent);
    }
    for (const [tip, front] of levels) {
      const cy = tip+1.29;
      box(s*x+dx/2, cy, front+1.4+setback/2, length+0.38, 2.46, 1.5, 0x829497, yaw);
      box(end, cy, front+setback+1.4, 1.66, 2.49, 1.59, 0x96b15b);
      box(s*x+dx/2, cy, front+0.4+setback/2, length, 1.19, 0.16, coal, yaw);
      for (const k of [0.34, 0.72]) {
        strip(s*x+dx*k, cy, front+setback*k+0.21, length*0.36, 0.8, accent, yaw);
      }
    }
    for (let j = 0; j < 3; j++) {
      const t = 0.22+j*0.13;
      box(s*x+dx*t, y-0.29, z+1.4+setback*t, 0.42, 0.66, 0.44, ink);
      neon(s*x+dx*t, y-0.5, z+1.15+setback*t, 0.28, 0.12, 0.09, sun);
    }
    // Ferma orizontală rămâne vizibilă de sus, printre cele două brațe.
    const cap = y+2.43;
    box(s*x+dx/2, cap+0.12, z+1.4+setback/2, length+0.2, 0.06, 1.52, zinc, yaw);
    for (let j = 1; j <= 5; j++) {
      const t = j/6, u = s*x+dx*t;
      strut([u, cap, z+1.4+setback*t], [u, cap, back], 0.11);
      strut([u, cap, z+1.4+setback*t], [u+dx/6, cap, back], 0.1);
    }
    strut([s*x, cap, z+1.4], [end, cap, back], 0.12);
    strut([s*x, cap, back], [end, cap, back], 0.17);
    strut([end, cap, back], [end, top, 14], 0.18);
    if (base < 10) {
      box(end, base/2, back, 0.64, base, 0.66, coal);
      strut([end, base, back], [end, 0.24, back+4], 0.24, steel);
    }
  }
  truss([s*x-span, top-0.8, z+setback+1.4], [s*x+span, top-0.8, z+setback+1.4], [0, 0.8, 0], 10);
  for (const [tip, front] of levels) {
    plate(s*x, tip+2.58, front, 3.05, 2.58, 0.52, 0xdce9ea);
    box(s*x, tip+2.14, front-0.11, 0.36, 0.7, 0.36, ink);
    neon(s*x, tip+1.84, front-0.29, 0.23, 0.14, 0.11, sun);
  }
}

function wings(r, s, plate) {
  const { box, tower, truss, strut } = r;
  for (const frame of frames) corner(r, plate, s, frame);
  for (const [x, h] of [[14, 26], [29, 28.5], [38, 22.7], [50, 17.8]]) {
    tower(s*x, 16, 1.9, 4, h, 13);
    strut([s*x, h, 16], [s*x, 0.3, 21], 0.29, steel);
  }
  // File de schelă retrase, cu goluri vizibile printre cadre.
  for (const [left, right, h] of [[2, 14, 24], [14, 22, 27], [22, 29, 28], [29, 38, 22], [38, 45, 23], [45, 53, 18]]) {
    for (let j = 0; j < 4; j++) {
      const a = s*(left+(right-left)*j/4), b = a+s*(right-left)/4;
      const bottom = left < 14 ? 20.7 : 5;
      for (const z of [14, 19]) {
        strut([a, bottom, z], [a, h, z], 0.095);
        for (let y = bottom; y < h; y += 2) {
          const next = Math.min(h, y+2);
          strut([a, y, z], [b, y, z], 0.09);
          strut([a, y, z], [b, next, z], 0.075);
          if (z === 14) {
            strut([a, y, z], [a, next, 19], 0.075);
            strut([a, y, z], [a, y, 19], 0.095);
          }
        }
      }
    }
  }
  for (const [x, y, z, count] of [[9.75, 18.8, 4.3, 11], [12.1, 17.2, 5.2, 9], [32, 19.5, 8.6, 11]]) {
    truss([s*x, y+1, z], [s*x, y+1, 15], [0, 0.78, 0], 6);
    speakers(r, s*x, y, z, count);
  }
  for (const { x, y, z, width, height } of portraits) {
    for (const i of [-1, 1]) {
      const anchor = s*x+i*width*0.4;
      strut([anchor, y+height/2+4, 14], [anchor, y+height/2, z+0.2], 0.13);
    }
  }
  // Lățimea totală include platformele tehnice joase de la capete.
  box(s*15.5, 3.94, 2.55, 11, 3.5, 3.3, 0x89ad4e);
  for (const [start, end, h, front] of [[21, 30, 5.7, 1.1], [30, 55, 4.25, 1.4], [55, 71, 3.34, 0.6]]) {
    const n = Math.ceil((end-start)/3), width = (end-start)/n;
    box(s*(start+end)/2, h/2, (front+17.6)/2, end-start, h, 17.6-front, ink);
    for (let i = 0; i < n; i++) {
      box(s*(start+(i+0.5)*width), h/2, front-0.13, width-0.025, h, 0.24, 0x89ad4e);
    }
  }
  // Marginea platformelor tehnice, sub linia decorului măsurat.
  truss([s*55, 3.45, 16], [s*70.5, 3.45, 16], [0, 1.12, 0], 14);
  truss([s*70.5, 3.45, 1], [s*70.5, 3.45, 16], [0, 1.12, 0], 14);
  for (let i = 0; i < 5; i++) {
    const x = s*(56.8+i*2.7);
    box(x, 3.87, 11, 2.12, 1.06, 2.8, coal);
    box(x, 4.42, 11, 2.18, 0.09, 2.84, steel);
    box(x, 4.06, 9.56, 1.74, 0.28, 0.1, ink);
  }
  for (let i = 0; i < 10; i++) {
    const x = s*(23+i*5);
    box(x, 0.79, -1.11, 1.64, 1.58, 1.06, coal);
    box(x, 0.79, -1.66, 1.46, 1.4, 0.06, ink);
  }
}

function deck({ box, neon, strut }) {
  // Racord la capătul pasarelei. Pe laterale retragem muchia în spatele benzilor.
  box(0, 1.05, 13.45, 42, 2.10, 25.1, ink);
  box(0, 2.14, 13.45, 42.24, 0.08, 25.1, steel);
  box(0, 1.05, 0.45, 20, 2.10, 0.9, ink);
  box(0, 2.14, 0.45, 20, 0.08, 0.9, steel);
  box(0, 2.74, 9, 16, 1.12, 4.7, ink);
  for (let i = 0; i < 6; i++) {
    box(0, 2.24+i*0.18, 4.72+i*0.35, 10, 0.17, 0.35, coal);
    neon(0, 2.31+i*0.18, 4.54+i*0.35, 10, 0.04, 0.05, i%2 ? sun : ice);
  }
  box(0, 3.87, 8.42, 6, 1.14, 1.23, coal);
  neon(0, 4.41, 7.8, 5.84, 0.065, 0.07, ice);
  for (const s of [-1, 1]) {
    box(s*6.3, 2.16, -0.38, 6.7, 0.13, 0.8, coal);
    neon(s*6.4, 1.97, -0.04, 6.8, 0.13, 0.19, ice);
    for (let j = 0; j < 4; j++) {
      const x = s*(3.92+j*1.63);
      box(x, 0.92, -0.07, 1.56, 1.76, 0.12, coal);
      box(x, 0.98, -0.14, 1.41, 1.42, 0.045, ink);
      neon(x, 0.21, -0.17, 1.37, 0.076, 0.08, j%3 ? iris : ice);
    }
    box(s*1.8, 4.55, 8.3, 1.04, 0.22, 0.72, ink);
    for (let i = 0; i < 4; i++) {
      const x = s*(3.8+1.75*i);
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
  const bands = ribbons(r);
  facets({ ...r, strip: bands.strip });
  deck(r);
  const video = screens(r);
  let move;
  const reflection = wash(r.group, spot => {
    move = beams(r, spot);
    for (const s of [-1, 1]) {
      portraits.forEach(({ x,y,z }, i) => spot(s*x, y, z-0.28, i ? 16 : 20, i ? 19 : 23, i ? iris : rose));
      for (let i = 0; i < 6; i++) {
        const x = s*(6.3+i*11.4);
        spot(x, 0.012, 2, 25, 17, 0, true);
        spot(x, 0.017, -1.3, 21, 24, i%2 ? rose : ice, true);
      }
      spot(s*10, 2.192, 4, 14, 18, iris, true);
      spot(s*5, 2.194, 2, 12, 9, rose, true);
    }
  });
  const illuminate = bands.animate(r.finish(), reflection);
  return (time, state) => {
    const cue = illuminate(time, state);
    video(time, state, cue);
    move(time, state, cue);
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
