import * as T from 'three';
import { frames, halfSpan, setback } from './facade.js';
import { batch, ice, iris, sun } from './structure.js';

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
    let reflection;
    for (const [parts, material, label] of [[halos, glow, 'Reflexii'], [shadows, shadow, 'Umbre de contact']]) {
      if (!parts.length) continue;
      const mesh = batch(group, label, plane, material, parts);
      mesh.userData.noExport = true;
      mesh.renderOrder = material === glow ? 3 : 1;
      if (material === glow) reflection = mesh;
    }
    return reflection;
  }

  return { wash, update(night) { glow.opacity = 0.06 + 0.86 * night; } };
}

const white = new T.Color(0xfff8ef), warm = new T.Color(0xff650c);

// Rescriem culorile pornind de fiecare dată de la valorile inițiale.
function colorCycle(mesh) {
  const palette = Array.from({ length: mesh.count }, (_,i) => {
    const color = new T.Color();
    mesh.getColorAt(i, color);
    return color;
  });
  const color = new T.Color();
  mesh.instanceColor.setUsage(T.DynamicDrawUsage);
  return cue => {
    palette.forEach((base, i) => {
      color.copy(base).lerp(white, cue.x).lerp(warm, cue.y).multiplyScalar(1-0.98*cue.z);
      mesh.setColorAt(i, color);
    });
    mesh.instanceColor.needsUpdate = true;
  };
}

// Pe fiecare bandă o linie subțire rămâne verde ziua. La concert se aprinde
// toată banda. Schimbăm numai culorile acestor instanțe, fără alte apeluri de desen.
export function ribbons({ lights, neon }) {
  const segments = [];
  function strip(x, y, z, w, h, color, yaw = 0) {
    segments.push({ index: lights.length, tint: new T.Color(color) });
    neon(x, y, z, w, h, 0.1, color, yaw);
    neon(x-0.09*Math.sin(yaw), y, z-0.09*Math.cos(yaw),
      w < h ? 0.13 : w, h < w ? 0.13 : h, 0.05, color, yaw);
  }
  const green = new T.Color(0x43da47), off = new T.Color(0x24313b);
  const color = new T.Color(), cue = new T.Vector3();
  function animate(mesh, reflection) {
    const dim = colorCycle(reflection);
    mesh.instanceColor.setUsage(T.DynamicDrawUsage);
    return (time, { night }) => {
      const phase = T.MathUtils.euclideanModulo(time, 24);
      const pulse = (t, half) => 1-T.MathUtils.smoothstep(Math.abs(phase-t), 0, half);
      const power = T.MathUtils.smoothstep(night, 0, 0.9);
      cue.set(pulse(9,4), pulse(19,4), pulse(14,2.5)).multiplyScalar(power);
      for (const { index, tint } of segments) {
        color.copy(tint).lerp(white, cue.x).lerp(warm, cue.y).lerp(off, cue.z);
        mesh.setColorAt(index, color.lerp(off, 1-power));
        mesh.setColorAt(index+1, color.lerp(green, 1-power));
      }
      mesh.instanceColor.needsUpdate = true;
      dim(cue);
      return cue;
    };
  }
  return { strip, animate };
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
    for (let i = 0; i < 6; i++) lamp(s*(1.4+i*1.08), 18.8, 5.31, s, i, 0, i < 3 ? ice : iris);
    for (const [bank, frame] of [[1, frames[2]], [3, frames[5]]]) {
      for (let i = 0; i < 4; i++) {
        const offset = (i-1.5)*3.9;
        const z = frame.z + Math.abs(offset)*setback/halfSpan;
        lamp(s*(frame.x+offset), frame.y-0.13, z, s, i, bank, i%2 ? sun : frame.accent);
      }
    }
    for (let i = 0; i < 5; i++) lamp(s*(3.6+i*1.35), 2.57, -0.65, s, i, 2, i%2 ? sun : ice);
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
  const tint = colorCycle(fan);
  const pose = new T.Object3D(), up = new T.Vector3(0, 1, 0), aim = new T.Vector3();

  return (time, { night, quality }, cue) => {
    fan.visible = night > 0.05;
    tint(cue);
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
