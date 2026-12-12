import * as T from 'three'
import {Surface, texture} from './mesh.js'
import {coast, rows, seaLevel} from './land.js'

const vertexShader = /* glsl */ `
  uniform float seconds;
  varying vec3 water;
  varying float shore;
  #include <common>
  #include <logdepthbuf_pars_vertex>
  #include <fog_pars_vertex>
  void main() {
    shore = uv.x;
    vec3 p = position;
    p.y += .14 * sin(shore * .57 + seconds * 1.7 + .84 * sin(.19 * p.z))
         + .08 * sin(p.x * .15 + p.z * .25 + seconds * 1.12);
    water = (modelMatrix * vec4(p, 1.)).xyz;
    vec4 mvPosition = viewMatrix * vec4(water, 1.);
    gl_Position = projectionMatrix * mvPosition;
    #include <logdepthbuf_vertex>
    #include <fog_vertex>
  }
`

const fragmentShader = /* glsl */ `
  uniform sampler2D ripples;
  uniform float seconds;
  uniform float night;
  varying vec3 water;
  varying float shore;
  #include <common>
  #include <logdepthbuf_pars_fragment>
  #include <fog_pars_fragment>
  void main() {
    #include <logdepthbuf_fragment>
    vec3 view = cameraPosition - water;
    float distanceToEye = length(view);
    view /= max(.001, distanceToEye);
    vec2 p = water.xz;
    float t = seconds;
    // Three moving wind scales, mip-filtered to keep a moving shot stable.
    vec3 swell = texture2D(ripples, p * vec2(.00067,.00034) + vec2(.0016*t,0.)).rgb;
    vec3 chop = texture2D(ripples, (p + swell.xy * 2.) * vec2(.005,.0019)
                          + vec2(.005,-.0012)*t).rgb;
    vec3 wind = texture2D(ripples, p * vec2(.026,.009) + vec2(.009,.002)*t).rgb;
    vec2 slopes = (swell.xy - .5) * .23 + (chop.yz - .5) * .49 + (wind.xz - .5) * .34;
    float shine = pow(1. - clamp(view.y + dot(slopes,view.xz), .0, 1.), 4.);
    float dusk = 1. - smoothstep(.0,.48,abs(night - .45));
    float dark = smoothstep(.39, 1., night);
    vec3 deep = mix(vec3(.012,.139,.21), vec3(.022,.043,.115), night);
    vec3 shoal = mix(vec3(.036,.48,.46), vec3(.004,.072,.10), night);
    vec3 skyTint = mix(vec3(.57,.80,.97), vec3(.048,.092,.20), night);
    skyTint = mix(skyTint, vec3(.77,.37,.31), dusk * .82);
    vec3 c = mix(shoal, deep, smoothstep(0., 90., shore + 21.*(swell.g-.5)));
    c *= (.75 + swell.r * .5 + slopes.x) * (1.-.56*dark);
    c = mix(c, skyTint, .08 + .62 * shine);

    // Low streak of reflected light, broken into glints by the wave facets.
    vec2 ray = normalize(view.xz + vec2(.00001));
    float alignment = max(0.,dot(ray, normalize(vec2(-1., .24))));
    float path = pow(alignment, 41.);
    float lobe = pow(alignment, 7.);
    float grain = swell.b * .21 + chop.r * .49 + wind.g * .30;
    float glint = smoothstep(.71 - .107*path, .92 - .13*path, grain);
    vec3 beam = mix(vec3(1.,.96,.81), vec3(.44,.77,1.), dark);
    beam = mix(beam, vec3(1.,.48,.21), dusk);
    c += beam * ((.043 + .086*dusk) * lobe + glint*glint*(.42 + 7.*path + 1.7*lobe))
         * (1. - .82 * dark) * (1. - .73*view.y);
    // Shoaling waves and the receding lace on wet sand.
    float phase = shore * .57 + t * 1.7 + .84*sin(.19*p.y) + .64*(swell.r-.5);
    float lines = smoothstep(.70,1.,sin(phase)) * (1. - smoothstep(0.,26.,shore));
    float wash = 1. - smoothstep(.5, 3.8, shore + 1.45*sin(phase));
    float foam = clamp((lines + wash) * smoothstep(.19,.64,chop.b*.7 + wind.r*.3), 0., 1.);
    c = mix(c, mix(vec3(.93,1.,.98),vec3(.105,.24,.29),night), foam);
    c = mix(c, skyTint, smoothstep(320.,5100.,distanceToEye)*.78);
    gl_FragColor = vec4(c, 1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    #include <fog_fragment>
  }
`

export function sea(parent, rng) {
  const ripples = texture(128, () => [rng()*255, rng()*255, rng()*255], {linear: true})
  const material = new T.ShaderMaterial({
    uniforms: {
      ...T.UniformsUtils.clone(T.UniformsLib.fog),
      ripples: {value: ripples}, seconds: {value: 0}, night: {value: 0}
    },
    vertexShader, fragmentShader, fog: true
  })
  const water = new Surface()
  const offsets = [-5, 0, 2.5, 5, 8, 11, 16, 24, 50, 115, 270, 640, 1650, 6500]
  water.grid(rows, offsets.length, (z, i) =>
    [coast(z) + offsets[i], seaLevel, z, 0xffffff, offsets[i], z])
  const surface = water.mesh(parent, 'Mare și spumă', material)
  surface.userData.noExport = true

  // Static deep colour below the waves, also visible on a shader-free export.
  const floor = new Surface()
  floor.grid(rows, 2, (z, i) => [coast(z) + (i ? 6500 : 0), seaLevel - 4, z])
  floor.mesh(parent, 'Albastru de adâncime', new T.MeshBasicMaterial({color: 0x225779}))
  return (time, night) => {
    material.uniforms.seconds.value = time
    material.uniforms.night.value = night
  }
}
