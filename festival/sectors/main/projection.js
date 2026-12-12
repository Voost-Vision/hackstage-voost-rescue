// Exercițiu · Reconstrucție 3D. Probă offline pentru fațadă, fără acces la filmări.
import assert from 'node:assert/strict';
import * as T from 'three';

// Valorile locale ale fețelor din 76b3792, înainte de rotunjirea Float32.
// X pozitiv este la stânga spectatorului. În fiecare rând, o pereche simetrică.
function pair(x, y, z) {
  return [[x, y, z], [-x, y, z]];
}
function panels(x, y, z, width, height) {
  return [x, -x].flatMap(cx => [[1,1], [-1,1], [-1,-1], [1,-1]].map(([u,v]) =>
    [cx+u*width/2, y+v*height/2, z]));
}
export const original = {
  joints: [
    ...pair(16, 24.11, 8.1), ...pair(21, 21.91, -1.4), ...pair(32, 27.91, 2.2),
    ...pair(39, 24.11, -0.7), ...pair(47, 19.11, 0.5), ...pair(52, 21.61, 3.7),
    ...pair(63, 15.61, 1.1),
    ...pair(21, 3.81, -1.4), ...pair(39, 1.91, -0.8), ...pair(47, 3.21, -0.8),
    ...pair(63, 1.56, -0.8),
  ],
  triangle: [...pair(6.55, 24.3, -1.4), [0, 13.9, -1.4]],
  screens: [...panels(32, 14.3, 2.468, 10, 17), ...panels(52, 12.1, 3.968, 8, 13)],
};

// Citim vârfurile din geometriile construite. Funcționează și pe versiunea de referință.
export function landmarks(stage) {
  const mesh = stage.getObjectByName('Fațete triunghiulare');
  const matrix = new T.Matrix4(), top = [], base = [];
  let triangle;
  for (let i = 0; i < mesh.count; i++) {
    mesh.getMatrixAt(i, matrix);
    matrix.premultiply(mesh.matrix);
    const points = mesh.geometry.attributes.position;
    const face = [];
    for (let j = 0; j < points.count; j++) {
      if (points.getZ(j) < -0.49) face.push(new T.Vector3().fromBufferAttribute(points, j).applyMatrix4(matrix));
    }
    const tip = face.reduce((a,b) => a.y < b.y ? a : b);
    if (Math.abs(tip.x) >= 0.1) {
      (tip.y > 10 ? top : base).push(tip.toArray());
    } else if (!triangle || tip.y < triangle[2][1]) {
      face.sort((a,b) => b.x-a.x);
      triangle = [face[0], face.at(-1), tip].map(p => p.toArray());
    }
  }
  assert.equal(top.length, 14);
  assert.equal(base.length, 8);
  const order = (a,b) => Math.abs(a)-Math.abs(b) || b-a;
  const byX = (a,b) => order(a[0],b[0]);
  const screen = stage.getObjectByName('Eclipsă la mal');
  const v = screen.geometry.attributes.position;
  const screens = [];
  for (let i = 0; i < v.count; i += 4) {
    const corners = [3,2,1,0].map(k => new T.Vector3().fromBufferAttribute(v, i+k).applyMatrix4(screen.matrix));
    const width = corners[0].distanceTo(corners[1]);
    if (width > 2 && width < corners[0].distanceTo(corners[3])) screens.push(corners);
  }
  assert.equal(screens.length, 4);
  const centerX = corners => (corners[0].x+corners[2].x)/2;
  screens.sort((a,b) => order(centerX(a),centerX(b)));
  return { joints: [...top.sort(byX), ...base.sort(byX)], triangle, screens: screens.flat().map(p => p.toArray()) };
}

// Camera virtuală privește spre +Z. Un punct pe planul senzorului
// se obține după rotațiile în jurul verticalei, orizontalei și axei optice.
function camera(depth, [lateral, yaw, pitch, roll, zoom, k = 0], height = 2) {
  const sy = Math.sin(yaw), cy = Math.cos(yaw), sp = Math.sin(pitch), cp = Math.cos(pitch);
  const sr = Math.sin(roll), cr = Math.cos(roll);
  return ([x,y,z]) => {
    const X = -x-lateral*depth, Y = y-height, Z = z+depth;
    const u = cy*X-sy*Z, front = sy*X+cy*Z;
    const v = cp*Y-sp*front, w = sp*Y+cp*front;
    const r2 = (u*u+v*v)/(w*w);
    if (w <= 0 || 1+3*k*r2 <= 0) return [Infinity, Infinity];
    const scale = 1000*zoom*(1+k*r2)/w;
    return [960+scale*(cr*u+sr*v), 540+scale*(sr*u-cr*v)];
  };
}

const dot = (a,b) => a.reduce((sum,v,i) => sum + v*b[i], 0);

// Ecuațiile normale amortizate sunt pozitiv definite.
function solve(rows, rhs) {
  for (let i = 0; i < rows.length; i++) {
    for (let j = i+1; j < rows.length; j++) {
      const ratio = rows[j][i]/rows[i][i];
      for (let k = i; k < rows.length; k++) rows[j][k] -= ratio*rows[i][k];
      rhs[j] -= ratio*rhs[i];
    }
  }
  for (let i = rows.length-1; i >= 0; i--) {
    for (let j = i+1; j < rows.length; j++) rhs[i] -= rows[i][j]*rhs[j];
    rhs[i] /= rows[i][i];
  }
  return rhs;
}

function refine(initial, residual) {
  let p = initial, r = residual(p), damping = 0.001;
  if (!r.every(Number.isFinite)) return { p, loss: Infinity };
  for (let n = 0; n < 60; n++) {
    const jac = p.map((_,i) => {
      const q = p.slice();
      q[i] += 1e-6;
      return residual(q).map((v,j) => (v-r[j])*1e6);
    });
    const h = jac.map((a,i) => jac.map((b,j) => dot(a,b)+(i === j ? damping*(1+dot(a,a)) : 0)));
    const step = solve(h, jac.map(a => dot(a,r)));
    const q = p.map((v,i) => v-step[i]), next = residual(q);
    const gain = dot(r,r)-dot(next,next);
    if (gain > 0) {
      p = q;
      r = next;
      if (gain < 1e-7) break;
      damping = Math.max(1e-8, damping/3);
    } else damping *= 8;
  }
  return { p, loss: dot(r,r) };
}

function differences(project, world, pixels) {
  assert.equal(world.length, pixels.length);
  return pixels.flatMap((point,i) => {
    if (!point) return [];
    const [u,v] = project(world[i]);
    return [u-point[0], v-point[1]];
  });
}

function stats(delta) {
  const n = delta.length/2, distances = [];
  for (let i = 0; i < delta.length; i += 2) distances.push(Math.hypot(delta[i],delta[i+1]));
  return { n, rms: Math.sqrt(dot(delta,delta)/n), max: Math.max(...distances) };
}

function cornerErrors(project, model, view) {
  return stats([
    ...differences(project, model.triangle, view.triangle),
    ...differences(project, model.screens, view.screens),
  ]);
}

export function compare(model, view, radial = false) {
  const [yaw,pitch,f] = view.start;
  const initial = [-Math.tan(yaw), yaw, pitch, 0, f/1000];
  if (radial) initial.push(0);
  assert(view.joints.filter(Boolean).length >= 6, 'Prea puține repere pentru cameră');
  let best;
  for (let depth = 20; depth <= 140; depth += 10) {
    const fit = refine(initial, p => {
      const result = differences(camera(depth,p), model.joints, view.joints);
      if (radial) result.push(p[5]*100);
      return result;
    });
    if (Number.isFinite(fit.loss) && fit.p[4] > 0 && (!best || fit.loss < best.loss)) best = { depth, ...fit };
  }
  assert(best, 'Nicio proiecție validă');
  const project = camera(best.depth, best.p);
  return {
    pose: [best.depth, ...best.p],
    anchors: stats(differences(project, model.joints, view.joints)),
    triangle: stats(differences(project, model.triangle, view.triangle)),
    screens: stats(differences(project, model.screens, view.screens)),
    check: cornerErrors(project, model, view),
  };
}

// Cameră Three.js în coordonate locale ale scenei pentru proiecția fără distorsiune.
export function perspective([depth, lateral, yaw, pitch, roll, zoom]) {
  const fov = 2*T.MathUtils.radToDeg(Math.atan(540/(1000*zoom)));
  const lens = new T.PerspectiveCamera(fov, 1920/1080, 0.2, 3800);
  lens.position.set(-lateral*depth, 2, -depth);
  const forward = new T.Vector3(-Math.sin(yaw)*Math.cos(pitch), Math.sin(pitch), Math.cos(yaw)*Math.cos(pitch));
  lens.lookAt(forward.add(lens.position));
  lens.rotateZ(roll);
  lens.updateMatrixWorld(true);
  return lens;
}

// Probă de sensibilitate fără distorsiune. Ridicăm limita de 140 m și lăsăm
// camera să se miște și pe verticală, pornind de la soluția pe grilă.
export function freeCamera(model, view, [depth, ...pose]) {
  const { p } = refine([Math.log(depth), 2, ...pose], ([logD, h, ...angles]) => {
    const project = camera(Math.exp(logD), angles, h);
    return [...differences(project, model.joints, view.joints), 12*(h-2)];
  });
  const [logD, h, ...angles] = p;
  const project = camera(Math.exp(logD), angles, h);
  return { depth: Math.exp(logD), height: h, check: cornerErrors(project, model, view) };
}

// Raport de lățimi invariant la o transformare proiectivă a unei drepte.
export function widthRatio([a,b,c,d]) {
  return Math.sqrt((b-a)*(d-c)/((c-a)*(d-b)));
}

// Ajustarea de proiectare folosește exclusiv A și B. Cotele 28, 4 și 0 fixează scara
// și originea. Cele 11 îmbinări de pe o parte se repetă în oglindă.
export function reconstruct(a, b, { vertical = false } = {}) {
  function geometry(p) {
    const [width, y, h, z] = p;
    const joints = [];
    let j = 4;
    const retreat = vertical ? 0 : p[j++];
    for (let i = 0; i < 11; i++) {
      const x = p[j++], top = i === 2 ? 28 : i === 8 ? 4 : p[j++];
      joints.push(...pair(x, top, i === 8 ? 0 : p[j++]));
    }
    return {
      triangle: [...pair(width/2, y, z), [0, y-h, z+retreat]],
      joints,
      screens: [...panels(...p.slice(j,j+5)), ...panels(...p.slice(j+5,j+10))],
    };
  }
  const seed = [
    11,21,8.5,-1, ...(vertical ? [] : [4]),
    10,24,3, 14,21,0, 21,2, 26,24,0, 31,18,0, 39,21,3, 44,15,0,
    14,7,0, 21, 31,7,0, 44,4,0,
    21,13,6,6,11, 38,11,5,4,8,
  ];
  const cameras = [
    55,2,0,0,0.38,0,1.1,0,
    70,2,-0.5,0.5,0.15,0,1.6,0,
  ];
  const { p } = refine([...seed, ...cameras], parameters => {
    const model = geometry(parameters);
    return [a,b].flatMap((view,i) => {
      const offset = seed.length+i*8;
      const [depth,height,...pose] = parameters.slice(offset,offset+8);
      const project = camera(depth,pose,height);
      // A priori, camera e joasă, iar distorsiunea radială este mică.
      return [
        ...Object.keys(model).flatMap(key => differences(project,model[key],view[key])),
        12*(height-2), 100*pose[5],
      ];
    });
  });
  return geometry(p);
}
