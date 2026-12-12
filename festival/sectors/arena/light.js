import * as T from 'three'
import { drum, roof, roofHeight } from './stages.js'
import { Batch, instances } from './geometry.js'
import { cascades, eclipse, feather, paving, sunset } from './textures.js'

export function palette(rng) {
  const opaque = {vertexColors: true, side: T.DoubleSide}
  const lit = map => new T.MeshBasicMaterial({...opaque, map: map ?? null, toneMapped: false})
  // O singură suprafață desenată. Pe cele două laturi ale discului se
  // deplasează aceeași pată de lumină după faza spectacolului.
  const wings = lit(cascades())
  wings.wave = {value: new T.Vector3()}
  wings.onBeforeCompile = shader => {
    shader.uniforms.uShow = wings.wave
    shader.vertexShader = 'varying float vStageX;\n' + shader.vertexShader.replace(
      '#include <begin_vertex>', '#include <begin_vertex>\nvStageX=position.x;')
    shader.fragmentShader = 'varying float vStageX; uniform vec3 uShow;\n' + shader.fragmentShader.replace(
      '#include <color_fragment>', `#include <color_fragment>
      float d=(vStageX-uShow.x)/26.;
      float light=uShow.y*exp(-d*d);
      vec3 base=diffuseColor.rgb;
      diffuseColor.rgb=base*(1.+.62*light)+light*vec3(.11,.145,.22);
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(1.,.51,.19)+.45*base,uShow.z);`)
  }
  const blur = feather()
  const overlay = { ...opaque, transparent: true, depthWrite: false, forceSinglePass: true }
  const add = { ...overlay, blending: T.AdditiveBlending, toneMapped: false }
  return {
    surface: new T.MeshStandardMaterial({...opaque, roughness: 0.77, metalness: 0.09}),
    rim: new T.MeshStandardMaterial({...opaque, roughness: 0.38, metalness: 0.4, emissive: 0xbd7958}),
    ground: new T.MeshStandardMaterial({...opaque, map: paving(rng), roughness: 0.95}),
    disk: lit(eclipse()), wings, sun: lit(sunset()), strips: lit(),
    shade: new T.MeshBasicMaterial({...overlay, map: blur, color: 0x080c16, opacity: 0.62}),
    wash: new T.MeshBasicMaterial({...add, map: blur}),
    rays: new T.MeshBasicMaterial(add),
    glow: new T.MeshBasicMaterial({...add, map: blur})
  }
}

export function animate(m, time, night, festival) {
  const phase = time * (festival ? 1 : 0.68)
  const pulse = 0.5 + 0.5 * Math.sin(2.2 * phase)
  // GLB păstrează deplasarea și rotația texturii. Exprimăm astfel pivotul (½,½).
  const a = 0.082 * phase, c = Math.cos(a), s = Math.sin(a)
  m.disk.map.rotation = a
  m.disk.map.offset.set((1 - c - s) / 2, (1 - c + s) / 2)
  m.wings.map.offset.y = (0.038 * phase) % 1
  const sweep = Math.sin(.639 * phase)
  const gold = Math.max(0, Math.cos(.57 * phase)) ** 12
  m.wings.wave.value.set(32 * sweep, night * (.19 + .81 * sweep * sweep), night * .69 * gold)
  m.rim.emissiveIntensity = night * night * (.87 + .44 * pulse)
  m.sun.map.offset.x = Math.sin(phase * 0.23) * 0.021
  m.disk.color.setScalar(0.72 + night * (0.18 + 0.1 * pulse))
  m.wings.color.setScalar(0.65 + night * (0.35 - 0.12 * pulse))
  m.sun.color.setScalar(0.78 + night * (0.15 + 0.07 * Math.sin(0.61 * phase)))
  m.strips.color.setScalar(0.39 + night * (0.57 + 0.04 * pulse))
  m.wash.opacity = night * (0.41 + 0.08 * pulse)
  m.glow.opacity = night * (0.66 + 0.22 * pulse)
  m.rays.opacity = night * night * (festival ? 0.19 : 0.125)
}

// Fascicul cu profil conic și transparență până la zero la capătul din aer.
function rayGeometry() {
  const g = new T.CylinderGeometry(1, 0.085, 1, 10, 5, true).translate(0, 0.5, 0)
  const p = g.attributes.position
  const colors = []
  for (let i = 0; i < p.count; i++) colors.push(1, 1, 1, (1 - p.getY(i)) ** 2)
  g.setAttribute('color', new T.Float32BufferAttribute(colors, 4))
  return g
}

export function projectors(group, b, m, large) {
  const halo = new Batch()
  const sources = []
  const count = large ? 15 : 9
  for (let i = 0; i < count; i++) {
    const k = 2 * i / (count - 1) - 1
    const a = Math.PI / 2 - k * 1.28
    const x = large ? drum.rx * Math.cos(a) : (roof.half - 0.42) * k
    const y = large ? drum.y + drum.ry * Math.sin(a) : roofHeight(x) + 0.66
    const z = large ? drum.lip + 0.58 : roof.z + 0.45
    const color = large ? (i % 2 ? 0x99ecff : 0xffce96) : (i % 2 ? 0xff6754 : 0xffc15d)
    b.body.box(x, y, z - 0.28, 0.72, 0.69, 0.72, 0x152331)
    b.lights.panel(x, y, z + 0.1, 0.48, 0.45, color)
    halo.panel(x, y, z + 0.19, 3.14, 3.14, color, [0,0, 1,0, 1,1, 0,1])
    halo.panel(x, y, z + 0.18, 8, 8, large ? 0x29466c : 0x712e12, [0,0, 1,0, 1,1, 0,1])
    sources.push({base: new T.Vector3(x, y, z + 0.13), k, color})
  }
  const haze = halo.mount(group, 'Halouri', m.glow, true)
  const rays = instances(group, 'Evantai de lumină', rayGeometry(), m.rays, sources.map(() => new T.Matrix4()))
  haze.visible = rays.visible = false
  rays.userData.noExport = true
  rays.instanceMatrix.setUsage(T.DynamicDrawUsage)
  sources.forEach(({color}, i) => rays.setColorAt(i, new T.Color(color)))
  // Sferă conservatoare pentru toate pozițiile în timpul baleiajului.
  rays.boundingSphere = new T.Sphere(new T.Vector3(0, large ? 27 : 18, large ? -7 : 3), large ? 55 : 32)
  const up = new T.Vector3(0, 1, 0)
  const dir = new T.Vector3(), scale = new T.Vector3()
  const rot = new T.Quaternion(), matrix = new T.Matrix4()
  return (time, night, festival) => {
    haze.visible = rays.visible = night > 0.02
    const phase = time * (festival ? 0.71 : 0.48) + (large ? 0 : 1.3)
    const spread = 0.49 + 0.29 * Math.sin(phase)
    const width = large ? 1.65 : 0.98
    for (let i = 0; i < sources.length; i++) {
      const {base, k} = sources[i]
      dir.set(k * spread + 0.22 * Math.sin(phase + 2 * k), 0.83 + 0.22 * Math.cos(phase + k), 0.49 + 0.16 * Math.sin(phase + i))
      rot.setFromUnitVectors(up, dir.normalize())
      scale.set(width, (large ? 35 : 17) * (1 - 0.17 * k * k), width)
      rays.setMatrixAt(i, matrix.compose(base, rot, scale))
    }
    rays.instanceMatrix.needsUpdate = true
  }
}
