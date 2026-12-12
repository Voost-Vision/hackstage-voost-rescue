import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import { create } from './index.js';

function setup(seed = 2026) {
  const root = new T.Group(), camera = new T.PerspectiveCamera();
  const areas = new Map();
  const update = create({
    root,
    rng: () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 2**32,
    edit(name, obj) {
      assert.equal(obj.parent,root);
      assert(!areas.has(name));
      assert.equal(obj.position.y,0);
      areas.set(name,obj);
    },
  });
  const frame = (pos, changes = {}, time = 0) => {
    camera.position.set(...pos);
    update(time,{ camera, quality:'high', night:0, edition:'festival', crowd:0, ...changes });
    root.updateMatrixWorld(true);
    let calls = 0, triangles = 0;
    root.traverseVisible(obj => {
      if (!obj.isMesh) return;
      calls++;
      triangles += obj.geometry.index.count/3 * (obj.count ?? 1);
    });
    return { calls, triangles };
  };
  return { root, areas, frame, get: name => root.getObjectByName(name) };
}

const air = [0,320,-45], terrace = [-227,1.7,-168], grove = [-238,2,-84], lot = [-399,1.7,17];
const shots = [air, terrace, grove, lot, [-226,2,-199], [258,2,-30], [-18,2,195]];

test('Geometrie finită, efecte separate și buget pe ambele ediții', () => {
  const { root, areas, frame, get } = setup();
  assert.equal(areas.size,4);
  const wide = frame(air);
  const cars = get('Berline').count+get('Familiale').count;
  assert(cars > 740 && cars < 940);
  assert.equal(get('Mese și bănci').count,40);
  root.traverse(o => {
    assert(!o.isLight);
    if (!o.isMesh) return;
    assert(o.material.isMeshStandardMaterial || o.material.isMeshLambertMaterial || o.material.isMeshBasicMaterial);
    if (o.material.transparent) {
      assert.equal(o.material.depthWrite,false);
      assert.equal(o.userData.noExport,true);
    }
    const g = o.geometry;
    for (const attr of Object.values(g.attributes)) assert(attr.array.every(Number.isFinite),o.name);
    assert(g.index.array.every(i => i<g.attributes.position.count),o.name);
    assert(g.boundingSphere.radius>0);
  });
  const ledger = [];
  for (const pos of shots) {
    const high = frame(pos);
    assert.deepEqual(frame(pos,{ edition:'park', crowd:1 },12),high);
    assert.deepEqual(frame(pos,{ quality:'low' }),wide);
    assert(high.calls < 70 && high.triangles < 90000, JSON.stringify({pos,high}));
    ledger.push(high);
  }
  assert(ledger[1].triangles>wide.triangles && ledger[3].triangles>wide.triangles);
  console.log({ cars, wide, shots:ledger });
});

test('Doar volumele permise, inclusiv efectele de contact și detaliile de aproape', () => {
  const { root, frame } = setup();
  const [perimeter,brewery,parking,garden] = root.children;
  const transform = new T.Matrix4(), point = new T.Vector3(), bounds = new T.Box3();
  const checked = new Set();
  for (const pos of shots) {
    frame(pos);
    root.traverseVisible(o => {
      if (!o.isMesh || checked.has(o)) return;
      if (!o.userData.noExport || !o.isInstancedMesh) checked.add(o);
      const { index, attributes } = o.geometry;
      for (let k=0; k<(o.count ?? 1); k++) {
        if (o.isInstancedMesh) {
          o.getMatrixAt(k,transform);
          transform.premultiply(o.matrixWorld);
        } else transform.copy(o.matrixWorld);
        for (let i=0; i<index.count; i+=3) {
          bounds.makeEmpty();
          for (let j=i; j<i+3; j++) {
            point.fromBufferAttribute(attributes.position,index.array[j]).applyMatrix4(transform);
            bounds.expandByPoint(point);
          }
          const { min:a, max:b } = bounds;
          const within = (l,r,n,s) => a.x>=l && b.x<=r && a.z>=n && b.z<=s;
          const rim = b.x<=-253 || a.x>=254 || b.z<=-190 || a.z>=192;
          const ok = o.parent===parking ? within(-473,-325,-260,190)
            : o.parent===brewery ? within(-251,-204,-178,-107)
            : within(-260,260,-200,200) && (rim || o.parent===garden && within(-255,-205,-107,-42));
          if (!ok || a.y < -0.001) assert.fail(o.name+' '+JSON.stringify(bounds));
          assert([perimeter,brewery,parking,garden].includes(o.parent));
        }
      }
    });
  }
});

test('Toate cele șapte portaluri au un culoar liber și gard la ambele capete', () => {
  const { root, frame, get } = setup();
  const fence = root.children[0];
  const gates = [[-226,-198],[43.5,-198],[162,-198],[258,-29],[124.5,198],[-17,198],[-258,-73]];
  assert.equal(get('Portaluri · deschideri').count,gates.length-1);
  assert(get('Arcadă luminoasă').isMesh);
  for (const [x,z] of gates) {
    frame([x,1.6,z]);
    const eastWest = Math.abs(x)===258;
    const direction = eastWest ? new T.Vector3(1,0,0) : new T.Vector3(0,0,1);
    for (const u of [-10,-5,0,5,10]) {
      const start = new T.Vector3(x+(eastWest ? 0 : u),1.6,z+(eastWest ? u : 0));
      start.addScaledVector(direction,-2);
      const ray = new T.Raycaster(start,direction,0,4);
      const hits = ray.intersectObject(fence,true).filter(hit => hit.object.visible);
      assert.equal(hits.length===0,Math.abs(u)<10,JSON.stringify({x,z,u}));
    }
  }
});

test('Revenirea în timp, schimbarea luminii și editările au efecte independente', () => {
  const { root, frame, get } = setup();
  const hall = root.children[1], lum = get('Aplice · sticlă'), pools = get('Portaluri · lumină la bază');
  const first = frame(terrace);
  const day = lum.material.color.r;
  assert.equal(pools.material.opacity,0);
  const detail = get('Blaturi și halbe');
  const firstMatrices = detail.instanceMatrix.array.slice(0,detail.count*16);
  frame(lot,{ night:1 },35);
  assert(lum.material.color.r>day && pools.material.opacity>0);
  assert.equal(detail.count,0);
  assert.deepEqual(frame(terrace,{},0),first);
  assert.deepEqual(detail.instanceMatrix.array.slice(0,detail.count*16),firstMatrices);
  assert.equal(lum.material.color.r,day);
  hall.position.x += 130;
  hall.rotation.y = Math.PI/2;
  hall.visible = false;
  frame(terrace,{ night:0.45 },2);
  assert.equal(hall.visible,false);
  assert.equal(detail.count,0);
  assert.equal(hall.rotation.y,Math.PI/2);
  assert.equal(hall.position.x,-97.5);
  hall.visible = true;
  frame([-72,1.7,-142.5]);
  assert(detail.count>0);
});
