import { Color, MathUtils, Vector4 } from '../../festival/node_modules/three/build/three.module.js'

// Culorile aparțin solidelor din Atlas. O valoare pozitivă aprinde numai
// piesele acelei culori din grupul indicat. Valoarea -1 rezervă un ecran.
const fixtures = {
  'main-led-portret': { '15a4ba': -1, '6960b0': -1 },
  'main-led-fundal': { '155684': -1, '89b94d': -1, '6a9944': -1 },
  'main-fronton': { '92bb50': 3, ffb453: 3 },
  'main-regie': { '65e4ee': 1.8, '3d91b9': 1.6, ffb453: 2 },
  'arena-disc': { '4468d6': -1, ffebaa: 2.8, '8df8ff': 3 },
  'arena-aripi': { '265bcc': -1, '286ecd': -1, '2154ac': -1, '8df8ff': 3, ffbe56: 2 },
  'arena-est-led': { e95977: -1, ff674b: -1, ffbe56: -1, f99047: -1 },
  'edge-arcada': { e24197: 3.8, '48baf9': 3.5 },
  'edge-magazin': { '9fe5fc': 2.1, '5e8089': .65 },
  'edge-berarie-curte': { ffb95e: 2 },
  'edge-berarie-ghirlande': { ffb95e: 3.5 },
  'edge-berarie-scena': { '54cade': -1, '127cba': 3 },
  'edge-insule': { ffe1ae: 2 },
  'edge-glamping': { ffcf82: 1.6 },
  'edge-turn': { '19dcff': 2.7, ffdc92: 3 },
  'rides-roata': { f3f5f6: 3.8 },
  'rides-cabine': { f5f2e9: .66 },
  'rides-peron': { ff385e: 3 },
  'rides-pendul': { '34fa87': 2.3, e84d4e: 2 },
  'rides-vr': { '19dcff': 2, '267dff': 1.4, '52d5fa': 1.4 },
  'rides-portic': { '8075ff': 1.6 },
  'street-lampi': { ffebc8: 3.5 },
  'street-piateta': { '8af6ff': 2.6 },
  'street-fool-scena': { '1e2337': -1, f19abc: 1.5, e74194: .78, ffbb68: .7 },
  'com-cinema': { '871a4a': -1, dd4169: 2 },
  'com-arbori': { ffe7ac: 2.4 },
  'com-eclipse': { ffcb28: 1.6, dd4169: 2, fcf9eb: 1.2, b552ea: 2, '69a8fc': 2, '70d5b9': 2 },
  'com-fantana': { dd4169: 2.8, ffcb28: 2, ffe1ef: 1.4, e7194a: .22 },
  'com-autobuz': { dd4169: 1.2 },
  'sport-baschet': { fcf9eb: 4.5 },
  'sport-galerii': { '243341': 2 }
}

function lights({ id, parts }) {
  if (fixtures[id]) return fixtures[id]
  if (id.startsWith('main-')) return { '65e4ee': 2.8, a792ff: 2.8, ff6864: 2.8, ffb453: 2 }
  if (id.startsWith('arena-')) return { '8df8ff': 2.6, b389ef: 2, ffbe56: 2, ff674b: 2 }
  if (id.startsWith('edge-portal-')) return { '65e7f2': 3, ffb457: 3 }
  if (id.startsWith('sport-padel-')) return { dff4ff: 4.5 }
  if (id.startsWith('sport-glob-')) {
    const globe = parts.find(p => p.kind === 'sphere')
    if (globe) return { [globe.color.slice(1)]: id === 'sport-glob-01' ? 1.3 : .52, fcf9eb: 1.5 }
  }
}

// makeMesh comprimă RGB liniar la 8 biți. Testăm aceleași valori întregi
// o dată pe vârf, înainte de interpolare. Nu adăugăm atribute geometriei.
function palette(group, entries) {
  const colors = new Set(group.parts.map(p => p.color.slice(1)))
  const keys = Object.keys(entries).filter(key => colors.has(key))
  if (!keys.length) return
  const swatches = new Float32Array(6 * 4)
  keys.forEach((key, i) => {
    const c = new Color('#' + key)
    swatches.set([Math.round(255*c.r), Math.round(255*c.g), Math.round(255*c.b), entries[key]], 4*i)
  })
  return swatches
}

const classify = `
  vec3 cadByte = floor(color.rgb * 255. + .5);
  for (int i = 0; i < 6; ++i) {
    if (all(equal(cadByte, cadPaint[i].rgb))) cadPart.w = cadPaint[i].w;
  }`

const lamps = `
  float gain = max(0., cadPart.w);
  vec3 lamp = diffuseColor.rgb;
  if (cadRig.w == 1.) {
    // Raza și azimutul se măsoară față de butuc, inclusiv după mutarea pivotului.
    vec2 d = p.xy - cadRig.xy;
    float spin = atan(d.y, d.x + .00001) * 3. - length(d) * .56 - t * .83;
    lamp = mix(vec3(.015,.66,1.), vec3(1.,.04,.24), .5 + .5*cos(spin));
    gain *= .76 + .24*cos(spin + 1.5);
  } else if (cadRig.w == 2.) {
    // La baschet, marcajele și proiectoarele au aceeași culoare în CAD.
    gain *= step(5.9, p.y) * cadFrame.z;
  } else if (cadRig.w == 3.) {
    gain *= .82 + .18*cos(.38*abs(p.x-cadRig.x) - t*.92 + .16*p.y);
  }
  totalEmissiveRadiance += lamp * gain * dusk;`

// Pe panourile BP desenăm un soare fragmentat și panglici oglindite.
// Discul Arenei și aripile lui împart aceeași undă radială.
const screens = lamps + `
  // La The Fool, ecranul are aceeași vopsea ca podiumul și boxele.
  if (cadPart.w < 0. && (cadRig.w != 6. || (abs(p.z-cadPlane.y)<.02 && abs(p.x-cadPlane.x)<3.16))) {
    vec2 uv = vec2(dot(p.xz-cadPlane.xy, cadPlane.zw), p.y-cadRig.y);
    vec2 q = uv / cadRig.z;
    float x = abs(q.x);
    float wave = q.y + .31*sin(3.2*x - .61*t) + .13*cos(5.*x + .42*t);
    float r = length(q);
    vec3 cyan = vec3(.012,.69,1.);
    vec3 hot = vec3(1.,.043,.18);
    vec3 gold = vec3(1.,.48,.055);
    vec3 video = vec3(.003,.008,.04);
    if (cadRig.w == 4.) {
      float a = atan(q.y,q.x+.00001);
      float curl = r + .089*sin(5.*a - 3.*r + .63*t)*smoothstep(.0,.42,r);
      float sweep = .5+.5*cos(curl*14. - 1.12*t);
      video += mix(cyan, gold, .5+.5*sin(5.*r + .33*t))*(.09 + pow(sweep,5.));
      video += vec3(.1,.35,1.)*exp(-19.*abs(r-.94));
    } else {
      vec3 tint = mix(hot, cyan, .5+.5*sin(x*1.6+.34*t));
      if (cadRig.w == 5.) tint = mix(hot,gold,.5+.5*sin(2.*x-.45*t));
      video += tint * (.16 + .84*pow(.5+.5*cos(8.*wave-.59*t),4.));
      video += cyan * .34 * exp(-12.*abs(wave+.39));
      float sun = length(q-vec2(0.,.07+.06*cos(.41*t)));
      video *= smoothstep(.49,.54,sun);
      video += gold * (1.32*exp(-32.*abs(sun-.52)) + .29*exp(-9.*abs(sun-.52)));
    }
    // La apropiere se disting punctele LED. Sub un pixel rămâne media.
    if (cadFrame.w > .5) {
      vec2 pitch = uv * 18.;
      float detail = 1.-smoothstep(.18,.65,length(fwidth(pitch)));
      video *= 1. + detail*.14*(cos(PI2*pitch.x)+cos(PI2*pitch.y));
    }
    diffuseColor.rgb *= .1;
    totalEmissiveRadiance += video * (.46 + 1.24*dusk);
  }`

// Sistem local dat de tejghea sau de vitrină, inclusiv în curba promenadei.
const shops = `
  vec2 delta = p.xz - cadPlane.xy;
  vec2 outwards = vec2(-cadPlane.w, cadPlane.z);
  float u = dot(delta,cadPlane.zw);
  float v = dot(delta,outwards);
  float front = step(.9, dot(cadFacing, outwards));
  float opening = front * step(abs(u),cadRig.x) * step(-2.28,v) * step(v,.66);
  float pane = opening * step(cadRig.y,p.y) * step(p.y,3.015);
  float frame = smoothstep(.016,.052,abs(fract(u*.72+.5)-.5));
  frame = mix(frame, .94, smoothstep(.04,.3,fwidth(u)));
  vec3 amber = vec3(1.,.51,.19);
  vec3 inside = mix(amber,vec3(.31,.79,1.),cadRig.z*.67);
  float glow = .36+.4*smoothstep(.4,2.96,p.y)+.07*cos(u*4.5);
  diffuseColor.rgb *= 1.-.39*pane;
  roughnessFactor = mix(roughnessFactor,.24,pane);
  totalEmissiveRadiance += inside * pane * frame * glow * (.055+.86*dusk);
  float cornice = front * step(3.22,p.y)
                  * step(.45,v) * step(abs(u),3.06) * step(p.y,4.87);
  float signLight = cadPart.w * step(3.,p.y);
  totalEmissiveRadiance += dusk * (amber*signLight + .25*diffuseColor.rgb*cornice);
  totalEmissiveRadiance += inside * opening * .16*dusk * exp(-6.*abs(p.y-1.11));`

const ground = `
  vec2 grid = p.xz / vec2(1.2,.6);
  vec2 footprint = fwidth(grid);
  grid.x += .5*mod(floor(grid.y),2.);
  float seed = fract(52.982*fract(dot(floor(grid),vec2(.06711,.00584))));
  vec2 edge = abs(fract(grid+.5)-.5);
  vec2 mortar = 1.-smoothstep(vec2(.003),vec2(.011)+footprint*.6,edge);
  float range = 1.-smoothstep(.045,.65,max(footprint.x,footprint.y));
  float green = step(diffuseColor.r*1.1,diffuseColor.g)*step(diffuseColor.b*1.5,diffuseColor.g);
  float joint = max(mortar.x,mortar.y);
  float grass = .023*cos(p.x*.62+p.z*.08)+.027*sin(.16*p.z+.23*p.x);
  diffuseColor.rgb *= 1.+mix(range*((seed-.5)*.084-.22*joint),grass,green);
  roughnessFactor = mix(.63 + range*(.13*joint+.12*(seed-.5)),.93,green);`

const sea = `
  vec2 uv = p.xz;
  float width = length(fwidth(uv));
  vec2 slope = .036*vec2(sin(dot(uv,vec2(.41,.19))-.78*t),cos(dot(uv,vec2(.16,.78))+.82*t));
  slope += .062*(1.-smoothstep(.12,1.3,width))*vec2(
    sin(2.4*uv.x+.48*uv.y+1.6*t+sin(.39*uv.y)), cos(1.4*uv.y-.89*uv.x-1.12*t));
  if (cadFrame.w > .5) slope += .042*(1.-smoothstep(.03,.44,width))*
    vec2(cos(6.7*uv.x-2.8*uv.y+1.9*t),sin(3.4*uv.y+4.7*uv.x-1.6*t));
  normal = normalize(normal + mat3(viewMatrix)*vec3(slope.x,0.,slope.y));
  float fresnel = pow(1.-saturate(dot(normal,normalize(vViewPosition))),4.);
  #ifdef USE_FOG
    totalEmissiveRadiance += fogColor * (.035+.63*fresnel);
  #endif
  diffuseColor.rgb *= .8-.4*fresnel;
  roughnessFactor = .19+.11*smoothstep(.1,2.,width);`

function install(material, kind, fragment, rig, plane, paint) {
  const frame = new Vector4()
  material.customProgramCacheKey = () => 'atlas-' + kind
  material.onBeforeCompile = shader => {
    const varying = 'varying vec4 cadPart;\n' + (kind === 'shops' ? 'varying vec2 cadFacing;\n' : '')
    shader.uniforms.cadFrame = { value: frame }
    if (rig) shader.uniforms.cadRig = { value: rig }
    if (plane) shader.uniforms.cadPlane = { value: plane }
    if (paint) shader.uniforms.cadPaint = { value: paint }
    shader.vertexShader = varying + 'uniform vec4 cadPaint[6];\n' + shader.vertexShader
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        cadPart = vec4(position,0.);
        ${kind === 'shops' ? 'cadFacing = normal.xz;' : ''}
        ${paint ? classify : ''}`)
    shader.fragmentShader = varying + 'uniform vec4 cadFrame, cadRig, cadPlane;\n' + shader.fragmentShader
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      {
        vec3 p = cadPart.xyz;
        float t = cadFrame.x;
        float dusk = cadFrame.y;
        ${fragment}
      }`)
  }
  material.needsUpdate = true
  if (kind === 'ground') return
  return (time, { night, lamps = 1, quality }) => {
    frame.set(time, MathUtils.smoothstep(night, .24, .73), lamps, quality === 'high' ? 1 : 0)
  }
}

const paving = new Set(['street-pavaj','arena-pavaj','arena-est-pavaj','rides-pavaje',
  'com-alei','com-rond','com-bulevard','main-sol','coast-platou','sport-baza'])

// Se păstrează MeshStandardMaterial, inclusiv COLOR_0 și valorile PBR la
// export. Efectele cu timp și reflexiile cerului există doar în studio.
export function dress(mesh, group) {
  const { material } = mesh
  const { id, parts, sector } = group
  if (id === 'coast-mare') {
    material.roughness = .24
    return install(material, 'sea', sea)
  }
  if (paving.has(id)) {
    material.roughness = id === 'coast-platou' ? .93 : .63
    return install(material, 'ground', ground)
  }
  if (sector === 'main' || sector === 'arena' || id === 'rides-roata') {
    material.roughness = .49
    material.metalness = .21
  } else if (sector === 'rides' || id.startsWith('sport-glob-')) material.roughness = .42

  const rig = new Vector4(0,0,1,0)
  const plane = new Vector4(0,0,1,0)
  if (/^street-(moda|mancare|cafea)-/.test(id)) {
    const counter = parts.find(p => p.kind === 'box')
    if (!counter) return
    const [x,z,,width,,height,angle] = counter.args
    const yaw = MathUtils.degToRad(angle)
    plane.set(x,z,Math.cos(yaw),Math.sin(yaw))
    rig.set(width/2, height > 2 ? .16 : 1.13, height > 2 ? 1 : 0, 0)
    material.roughness = .62
    return install(material, 'shops', shops, rig, plane, palette(group, { ffebc8: 1.4 }) || new Float32Array(24))
  }
  const entries = lights(group)
  const paint = entries && palette(group, entries)
  if (!paint) return
  if (id === 'rides-roata') {
    const hoop = parts.find(p => p.kind === 'hoop')
    if (!hoop) return
    const [x,,y] = hoop.args[0]
    rig.set(x,y,1,1)
  } else if (id.startsWith('sport-padel-') || id === 'sport-baschet') rig.w = 2
  else if (sector === 'main') {
    rig.set(-140,10.675,8,3)
    plane.x = rig.x
  } else if (id === 'arena-disc' || id === 'arena-aripi') {
    rig.set(54,14.825,9.3,4)
    plane.x = rig.x
  } else if (id === 'arena-est-led') {
    const [x,z,h,,,height,angle] = parts[0].args
    const yaw = MathUtils.degToRad(angle)
    plane.set(x,z,Math.cos(yaw),Math.sin(yaw))
    rig.set(x,h+height/2,height/2,5)
  } else if (id === 'com-cinema') {
    plane.set(120,11,0,1)
    rig.set(120,4.14,4.08,0)
  } else if (id === 'edge-berarie-scena') {
    plane.x = -227.5
    rig.set(plane.x,3.495,2.175,0)
  } else if (id === 'street-fool-scena') {
    plane.set(155,45.525,1,0)
    rig.set(155,3.13,2.005,6)
  }
  const screen = Object.values(entries).includes(-1)
  return install(material, screen ? 'screens' : 'lamps', screen ? screens : lamps, rig, plane, paint)
}
