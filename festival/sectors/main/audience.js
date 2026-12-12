import * as T from 'three';
import { coal, ice, ink, iris, rose, steel, sun, zinc } from './structure.js';

export function flooring(r, rng) {
  // Module de 2 m desenate pe aceeași textură.
  const n = 1024, data = new Uint8Array(n*n*4);
  const tiles = Array.from({ length: 64 }, () => rng()*7);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const x=-250+210*(i+.5)/n,z=190-226*(j+.5)/n;
    const dx=x+88,dz=z-5,d=Math.hypot(dx,dz);
    const seam=i%10===0||j%9===0;
    const grit = tiles[8*((j>>3)%8)+((i>>3)%8)] + rng()*10 - (seam ? 12 : 0);
    let rgb=[75+grit,83+grit,92+grit];
    if(z<45 && Math.abs(x+140)>6){
      const grass=18*rng()+4*Math.cos(x*.64)+3*Math.sin(z*.25+x*.04);
      rgb=[112+grass,135+grass,69+grass];
      if(d<15 || Math.abs(dz+.51*dx)<3.3 || Math.abs(dz-.61*dx)<3.3)
        rgb=[186+grit,164+grit,134+grit];
      if(d<9)rgb=[56+grass,78+grass,42+grass];
    }
    if(Math.abs(x+140)<6)rgb=[112+grit,118+grit,116+grit];
    data.set([...rgb, 255], 4*(j*n+i));
  }
  const map = new T.DataTexture(data, n, n);
  map.wrapS = map.wrapT = T.RepeatWrapping;
  map.anisotropy = 4;
  map.colorSpace = T.SRGBColorSpace;
  map.generateMipmaps = true;
  map.minFilter = T.LinearMipmapLinearFilter;
  map.magFilter = T.LinearFilter;
  map.needsUpdate = true;
  const pad = new T.Mesh(new T.PlaneGeometry(210, 226).rotateX(-Math.PI/2),
    new T.MeshStandardMaterial({ map, roughness: 0.81 }));
  pad.name = 'Podea modulară';
  pad.receiveShadow = true;
  r.group.add(pad);
}

function barrier({ box, strut }, x, z, length, across = false) {
  const panel = (u, y, w, h, d, color) => {
    if (across) box(x+u, y, z, w, h, d, color);
    else box(x, y, z+u, d, h, w, color);
  };
  panel(0, 0.52, length, 0.94, 0.1, steel);
  panel(0, 1.07, length, 0.098, 0.16, zinc);
  const count = Math.ceil(length / 1.85);
  for (let i = 0; i <= count; i++) {
    const u = length*(i/count-0.5);
    panel(u, 0.55, 0.07, 1.1, 0.19, coal);
    const a = across ? [x+u, 0.78, z] : [x, 0.78, z+u];
    const b = across ? [x+u, 0.05, z+0.54] : [x-Math.sign(x)*0.46, 0.05, z+u];
    strut(a, b, 0.065);
  }
}

export function runway(r, wash) {
  const { box, neon } = r;
  // Pivot în centrul podiumului. La capăt, un octogon cu apotema de 5,4 m.
  const a = 5.4, edge = 2*a*Math.tan(Math.PI/8);
  const boundary = new T.Shape();
  const join = a+edge/2-3;
  boundary.moveTo(-3, -22);
  boundary.lineTo(-3, 17-join);
  boundary.lineTo(-a, 17-edge/2);
  boundary.lineTo(-a, 17+edge/2);
  boundary.lineTo(-edge/2, 17+a);
  // Decupaj pentru scară în interiorul amprentei inițiale.
  const half = 1.43, steps = 12, tread = 0.3;
  boundary.lineTo(-half, 17+a);
  boundary.lineTo(-half, 17+a-steps*tread);
  boundary.lineTo(half, 17+a-steps*tread);
  boundary.lineTo(half, 17+a);
  boundary.lineTo(edge/2, 17+a);
  boundary.lineTo(a, 17+edge/2);
  boundary.lineTo(a, 17-edge/2);
  boundary.lineTo(3, 17-join);
  boundary.lineTo(3, -22);
  boundary.closePath();
  const body = new T.ExtrudeGeometry(boundary, { depth: 2.18, bevelEnabled: false });
  body.clearGroups();
  body.rotateX(-Math.PI/2);
  const deck = new T.Mesh(body, new T.MeshStandardMaterial({ color: steel, roughness: 0.52 }));
  deck.name = 'Pasarela cu capăt octogonal';
  deck.receiveShadow = true;
  r.group.add(deck);
  for (let i = 0; i < steps; i++) {
    const y = 2.18*(i+1)/steps, z = -17-a+(i+0.5)*tread;
    box(0, y/2, z, 2*half, y, tread, ink);
    box(0, y-0.02, z-0.11, 2*half, 0.05, 0.095, zinc);
  }
  for (let i = 1; i < 8; i++) {
    if (i === 4) continue;
    const yaw = i*Math.PI/4;
    const dx = a*Math.sin(yaw), dz = a*Math.cos(yaw);
    const cut = (i === 1 || i === 7) ? (3-edge/2)*Math.SQRT2 : 0;
    const shift = Math.sign(dx)*cut/2;
    neon(dx+shift*Math.cos(yaw), 2.166, -17+dz-shift*Math.sin(yaw),
      edge-cut, 0.066, 0.14, i%2 ? ice : sun, yaw);
    for (let j = 0; j < 5; j++) {
      const t = (edge-cut)*(j-2)/5 + shift;
      const x = dx*1.01+t*Math.cos(yaw), z = -17+dz*1.01-t*Math.sin(yaw);
      box(x, 1.02, z, (edge-cut)*0.19, 1.84, 0.11, 0x89ad4e, yaw);
      box(x+dx*0.015, 1.33, z+dz*0.015, (edge-cut)*0.195, 0.43, 0.1, ink, yaw);
      neon(x+dx*0.026, 1.33, z+dz*0.026, (edge-cut)*0.16, 0.12, 0.06, ice, yaw);
    }
  }
  for (const s of [-1, 1]) {
    box(s*(edge/2+half)/2, 1.02, -17-a-0.05, edge/2-half, 1.84, 0.11, 0x89ad4e);
    const length = 39-join;
    neon(s*2.99, 2.184, 22-length/2, 0.095, 0.05, length, ice);
    neon(s*3.07, 0.23, 22-length/2, 0.066, 0.06, length, iris);
    for (let i = 0; i < 17; i++) {
      box(s*3.01, 1.03, 22-length+(i+0.5)*length/17, 0.08, 1.89, length/17-0.035, 0x89ad4e);
      neon(s*2.66, 2.196, -11.2+i*2, 0.16, 0.045, 0.41, i%4 === 0 ? sun : rose);
    }
    for (let i = 0; i < 4; i++) {
      const z = -19.3+i*1.49;
      box(s*4.22, 2.39, z, 0.61, 0.42, 0.78, ink);
      box(s*4.22, 2.62, z, 0.53, 0.08, 0.52, coal);
    }
  }
  wash(r.group, spot => {
    spot(0, 0.012, -17, 18, 19, 0, true);
    for (const s of [-1, 1]) {
      spot(s*2.8, 0.012, 5, 8, 37, 0, true);
      spot(s*2.55, 2.199, 5, 3, 34, ice, true);
      spot(s*4.5, 0.016, -17, 12, 15, ice, true);
    }
  });
  r.finish();
}

export function fencing(r) {
  for (const s of [-1, 1]) {
    // Origine la Z = 50. Pasaje libere la ambele capete ale regiei.
    for (const [z, length] of [[-45, 59], [27, 24], [61.5, 32]]) barrier(r, s*6.66, z, length);
    barrier(r, s*44.5, 77.5, 75.6, true);
    for (const z of [-55, -10, 35, 70]) barrier(r, s*82.93, z, 28);
    for (let i = 0; i < 18; i++) {
      r.neon(s*(8.8+i*4.2), 0.89, 77.435, 0.72, 0.075, 0.054, i%3 ? ice : sun);
    }
  }
  r.finish();
}

export function booth(r, wash) {
  const { box, truss, tower, neon, strut } = r;
  box(0, 0.65, 0, 21, 1.3, 13, ink);
  box(0, 1.34, 0, 21.2, 0.1, 13.2, steel);
  box(0, 3.32, -4.23, 18, 3.89, 3.8, coal);
  box(0, 5.45, 0, 22.4, 0.32, 13.86, steel);
  for (const s of [-1, 1]) {
    tower(s*9.8, -5.3, 1, 1, 5.27, 5);
    tower(s*9.8, 5.3, 1, 1, 5.27, 5);
    truss([-10.94, 4.68, s*5.72], [10.94, 4.68, s*5.72], [0, 0.69, 0], 24);
    neon(0, 5.47, 6.96*s, 22.32, 0.12, 0.09, sun);
    neon(s*11.23, 5.47, 0, 0.09, 0.12, 13.87, rose);
    for (let i = 0; i < 7; i++) box(s*11.19, 1.3-i*0.18, 1.9-i*0.37, 1.38, 0.14, 0.37, steel);
  }
  for (let i = -3; i <= 3; i++) {
    box(i*2.42, 1.97, 3.65, 2.32, 1.16, 1.25, coal);
    box(i*2.42, 2.86, 4, 1.2, 0.72, 0.17, ink);
    neon(i*2.42, 2.87, 3.90, 1.11, 0.6, 0.06, i%2 ? iris : ice);
    for (let j = 0; j < 6; j++) neon(i*2.42+j*0.18-0.45, 2.57, 3.32, 0.063, 0.035, 0.23, j%3 ? ice : sun);
    strut([i*2.42, 1.4, 6.5], [i*2.42, 2.43, 6.5], 0.073);
  }
  box(0, 2.43, 6.5, 20, 0.096, 0.096, zinc);
  for (const z of [-8, 8]) barrier(r, 0, z, 24, true);
  wash(r.group, spot => {
    spot(0, 0.012, 0, 32, 22, 0, true);
    for (const x of [-6, 0, 6]) spot(x, 2.82, 2.75, 6, 5, ice);
  });
  r.finish();
}

export function stand(r, wash, s) {
  const { box, truss, neon, strut } = r;
  const rail = (x, y, z, length) => {
    box(x, y+1.08, z, 0.09, 0.09, length, zinc);
    box(x, y+0.55, z, 0.07, 0.07, length, steel);
    const n = Math.ceil(length/2);
    for (let i = 0; i <= n; i++) strut([x, y, z-length/2+i*length/n], [x, y+1.09, z-length/2+i*length/n], 0.09);
  };
  for (let i = 0; i < 13; i++) {
    const x = s*(i*1.16-8.6), y = 0.49*(i+1);
    box(x, y-0.105, 0, 1.16, 0.21, 56, steel);
    box(x-s*0.55, y-0.33, 0, 0.085, 0.32, 56, coal);
    for (let j = -2; j <= 2; j++) {
      const z = j*11;
      // Bănci continue și scări între sectoare.
      box(x+s*0.23, y+0.195, z, 0.51, 0.39, 9.08, i%3 ? 0x174557 : 0x346071);
      box(x+s*0.45, y+0.52, z, 0.12, 0.42, 9.08, 0x275a72);
      if (j === 2) continue;
      box(x-s*0.8, y-0.31, z+5.5, 0.51, 0.13, 1.87, zinc);
      neon(x-s*1.045, y-0.23, z+5.5, 0.082, 0.033, 1.35, sun);
    }
  }
  box(7.46*s, 6.24, 0, 5.05, 0.26, 56, steel);
  rail(s*9.9, 6.37, 0, 56);
  rail(-s*9.16, 0.45, 0, 56);
  for (let j = -4; j <= 4; j++) {
    const z = j*7;
    truss([-s*8.98, 0.61, z], [s*5.03, 6.21, z], [0, -0.5, 0], 10);
    for (const x of [-5.2, -1.6, 1.8, 4.9]) {
      const y = 0.38 + (x+8.9)*0.412;
      box(s*x, y/2, z, 0.22, y, 0.22, steel);
    }
    truss([s*9, 0, z], [s*9, 11.6, z], [-s*1.34, 0, 0], 8);
    truss([s*9.6, 11, z], [-s*3, 11, z], [0, 0.8, 0], 9);
    strut([s*8.95, 10.74, z], [s*4.11, 0.1, z], 0.2);
    box(s*5, 8.67, z, 0.22, 4.7, 0.22, zinc);
    neon(-s*2.62, 10.89, z, 0.8, 0.19, 0.8, iris);
    if (Math.abs(j) === 4) {
      strut([-s*8.88, 1.61, z], [s*5.1, 7.52, z], 0.14);
      for (let i = 0; i <= 13; i++) {
        const x = (-8.88+1.075*i)*s, y = 0.46+i*0.452;
        strut([x,y,z], [x,y+1.2,z], 0.11);
      }
    }
  }
  for (let i = -4; i < 4; i++) {
    box(s*3.24, 11.97, i*7+3.5, 13.58, 0.29, 6.98, i%2 ? 0x344c61 : 0x41586e);
    neon(-s*3.59, 11.97, i*7+3.5, 0.14, 0.18, 6.86, i%2 ? sun : rose);
  }
  wash(r.group, spot => {
    for (let i = -3; i <= 3; i++) spot(0, 0.012, i*8, 26, 16, 0, true);
  });
  r.finish();
}
