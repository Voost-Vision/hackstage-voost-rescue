import * as T from 'three';
import { materials } from './geometry.js';
import { perimeter } from './perimeter.js';
import { parking } from './parking.js';
import { garden } from './garden.js';
import { brewery } from './brewery.js';

export function create({ root, edit, rng }) {
  const m = materials(rng);
  const areas = [];
  function area(name, x, z, build, yaw = 0) {
    const group = new T.Group();
    group.name = name;
    group.position.set(x,0,z);
    group.rotation.y = yaw;
    root.add(group);
    const update = build(group,m,rng);
    edit(name,group);
    areas.push({ group, update, eye: new T.Vector3() });
  }
  area('Gard, alei și portaluri',0,0,perimeter);
  area('Berăria de nord-vest',-227.5,-142.5,brewery,Math.PI);
  area('Parcare dinspre câmp',-399,-35,parking,Math.PI/2);
  area('Vegetația de pe contur',0,0,garden);

  // The same permanent set serves both editions. Read the actual world
  // transforms (including editor changes) before selecting close details.
  const cameraWorld = new T.Vector3();
  return (_time, { night, camera, quality }) => {
    m.light(night);
    camera.getWorldPosition(cameraWorld);
    for (const { group, update, eye } of areas) {
      group.worldToLocal(eye.copy(cameraWorld));
      update(eye,quality === 'high');
    }
  };
}
