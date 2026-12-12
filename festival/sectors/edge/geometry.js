import * as T from 'three';

export const tau = 2 * Math.PI;
export const tint = (color, scale) => new T.Color(color).multiplyScalar(scale);

// A batch keeps hard edges between faces. Offsets and yaw are local to the
// editable area, so even long runs of fence share one coordinate system.
export class Batch {
  constructor() {
    this.xyz = [];
    this.rgb = [];
    this.uv = [];
    this.indices = [];
    this.frame();
  }

  frame(x = 0, z = 0, yaw = 0) {
    this.x = x;
    this.z = z;
    this.c = Math.cos(yaw);
    this.s = Math.sin(yaw);
  }

  face(color, a, b, c, d, u = 1, v = 1) {
    const start = this.xyz.length / 3;
    const points = d ? [a, b, c, d] : [a, b, c];
    for (let i = 0; i < points.length; i++) {
      const [x, y, z] = points[i];
      this.xyz.push(this.x + x * this.c + z * this.s, y, this.z + z * this.c - x * this.s);
      const value = Array.isArray(color) ? color[i] : color;
      const col = value.isColor ? value : new T.Color(value);
      this.rgb.push(col.r, col.g, col.b);
      this.uv.push(i === 1 || i === 2 ? u : 0, i >= 2 ? v : 0);
    }
    this.indices.push(start, start + 1, start + 2);
    if (d) this.indices.push(start, start + 2, start + 3);
  }

  floor(color, x, y, z, width, depth, repeat = 0) {
    const l = x - width / 2, r = l + width, f = z + depth / 2, b = f - depth;
    this.face(color, [l,y,f], [r,y,f], [r,y,b], [l,y,b], repeat ? width/repeat : 1, repeat ? depth/repeat : 1);
  }

  box(color, x, y, z, width, height, depth, bottom = true) {
    const l = x - width/2, r = l + width, f = z + depth/2, b = f - depth;
    const h = y + height/2, k = h - height;
    this.face(color, [l,h,f], [r,h,f], [r,h,b], [l,h,b]);
    this.face(color, [l,k,f], [r,k,f], [r,h,f], [l,h,f]);
    this.face(color, [r,k,b], [l,k,b], [l,h,b], [r,h,b]);
    this.face(color, [r,k,f], [r,k,b], [r,h,b], [r,h,f]);
    this.face(color, [l,k,b], [l,k,f], [l,h,f], [l,h,b]);
    if (bottom) this.face(color, [l,k,b], [r,k,b], [r,k,f], [l,k,f]);
  }

  // Polygonal section, optionally tapered. Most ends disappear in a joint.
  beam(color, a, b, radius, sides = 4, end = radius, cap = false) {
    const axis = new T.Vector3().subVectors(new T.Vector3(...b), new T.Vector3(...a)).normalize();
    const u = new T.Vector3(Math.abs(axis.y) > 0.96 ? 1 : 0, Math.abs(axis.y) > 0.96 ? 0 : 1, 0);
    const v = new T.Vector3().crossVectors(axis, u).normalize();
    u.crossVectors(v, axis);
    let p, q;
    for (let i = 0; i <= sides; i++) {
      const angle = tau * (i + 0.5) / sides;
      const dir = u.clone().multiplyScalar(Math.cos(angle)).addScaledVector(v, Math.sin(angle));
      const next = new T.Vector3(...a).addScaledVector(dir, radius).toArray();
      const last = new T.Vector3(...b).addScaledVector(dir, end).toArray();
      if (i) {
        this.face(color, p, next, last, q);
        if (cap) {
          this.face(color, a, next, p);
          this.face(color, b, q, last);
        }
      }
      p = next;
      q = last;
    }
  }

  geometry() {
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(this.xyz, 3));
    g.setAttribute('color', new T.Float32BufferAttribute(this.rgb, 3));
    g.setAttribute('uv', new T.Float32BufferAttribute(this.uv, 2));
    g.setIndex(this.indices);
    g.computeVertexNormals();
    g.computeBoundingSphere();
    return g;
  }
}

// No canvas, fonts, image requests or renderer hooks are needed by the set.
function texture(n, sample) {
  const data = new Uint8Array(4 * n * n);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    data.set(sample(x / n, y / n), (y * n + x) * 4);
  }
  const map = new T.DataTexture(data, n, n);
  map.magFilter = T.LinearFilter;
  map.minFilter = T.LinearMipmapLinearFilter;
  map.generateMipmaps = true;
  map.needsUpdate = true;
  return map;
}

export function materials(rng) {
  const grain = texture(128, (x, y) => {
    const c = 186 + rng() * 58 + 10 * Math.sin(tau * (y * 2 + Math.sin(x * tau)));
    return [c, c, c, 255];
  });
  grain.wrapS = grain.wrapT = T.RepeatWrapping;
  const falloff = texture(64, (x, y) => {
    const r2 = (2 * x - 1) ** 2 + (2 * y - 1) ** 2;
    return [255, 255, 255, 255 * Math.max(0, 1 - r2) ** 2];
  });
  const surface = { vertexColors: true, side: T.DoubleSide };
  const radial = {
    ...surface, transparent: true, depthWrite: false, map: falloff, side: T.FrontSide,
    polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1,
  };
  const glow = new T.MeshBasicMaterial({ ...radial, blending: T.AdditiveBlending, toneMapped: false });
  const shade = new T.MeshBasicMaterial({ ...radial, color: 0x000000, opacity: 0.64 });
  const lit = new T.MeshBasicMaterial({ ...surface, toneMapped: false });
  const solid = new T.MeshStandardMaterial({ ...surface, roughness: 0.76 });
  const paving = new T.MeshLambertMaterial({ ...surface, map: grain });
  const leaf = new T.MeshLambertMaterial(surface);
  const paint = new T.MeshStandardMaterial({ ...surface, roughness: 0.34, metalness: 0.19 });
  function light(night) {
    lit.color.setScalar(0.55 + 1.65 * night);
    glow.opacity = 0.8 * night;
  }
  light(0);
  return { solid, paving, lit, shade, glow, leaf, paint, light };
}

function attach(parent, name, obj) {
  obj.name = name;
  obj.receiveShadow = !obj.material.isMeshBasicMaterial;
  if (obj.material.transparent) {
    obj.userData.noExport = true;
    obj.renderOrder = obj.material.blending === T.AdditiveBlending ? 2 : 1;
  }
  parent.add(obj);
  return obj;
}

export function mesh(parent, name, batch, material) {
  return attach(parent, name, new T.Mesh(batch.geometry(), material));
}

export function pose(x, y, z, yaw = 0, sx = 1, sy = 1, sz = 1, color = 0xffffff) {
  const matrix = new T.Matrix4().makeRotationY(yaw);
  matrix.scale(new T.Vector3(sx, sy, sz)).setPosition(x, y, z);
  return { matrix, color: new T.Color(color), x, y, z };
}

export function repeat(parent, name, batch, material, placements) {
  const obj = new T.InstancedMesh(batch.geometry(), material, placements.length);
  for (const [i, p] of placements.entries()) {
    obj.setMatrixAt(i, p.matrix);
    obj.setColorAt(i, p.color);
  }
  return attach(parent, name, obj);
}

// Keep the silhouette permanently. Only a bounded set of close details is
// uploaded, and only when its membership changes. Nothing depends on playback.
export function nearby(parent, name, batch, material, placements, radius, limit, colored = false) {
  const obj = new T.InstancedMesh(batch.geometry(), material, limit);
  obj.count = 0;
  obj.visible = false;
  obj.userData.noExport = true;
  obj.instanceMatrix.setUsage(T.DynamicDrawUsage);
  attach(parent, name, obj);
  let previous = [];
  return (eye, high) => {
    const visible = [];
    if (high) {
      for (const p of placements) {
        const d2 = (p.x - eye.x) ** 2 + (p.y - eye.y) ** 2 + (p.z - eye.z) ** 2;
        if (d2 < radius * radius) visible.push({ p, d2 });
      }
    }
    if (visible.length > limit) {
      visible.sort((a, b) => a.d2 - b.d2);
      visible.length = limit;
    }
    if (visible.length === previous.length && visible.every(({ p }, i) => previous[i] === p)) return;
    previous = visible.map(({ p }) => p);
    obj.count = previous.length;
    obj.visible = obj.count > 0;
    for (const [i, p] of previous.entries()) {
      obj.setMatrixAt(i, p.matrix);
      if (colored) obj.setColorAt(i, p.color);
    }
    obj.instanceMatrix.needsUpdate = true;
    if (obj.instanceColor) obj.instanceColor.needsUpdate = true;
    obj.computeBoundingSphere();
  };
}
