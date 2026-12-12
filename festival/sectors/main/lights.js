import * as T from 'three';
import { batch, ice, iris, rose, sun } from './structure.js';

function spotTexture() {
  const size = 64;
  const pixels = new Uint8Array(size ** 2 * 4);
  for (let j = 0; j < size; j++) for (let i = 0; i < size; i++) {
    const d = Math.hypot(i + 0.5 - size/2, j + 0.5 - size/2) * 2/size;
    const a = Math.max(0, 1-d);
    pixels.set([255, 255, 255, 255 * a*a*(0.43 + 0.57 * a**5)], (j*size+i)*4);
  }
  const texture = new T.DataTexture(pixels, size, size);
  texture.magFilter = texture.minFilter = T.LinearFilter;
  texture.needsUpdate = true;
  return texture;
}

export function lights() {
  const map = spotTexture();
  const plane = new T.PlaneGeometry();
  const glow = new T.MeshBasicMaterial({
    transparent: true, depthWrite: false, map, blending: T.AdditiveBlending, toneMapped: false,
  });
  const shadow = new T.MeshBasicMaterial({ transparent: true, depthWrite: false, map, opacity: 0.84 });

  function wash(group, draw) {
    const halos = [], shadows = [];
    function spot(x, y, z, w, h, color, flat = false) {
      const matrix = flat ? new T.Matrix4().makeRotationX(-Math.PI/2) : new T.Matrix4().makeRotationY(Math.PI);
      matrix.scale(new T.Vector3(w, h, 1)).setPosition(x, y, z);
      (color ? halos : shadows).push({ matrix, color });
    }
    draw(spot);
    for (const [parts, material, label] of [[halos, glow, 'Reflexii'], [shadows, shadow, 'Umbre de contact']]) {
      if (!parts.length) continue;
      const mesh = batch(group, label, plane, material, parts);
      mesh.userData.noExport = true;
      mesh.renderOrder = material === glow ? 3 : 1;
    }
  }

  return { wash, update(night) { glow.opacity = 0.06 + 0.86 * night; } };
}

// Un singur con deschis, instanțiat. Estompare pe lungime și spre marginea siluetei.
export function beams({ group, box, neon }, spot) {
  const lamps = [];
  function lamp(x, y, z, side, index, bank, color) {
    lamps.push({ x, y, z, side, index, bank, color });
    box(x, y, z+0.36, 0.87, 0.73, 0.69, 0x111520);
    neon(x, y, z-0.045, 0.42, 0.44, 0.11, 0xfff9eb);
    spot(x, y, z-0.13, 5.3, 5.3, color);
    spot(x, y, z-0.16, 1.7, 1.7, 0xffffe8);
  }
  for (const s of [-1, 1]) {
    for (let i = 0; i < 6; i++) lamp(s*(7.8+i*1.95), 21.45, -0.52, s, i, 0, i < 3 ? ice : iris);
    for (let i = 0; i < 4; i++) lamp(s*(24.5+i*4.9), 29, 3.6+Math.abs(7.5-i*4.9)*0.68-0.8, s, i, 1, i%2 ? sun : rose);
    for (let i = 0; i < 5; i++) lamp(s*(4.4+i*3), 2.92, -0.65, s, i, 2, i%2 ? sun : ice);
    for (let i = 0; i < 4; i++) lamp(s*(48+i*3), 22.6, 5.1+Math.abs(4-i*3)*0.68-0.8, s, i, 3, ice);
  }
  lamps.sort((a, b) => a.index - b.index || a.bank - b.bank);
  const cone = new T.CylinderGeometry(1, 0.048, 1, 12, 1, true).translate(0, 0.5, 0);
  const material = new T.ShaderMaterial({
    uniforms: { opacity: { value: 0 } },
    vertexShader: /* glsl */ `
      varying vec3 tint, axis, radial, sight;
      varying float along;
      void main() {
        vec4 p = modelViewMatrix * instanceMatrix * vec4(position,1.0);
        mat3 basis = mat3(modelViewMatrix*instanceMatrix);
        tint = instanceColor;
        radial = basis*vec3(position.x,0.0,position.z);
        axis = basis[1];
        sight = -p.xyz;
        along = position.y;
        gl_Position = projectionMatrix*p;
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec3 tint, axis, radial, sight;
      varying float along;
      uniform float opacity;
      void main() {
        vec3 a = normalize(axis);
        vec3 across = sight - a*dot(a,sight);
        float face = abs(dot(normalize(across),normalize(radial)));
        float haze = pow(face,3.8)*pow(max(0.0,1.0-along),1.6);
        gl_FragColor = vec4(tint,opacity*haze*(0.75+0.42*exp(-12.0*along)));
        #include <colorspace_fragment>
      }
    `,
    side: T.BackSide, transparent: true, depthWrite: false,
    blending: T.AdditiveBlending, toneMapped: false,
  });
  const fan = new T.InstancedMesh(cone, material, lamps.length);
  fan.name = 'Fascicule în ceață';
  fan.renderOrder = 2;
  fan.userData.noExport = true;
  fan.instanceMatrix.setUsage(T.DynamicDrawUsage);
  fan.boundingSphere = new T.Sphere(new T.Vector3(0, 42, -39), 113);
  group.add(fan);
  lamps.forEach(({ color }, i) => fan.setColorAt(i, new T.Color(color)));
  const pose = new T.Object3D(), up = new T.Vector3(0, 1, 0), aim = new T.Vector3();

  return (time, { night, quality }) => {
    fan.visible = night > 0.05;
    material.uniforms.opacity.value = 0.46 * night ** 1.4;
    fan.count = quality === 'low' ? 20 : lamps.length;
    lamps.forEach(({ x, y, z, side, index: i, bank }, n) => {
      const sweep = Math.sin(time*0.52+bank*1.7);
      const tilt = Math.cos(time*0.77 + bank + i*0.29);
      const angle = side * (bank === 2 ? (i-2)*0.18 + sweep*0.38 :
        bank === 3 ? -0.74 + i*0.12 + sweep*0.23 : (i-2)*0.17 + sweep*0.39);
      const lift = (bank === 2 ? 0.68 : bank === 1 ? 0.86 : 0.45) + 0.24*tilt;
      aim.set(Math.sin(angle)*Math.cos(lift), Math.sin(lift), -Math.cos(angle)*Math.cos(lift));
      pose.quaternion.setFromUnitVectors(up, aim);
      pose.position.set(x, y, z-0.14);
      const width = bank === 2 ? 1.6 : 3.8;
      pose.scale.set(width, bank === 2 ? 49 : 88, width);
      pose.updateMatrix();
      fan.setMatrixAt(n, pose.matrix);
    });
    fan.instanceMatrix.needsUpdate = true;
  };
}
