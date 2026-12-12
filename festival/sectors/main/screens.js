import * as T from 'three';
import { portraits } from './facade.js';
import { coal, ink } from './structure.js';

// Imagine originală compusă direct în coordonatele panourilor.
// La distanță, liniile mai înguste decât un pixel se estompează.
const fragmentShader = /* glsl */ `
  uniform float t;
  uniform float intensity;
  uniform vec3 cue;
  varying vec2 v;
  varying vec2 panel;

  float hash(vec2 p) {
    vec3 q = fract(vec3(p.xyx) * vec3(0.103, 0.097, 0.119));
    q += dot(q, q.yzx + 33.3);
    return fract((q.x + q.y) * q.z);
  }
  float thread(float d, float k) {
    float w = max(0.0005, fwidth(d));
    return (1.0 - smoothstep(k, k+w, abs(d))) * min(1.0, 3.0*k/w);
  }

  void main() {
    float wing = abs(panel.y);
    float phase = t*0.68 + wing*0.73;
    vec2 p = (v - 0.5) * vec2(panel.x, 1.0);
    if (panel.y < 0.0) p.x *= -1.0;
    float horizon = -0.183 + 0.028*sin(phase);
    float water = max(horizon - p.y, 0.0);
    float wave = sin(95.0*water + 3.0*sin(39.0*water + phase) - 2.4*t);
    p.x += water * (0.32*wave + 0.1*sin(65.0*p.x + 2.7*t));
    p.y += 2.0*water + 0.045*water*wave;

    vec3 cyan = vec3(0.04,0.93,1.0);
    vec3 pink = vec3(1.0,0.098,0.24);
    vec3 amber = vec3(1.0,0.61,0.12);
    vec2 q = p - vec2(0.145*sin(phase)*min(wing,1.0), 0.103 + 0.045*cos(phase));
    float r = length(q);
    float angle = atan(q.y,q.x);
    float radius = 0.234 - 0.028*wing + 0.012*sin(2.0*phase);
    float path = r-radius;
    vec3 light = mix(pink,cyan,0.5+0.5*sin(phase*0.47+wing*1.6));
    vec3 color = vec3(0.025,0.031,0.12) + exp(-4.3*abs(path)) * (0.47*pink + 0.12*light);
    vec2 sky = p * 38.0;
    float star = hash(floor(sky));
    color += step(0.94, star)*exp(-68.0*dot(fract(sky)-0.5,fract(sky)-0.5)) * (0.6+0.4*sin(phase+star*320.0));
    // Două curente de lumină în jurul unui disc eclipsat.
    for (int i=0; i<6; i++) {
      float f = float(i);
      float trail = p.y-horizon-0.09-f*0.031
        - (0.34+0.072*f)*abs(p.x)*sin(4.0*abs(p.x)-phase+0.19*f);
      color += mix(cyan,light,f*0.2) * (thread(trail,0.003)+0.25*exp(-48.0*abs(trail)));
    }
    float arc = sin(angle*3.0-phase+6.0*r);
    color += cyan*thread(path-0.048,0.003)*smoothstep(-0.2,0.4,arc);
    color += amber*thread(path-0.075,0.002)*(0.5-0.5*arc);
    color += light*thread(path-0.10,0.006)*step(0.8,cos(60.0*angle+phase));
    vec3 disk = mix(pink,vec3(1.0,0.91,0.52),smoothstep(-radius,radius,q.y));
    disk *= 0.68 + 0.32*smoothstep(-0.7,-0.5,sin(92.0*q.y+phase*2.0));
    float eclipse = length(q-vec2(radius*(0.30+0.28*cos(phase)),0.032));
    disk = mix(vec3(0.027,0.012,0.115) + 0.25*light*smoothstep(0.0,radius,r),
               disk,smoothstep(radius*0.79,radius*0.82,eclipse));
    color = mix(disk,color,smoothstep(-0.004,0.004,path));
    color += amber*exp(-125.0*abs(path)) + vec3(1.0)*thread(path,0.003);
    color += light * (0.28*exp(-29.0*abs(p.y-horizon)) + thread(p.y-horizon,0.003));
    color *= 1.0 - step(0.0001,water) * (0.38 + 0.28*sin(208.0*water-3.0*t));
    // Pe aripile exterioare, panglici verticale preiau culorile orizontului.
    if (wing > 1.5 && wing < 2.5) {
      vec2 uv = v - 0.5;
      if (panel.y < 0.0) uv.x *= -1.0;
      color = vec3(0.054,0.015,0.18) + 0.27*light*exp(-2.2*abs(uv.y));
      for (int j = 0; j < 8; j++) {
        float h = float(j)*0.43;
        float d = uv.x + 0.34*sin(7.5*uv.y + phase + h*0.3)
          + 0.1*cos(12.0*uv.y - 0.61*phase + h) + 0.056*(float(j)-3.5);
        color += mix(cyan,amber,h/3.1)*(thread(d,0.009)+0.29*exp(-24.0*abs(d)));
      }
    }
    // Două benzi late la baza fiecărei aripi. Unde de apă desenate aici, fără însemne.
    if (wing > 2.5) {
      vec2 uv = v;
      if (panel.y < 0.0) uv.x = 1.0 - uv.x;
      float u = uv.x + wing - 3.0;
      float swell = uv.y + 0.21*sin(10.0*u + 0.28*t) + 0.11*cos(17.0*u + 2.0*uv.y);
      float crest = fract(swell*1.8);
      color = mix(vec3(0.24,0.44,0.22), vec3(0.69,0.85,0.32), 0.65 + 0.32*sin(swell*5.0));
      color *= 1.0 - 0.39*thread(crest-0.35,0.04);
      color += vec3(0.28,0.32,0.28)*thread(crest-0.43,0.012);
      color *= mix(1.0,0.28,smoothstep(0.66,1.48,intensity));
    }
    if (wing < 2.5) {
      // La lumină naturală rămân contururi verzi, ca pe portaluri.
      float level = dot(color,vec3(0.33,0.44,0.23));
      vec3 day = vec3(0.10,0.12,0.14) + vec3(0.07,0.71,0.16)*smoothstep(0.3,1.05,level);
      color = mix(day,color,smoothstep(0.66,1.35,intensity));
      color = mix(color,vec3(1.0,0.95,0.88)*level*1.6,cue.x);
      color = mix(color,vec3(1.0,0.46,0.075)*level*1.8,cue.y);
    }
    color *= 1.0-0.95*cue.z;
    float pitch = 210.0;
    float scan = 1.0-smoothstep(0.19,0.50,fwidth(v.y)*pitch);
    color *= 1.0 - scan * 0.19 * (1.0 + cos(6.283185*pitch*v.y));
    gl_FragColor = vec4(color*color*intensity, 1.0);
    #include <colorspace_fragment>
  }
`;

export function screens({ group, box, strut }) {
  const pos = [], uv = [], panels = [], ids = [], tint = [];
  function panel(x, y, z, w, h, wing) {
    const trim = Math.abs(wing) > 2.5 ? 0.18 : 0.52;
    box(x, y, z + 0.26, w + trim, h + trim, 0.5, ink);
    const i = pos.length / 3;
    for (const [u, v] of [[0, 0], [1, 0], [1, 1], [0, 1]]) {
      pos.push(x + (0.5 - u) * w, y + (v - 0.5) * h, z);
      uv.push(u, v);
      panels.push(w / h, wing);
      const color = Math.abs(wing) > 2.5 ? (v ? 0x9abb52 : 0x548643) : (v ? 0x113658 : 0xe44461);
      tint.push(...new T.Color(color).toArray());
    }
    ids.push(i, i + 1, i + 2, i, i + 2, i + 3);
    // Rigidizări vizibile din spatele scenei.
    for (let j = 0; j <= w; j += 2) strut([x-w/2+j, y-h/2, z+0.55], [x-w/2+j, y+h/2, z+0.55], 0.15, coal);
  }

  panel(0, 10.65, 21.5, 32, 16, 0);
  for (const s of [-1, 1]) {
    portraits.forEach(({ x, y, z, width, height }, i) => panel(s*x, y, z, width, height, s*(i+1)));
    // Redistribuim suprafața celor nouă panouri păstrând totalul de 1.108 m².
    panel(s*19.9, 2.75, 0.27, 19.8, 5, 3*s);
    panel(s*42.4, 2.15, 0.6, 24.7, 4, 4*s);
  }
  const main = new T.BufferGeometry();
  main.setIndex(ids);
  main.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
  main.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
  main.setAttribute('layoutUV', new T.Float32BufferAttribute(panels, 2));
  const still = new T.BufferGeometry();
  still.setIndex(main.index);
  still.setAttribute('position', main.attributes.position);
  still.setAttribute('color', new T.Float32BufferAttribute(tint, 3));
  const backing = new T.Mesh(still, new T.MeshBasicMaterial({ vertexColors: true }));
  backing.name = 'Fond de scenă pentru export';
  group.add(backing);
  const program = new T.ShaderMaterial({
    uniforms: { t: { value: 0 }, intensity: { value: 1 }, cue: { value: new T.Vector3() } },
    vertexShader: /* glsl */ `
      attribute vec2 layoutUV;
      varying vec2 v;
      varying vec2 panel;
      void main() {
        panel = layoutUV;
        v = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0);
      }
    `,
    fragmentShader,
    toneMapped: false,
  });
  const image = new T.Mesh(main, program);
  image.name = 'Eclipsă la mal';
  image.userData.noExport = true;
  image.position.z = -0.032;
  // Desenăm panourile animate înaintea fundalului opac.
  image.renderOrder = -1;
  group.add(image);
  return (time, { night }, cue) => {
    program.uniforms.cue.value.copy(cue);
    program.uniforms.t.value = time;
    program.uniforms.intensity.value = 0.66 + 0.82 * night;
  };
}
