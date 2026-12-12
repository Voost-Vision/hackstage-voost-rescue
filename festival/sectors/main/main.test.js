import assert from 'node:assert/strict';
import test from 'node:test';
import * as T from 'three';
import { create } from './index.js';
import { night, views } from './measurements.js';
import { compare, freeCamera, landmarks, original, perspective, reconstruct, widthRatio } from './projection.js';

function setup() {
  const root = new T.Group(), pivots = new Map();
  let seed = 43;
  const update = create({
    root,
    rng: () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296,
    edit(name, pivot) {
      assert(root.getObjectById(pivot.id) === pivot);
      assert(!pivots.has(name));
      assert(![...pivots.values()].includes(pivot));
      assert.equal(pivot.position.y, 0.025);
      pivots.set(name, pivot);
    },
  });
  const camera = new T.PerspectiveCamera();
  camera.position.set(-140, 5, 85);
  function frame(t, options = {}) {
    update(t, { night: 1, crowd: 1, edition: 'festival', quality: 'high', camera, ...options });
    root.updateMatrixWorld(true);
  }
  frame(0);
  return { root, pivots, camera, frame };
}

function budget(root) {
  let calls = 0, triangles = 0;
  root.traverseVisible(mesh => {
    if (!mesh.isMesh) return;
    calls++;
    const g = mesh.geometry;
    triangles += (mesh.count ?? 1) * (g.index ?? g.attributes.position).count/3;
  });
  return { calls, triangles };
}

test('Amprentele solide lasă publicul liber și respectă sectorul la scară', () => {
  const { root, pivots } = setup();
  const floor = root.getObjectByName('Podea modulară');
  const pad = new T.Box3().setFromObject(floor);
  assert(Math.abs(pad.max.y - 0.025) < 1e-10);
  assert(Math.abs(pad.min.y - 0.025) < 1e-10);
  assert.equal(pivots.get('Scena principală').position.x, -140);
  assert.equal(pivots.get('Scena principală').position.z, 142);
  const stage = pivots.get('Scena principală'), footprint = new T.Box3();
  const aabb = new T.Box3(), pos = new T.Vector3(), world = new T.Matrix4();
  const areas = [
    [-222,-153,-30,126], [-127,-58,-30,126],
    [-153,-147,-30,42], [-133,-127,-30,42],
    [-153,-147,60,126], [-133,-127,60,126],
    [-38,252,-100,49], // promenada vecină
  ];
  let count = 0;
  root.traverse(obj => {
    assert(!obj.isLight);
    if (!obj.isMesh) return;
    if (obj.material.isShaderMaterial || obj.material.transparent) assert.equal(obj.userData.noExport, true);
    if (obj.material.transparent) assert.equal(obj.material.depthWrite, false);
    if (obj.userData.noExport) return;
    const points = obj.geometry.attributes.position;
    for (let i = 0; i < (obj.count ?? 1); i++) {
      if (obj.isInstancedMesh) {
        obj.getMatrixAt(i, world);
        world.premultiply(obj.matrixWorld);
      } else world.copy(obj.matrixWorld);
      aabb.makeEmpty();
      for (let k = 0; k < points.count; k++) aabb.expandByPoint(pos.fromBufferAttribute(points, k).applyMatrix4(world));
      if (obj.parent === stage) footprint.union(aabb);
      const { min, max } = aabb;
      const label = [obj.parent.name, obj.name, i, min.toArray(), max.toArray()].join(' ');
      assert(min.x >= -253 && max.x <= -22 && min.z >= -42 && max.z <= 192, label);
      assert(min.y >= 0.0249 && max.y < 32, label);
      if (obj === floor) continue;
      for (const [x0,x1,z0,z1] of areas) {
        assert(max.x <= x0 || min.x >= x1 || max.z <= z0 || min.z >= z1, label);
      }
      count++;
    }
  });
  assert(count > 3000);
  // Limite obținute direct din vârfurile solidelor din 76b3792, inclusiv țevile oblice.
  footprint.translate(stage.position.clone().negate());
  assert(footprint.min.distanceTo(new T.Vector3(-71, 0, -1.69)) < 0.001);
  assert(footprint.max.distanceTo(new T.Vector3(71, 30.58, 31.10353)) < 0.001);
});

test('Nouă panouri spre nord, derulare deterministă înapoi, zi, apus și noapte', () => {
  const { root, frame } = setup();
  const { geometry, material } = root.getObjectByName('Eclipsă la mal');
  const face = new T.Triangle();
  let area = 0;
  assert.equal(geometry.index.count, 9*6);
  for (let i = 0; i < geometry.index.count; i += 3) {
    face.setFromAttributeAndIndices(geometry.attributes.position, ...geometry.index.array.slice(i, i+3));
    assert.equal(face.getNormal(new T.Vector3()).z, -1);
    area += face.getArea();
  }
  assert(Math.abs(area - 1108) < 0.001);
  const fan = root.getObjectByName('Fascicule în ceață');
  const matrices = fan.instanceMatrix.array;
  frame(4.29);
  const key = matrices.slice(), night = material.uniforms.intensity.value;
  frame(19, { night: 0.45 });
  assert.notDeepEqual(matrices, key);
  const dusk = material.uniforms.intensity.value;
  assert(night > dusk);
  frame(-1, { night: 0 });
  assert(!fan.visible);
  assert(dusk > material.uniforms.intensity.value);
  frame(4.29, { crowd: 0 });
  assert(fan.visible);
  assert.equal(material.uniforms.t.value, 4.29);
  assert.deepEqual(matrices, key);
});

test('Portalurile, panourile și reflexiile revin împreună la faza aleasă', () => {
  const { pivots, frame } = setup();
  const stage = pivots.get('Scena principală');
  const cue = stage.getObjectByName('Eclipsă la mal').material.uniforms.cue.value;
  const colors = ['Linii de lumină', 'Fascicule în ceață', 'Reflexii']
    .map(name => stage.getObjectByName(name).instanceColor.array);
  frame(9);
  assert.deepEqual(cue.toArray(), [1,0,0]);
  const white = colors.map(a => a.slice());
  frame(14);
  assert.deepEqual(cue.toArray(), [0,0,1]);
  colors.forEach((a,i) => assert(a.reduce((s,n) => s+n,0) < white[i].reduce((s,n) => s+n,0)));
  frame(19);
  assert.deepEqual(cue.toArray(), [0,1,0]);
  frame(9, { night: 0 });
  assert.deepEqual(cue.toArray(), [0,0,0]);
  frame(-15, { quality: 'low' });
  assert.deepEqual(colors, white);
});

test('Schimbarea ediției păstrează deciziile de montaj', () => {
  const { root, pivots, frame } = setup();
  const target = pivots.get('Scena principală');
  target.position.x += 1;
  target.rotation.y = 0.23;
  target.visible = false;
  frame(1, { edition: 'park' });
  assert.equal(budget(root).calls, 0);
  frame(2);
  assert(!target.visible);
  assert.equal(target.position.x, -139);
  assert.equal(target.rotation.y, 0.23);
  assert(budget(root).calls > 0);
});

test('Geometria completă și nivelurile de detaliu', t => {
  const { root, frame, camera } = setup();
  const high = budget(root);
  assert(high.calls < 70 && high.triangles < 90000);
  frame(1, { quality: 'low' });
  const low = budget(root);
  assert(low.triangles < high.triangles);
  camera.position.y = 450;
  frame(2, { quality: 'low' });
  const far = budget(root);
  assert(far.triangles < low.triangles);
  t.diagnostic(JSON.stringify({ high, low, far }));
});

test('Fațada lasă vizibil centrul fiecărui panou dinspre public', () => {
  const { pivots } = setup();
  const stage = pivots.get('Scena principală');
  const screen = stage.getObjectByName('Eclipsă la mal');
  const vertices = screen.geometry.attributes.position;
  const ray = new T.Raycaster();
  for (let i = 0; i < vertices.count; i += 4) {
    const center = new T.Vector3().fromBufferAttribute(vertices, i)
      .lerp(new T.Vector3().fromBufferAttribute(vertices, i+2), 0.5)
      .applyMatrix4(screen.matrixWorld);
    ray.set(new T.Vector3(center.x, center.y, 95), new T.Vector3(0, 0, 1));
    const hit = ray.intersectObject(stage).find(h => !h.object.material.transparent);
    assert(hit?.object === screen, `Panoul ${i/4+1} este mascat de ${hit?.object.name}`);
  }
});

test('Scara frontală urcă în decupaj până la nivelul pasarelei', () => {
  const { pivots } = setup();
  const runway = pivots.get('Podiumul octogonal');
  const ray = new T.Raycaster();
  let last = runway.position.y;
  for (let i = 0; i < 12; i++) {
    ray.set(new T.Vector3(-140, 5, 97.75+i*0.3), new T.Vector3(0, -1, 0));
    const hit = ray.intersectObject(runway).find(h => !h.object.material.transparent);
    assert(hit && hit.point.y > last && hit.point.y-last < 0.2);
    last = hit.point.y;
  }
  assert(Math.abs(last-runway.position.y-2.18) < 1e-5);
});

test('Păstrăm cele 11 chei ale editorului în ordinea din 76b3792', () => {
  const { pivots } = setup();
  assert.deepEqual([...pivots.keys()], [
    'Podeaua de concert', 'Scena principală', 'Podiumul octogonal', 'Barierele de concert',
    'Regia de sunet și lumini', 'Tribuna de vest', 'Turn de sunet nord-vest',
    'Turn de sunet sud-vest', 'Tribuna de est', 'Turn de sunet nord-est', 'Turn de sunet sud-est',
  ]);
});

test('Exercițiu · Reconstrucție 3D din A și B, verificată și pe C, D și E', t => {
  const stage = setup().pivots.get('Scena principală');
  const model = landmarks(stage);
  const fitted = reconstruct(views[0], views[1]);
  // Geometria construită e rotunjită și aliniată pe montanți comuni.
  for (const key of Object.keys(model)) {
    const delta = model[key].map((p,i) => new T.Vector3(...p).distanceTo(new T.Vector3(...fitted[key][i])));
    assert(Math.max(...delta) < 0.15, key);
  }
  const vertical = reconstruct(views[0], views[1], { vertical: true });
  const checks = [];
  const ray = new T.Raycaster();
  for (const view of views) {
    const before = compare(original,view);
    const after = compare(model,view);
    const lens = compare(model,view,true);
    if (view !== views[0] && view !== views[1]) {
      const free = freeCamera(model, view, after.pose);
      checks.push({
        before, after, oldLens: compare(original,view,true), lens,
        oldFree: freeCamera(original, view, before.pose), free,
        flat: compare(vertical,view), inclined: compare(fitted,view),
      });
      t.diagnostic(`${view.id} · fără grilă, adâncime ${free.depth.toFixed(2)} m, înălțime ${free.height.toFixed(2)} m, eroare colțuri ${free.check.rms.toFixed(2)} px`);
    }
    const camera = perspective(after.pose);
    const eye = stage.localToWorld(camera.position.clone());
    let sum = 0;
    // Toate reperele raportate trebuie să poată fi văzute din camera estimată.
    for (const key of Object.keys(model)) {
      model[key].forEach((p,i) => {
        if (!view[key][i]) return;
        if (key !== 'joints') {
          const [u,v] = view[key][i];
          const {x,y} = new T.Vector3(...p).project(camera);
          sum += ((x+1)*960-u)**2 + ((1-y)*540-v)**2;
        }
        const line = stage.localToWorld(new T.Vector3(...p)).sub(eye);
        ray.far = line.length()-0.06;
        ray.set(eye,line.normalize());
        const hit = ray.intersectObject(stage).find(h => !h.object.material.transparent);
        assert(!hit, [view.id,key,i,hit?.object.name].join(' '));
      });
    }
    assert(Math.abs(Math.sqrt(sum/after.check.n)-after.check.rms) < 1e-8);
    const show = report => [report.anchors.rms, report.check.rms, report.check.max].map(n => n.toFixed(2)).join('/');
    t.diagnostic(`${view.id} (${after.anchors.n} + ${after.check.n}) · repere/colțuri/maxim colțuri, px · 76b3792 ${show(before)} · acum ${show(after)} · cu distorsiune ${show(lens)}`);
    assert(after.anchors.rms < before.anchors.rms && after.check.rms < before.check.rms);
    assert(lens.check.rms < 12);
  }
  function rms(model, key = 'check') {
    const scores = checks.map(row => row[model][key]);
    const n = scores.reduce((sum, score) => sum + score.n, 0);
    assert.equal(n, { check: 21, triangle: 9, screens: 12 }[key]);
    return Math.sqrt(scores.reduce((sum, score) => sum + score.n*score.rms**2, 0)/n);
  }
  for (const [label,old,current] of [
    ['perspectivă','before','after'], ['cu distorsiune','oldLens','lens'], ['fără grilă','oldFree','free'],
  ]) {
    t.diagnostic(`C, D, E · 21 colțuri, ${label} · 76b3792 / acum · ${rms(old).toFixed(2)} / ${rms(current).toFixed(2)} px`);
    assert(rms(current) < rms(old));
  }
  for (const [label,key] of [['9 observații ale triunghiului','triangle'], ['12 colțuri de ecran','screens']]) {
    const values = ['before','after','flat','inclined'].map(model => rms(model,key).toFixed(2));
    t.diagnostic(`C, D, E · ${label} · 76b3792 / acum / estimare cu triunghi vertical / înclinat · ${values.join(' / ')} px`);
    assert(rms('after',key) < rms('before',key));
  }
  assert(rms('inclined','triangle') < rms('flat','triangle'));
  assert.throws(() => compare(model, { ...views[0], joints: [] }), /Prea puține/);
});

test('Secțiunea nocturnă, independent de distanța camerei', t => {
  const model = landmarks(setup().pivots.get('Scena principală'));
  const sums = [0,0];
  for (const [label,offset,edges] of [['Interior',0,night.inner], ['Exterior',8,night.outer]]) {
    const ratio = ({screens}) => widthRatio([0,1,4,5].map(i => -screens[offset+i][0]));
    const observed = widthRatio(edges);
    const limits = Array.from({ length: 16 }, (_,mask) =>
      widthRatio(edges.map((x,i) => x + (mask & 1<<i ? 3 : -3))));
    const range = [Math.min(...limits), Math.max(...limits)];
    const values = [observed, ratio(original), ratio(model), ...range].map(x => (100*x).toFixed(2));
    t.diagnostic(label+' · % măsurat / 76b3792 / acum / minim / maxim la ±3 px · '+values.join(' / '));
    // Verificăm proprietatea proiectivă pe date independente și raportăm
    // separat abaterile față de filmare, inclusiv cele din afara intervalului.
    const warp = x => (1.3*x+52)/(1+0.0004*x);
    assert(Math.abs(widthRatio(edges.map(warp))-observed) < 1e-12);
    const [a,b,c] = [0,1,4].map(i => model.screens[offset+i]);
    assert(Math.abs(ratio(model)-(a[0]-b[0])/(a[0]-c[0])) < 1e-12);
    sums[0] += (ratio(original)-observed)**2;
    sums[1] += (ratio(model)-observed)**2;
    if (ratio(model) < range[0] || ratio(model) > range[1]) {
      t.diagnostic(label+' · abaterea depășește intervalul pentru ±3 px');
    }
  }
  t.diagnostic('RMS pentru ambele perechi, puncte procentuale · 76b3792 / acum · '+
    sums.map(sum => (100*Math.sqrt(sum/2)).toFixed(2)).join(' / '));
  assert(sums[1] < sums[0]);
});
