import assert from 'node:assert/strict';
import test from 'node:test';
import * as T from 'three';
import { create } from './index.js';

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
