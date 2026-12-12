import * as T from 'three';

// Un lot de cuburi orientate pentru fiecare material și pivot de montaj.
const up = new T.Vector3(0, 1, 0);

export const steel = 0x50687a, zinc = 0x96a6ad, ink = 0x141d2a, coal = 0x273340;
export const ice = 0x69edff, sun = 0xffb358, rose = 0xff4a48, iris = 0xa584ff;

export function batch(parent, name, geometry, material, parts) {
  const mesh = new T.InstancedMesh(geometry, material, parts.length);
  mesh.name = name;
  parts.forEach(({ matrix, color }, i) => {
    mesh.setMatrixAt(i, matrix);
    mesh.setColorAt(i, new T.Color(color));
  });
  parent.add(mesh);
  return mesh;
}

export function fittings({ root, edit }) {
  const festival = new T.Group();
  festival.name = 'Concert de vară';
  root.add(festival);
  const size = new T.Vector3();
  const cube = new T.BoxGeometry();
  const metal = new T.MeshStandardMaterial({ roughness: 0.68, metalness: 0.18 });
  const bulbs = new T.MeshBasicMaterial({ toneMapped: false });
  // Secțiune triunghiulară pentru diagonalele de schelă văzute de aproape.
  const tube = new T.CylinderGeometry(0.5, 0.5, 1, 3, 1, true);
  const details = [];
  const cameraPosition = new T.Vector3(), origin = new T.Vector3();

  function rig(name, x, z, radius) {
    const group = new T.Group();
    group.name = name;
    group.position.set(x, 0.025, z);
    festival.add(group);
    edit(name, group);
    const parts = [], fine = [], lights = [];
    function box(x, y, z, w, h, d, color = coal, yaw = 0, dest = parts) {
      const matrix = new T.Matrix4().makeRotationY(yaw);
      matrix.scale(size.set(w, h, d)).setPosition(x, y, z);
      dest.push({ matrix, color });
    }
    function neon(x, y, z, w, h, d, color, yaw) {
      box(x, y, z, w, h, d, color, yaw, lights);
    }
    function bar(a, b, w, color = steel, dest = parts, depth = w) {
      const start = new T.Vector3(...a), dir = new T.Vector3(...b).sub(start);
      const rotation = new T.Quaternion().setFromUnitVectors(up, dir.clone().normalize());
      const matrix = new T.Matrix4().compose(start.addScaledVector(dir, 0.5), rotation, size.set(w, dir.length(), depth));
      dest.push({ matrix, color });
    }
    function strut(a, b, w = 0.1, color = zinc) {
      // Talpa unei țevi oblice trebuie să rămână pe partea vizibilă a podelei.
      const end = ([x, y, z]) => [x, Math.max(w/2, y), z];
      bar(end(a), end(b), w, color, fine);
    }
    // Grindă cu două tălpi și diagonale în zigzag, în orice plan.
    function truss(a, b, offset, steps, w = 0.17) {
      const edge = (i, j) => a.map((v, k) => v + (b[k] - v) * i / steps + j * offset[k]);
      for (const j of [0, 1]) bar(edge(0, j), edge(steps, j), w);
      for (let i = 0; i < steps; i++) strut(edge(i, i % 2), edge(i + 1, 1 - i % 2), w * 0.76);
    }
    function tower(x, z, width, depth, h, steps) {
      box(x, 0.44, z, width + 0.7, 0.88, depth + 0.7, coal);
      for (const s of [-1, 1]) {
        const left = x - width / 2, right = x + width / 2, edge = z + s * depth / 2;
        truss([left, 0, edge], [left, h, edge], [width, 0, 0], steps, 0.24);
        for (let j = 0; j < steps; j++) {
          const y = j * h / steps, u = x + s * width / 2;
          const d = (j % 2 ? -1 : 1) * depth / 2;
          strut([u, y, z - d], [u, y + h / steps, z + d], 0.16, steel);
          if (j % 2 === 1) box(x, y, edge, width, 0.13, 0.16, steel);
        }
      }
      box(x, h, z, width + 0.42, 0.4, depth + 0.42);
    }
    function finish() {
      if (parts.length) batch(group, 'Construcție', cube, metal, parts).receiveShadow = true;
      const lit = lights.length ? batch(group, 'Linii de lumină', cube, bulbs, lights) : null;
      if (fine.length) details.push({ group, radius, mesh: batch(group, 'Contravântuiri', tube, metal, fine) });
      return lit;
    }
    return { group, box, bar, strut, truss, tower, neon, lights, finish };
  }

  function update({ edition, camera, night, quality }) {
    festival.visible = edition === 'festival';
    bulbs.color.setScalar(0.45 + 0.95 * night);
    metal.emissive.setScalar(0.005 * night);
    camera.getWorldPosition(cameraPosition);
    for (const { group, mesh, radius } of details) {
      const reach = radius + (quality === 'low' ? 32 : 185);
      mesh.visible = group.getWorldPosition(origin).distanceToSquared(cameraPosition) < reach ** 2;
    }
  }
  return { rig, update };
}
