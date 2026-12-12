import calibration from './analiza/culori.json' with {type:'json'};
import {sunPosition} from './soare.js';
import * as T from 'three';

const V=T.Vector3, C=T.Color;
const vertexShader=`varying vec2 v;
void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}`;
const sky=`
varying vec3 ray;
uniform vec3 sun, zenith, horizon, amber;
uniform float night, time;
uniform sampler2D clouds;
float noise(vec2 p){return texture2D(clouds,p).r;}
void main(){
  vec3 r=normalize(ray);
  float h=max(.0,r.y), glow=clamp(dot(sun,r),.0,1.);
  vec3 sky=mix(horizon,zenith,pow(smoothstep(-.02,.76,h),.41));
  float warm=1.-smoothstep(.48,.86,night);
  sky+=amber*(pow(glow,5.)*.47+pow(glow,65.)*.85)*warm;
  vec2 p=r.xz/max(h+.065,.01)*vec2(.02,.047)+time*.00024;
  float cloud=.56*noise(p)+.28*noise(p*2.15)+.12*noise(p*5.2)+.04*noise(p*11.7);
  float veil=smoothstep(.48,.77,cloud)*smoothstep(.0,.13,h);
  sky=mix(sky, mix(zenith*1.52,horizon+amber*warm*(.22+glow*glow),.6),.69*veil);
  vec2 uv=r.xz/(1.+r.y+.001);
  float star=noise(floor(uv*520.)/256.);
  sky+=smoothstep(.992,1.,star)*smoothstep(.1,.6,h)*smoothstep(.66,1.,night)*.46;
  float light=1.-smoothstep(.62,.95,night);
  sky+=vec3(1.,.79,.47)*light*(2.*pow(glow,780.)+7.*smoothstep(.99984,.99995,glow))*(1.-veil*.77);
  gl_FragColor=vec4(sky,1.);
}`;

// Linear HDR up to the last pass. Glow samples the lit image, never the labels.
const glow=`varying vec2 v;
uniform sampler2D src;
uniform vec2 stepUV;
uniform bool selectBright;
vec3 pick(vec2 p){
 vec3 c=texture2D(src,p).rgb;
 return selectBright?clamp(c-vec3(.69),0.,3.8):c;
}
void main(){
 vec3 a=pick(v)*.227;
 a+=(pick(v+stepUV*1.385)+pick(v-stepUV*1.385))*.316;
 a+=(pick(v+stepUV*3.23)+pick(v-stepUV*3.23))*.0705;
 gl_FragColor=vec4(a,1.);
}`;
const print=`varying vec2 v;
uniform sampler2D src,halo,depth;
uniform vec2 lens,planes;
uniform bool contact;
vec3 positionAt(vec2 uv) {
  float depth01=textureLod(depth,uv,0.).r;
  float z=planes.x*planes.y/(planes.y-depth01*(planes.y-planes.x));
  return vec3((uv*2.-1.)*lens,-1.)*z;
}
// Two rings of nearby depth samples add occlusion at ground contacts.
float ao() {
  vec3 p=positionAt(v);
  vec3 n=normalize(cross(dFdx(p),dFdy(p)));
  if(p.z < -620.)return 1.;
  float radius=clamp(-p.z*.042,.52,5.);
  float strength=0.;
  vec2 q=vec2(1.,0.);
  mat2 turn=mat2(-.73737,.67549,-.67549,-.73737);
  for(int i=0;i<12;i++){
    q=turn*q;
    float reach=mod(float(i),2.)*.44+.21;
    vec3 dp=positionAt(v+q*radius*reach/(lens*max(-2.*p.z,1.)))-p;
    float dist=length(dp)+.0001;
    strength+=max(0.,dot(n,dp)/dist-.15)*(1.-smoothstep(.0,radius,dist));
  }
  return 1.-min(.46,strength*.175);
}
uniform float power,exposure;
uniform vec3 sunInCamera,scaleRGB,shiftRGB;
uniform vec2 dispersion;
uniform float gradeStrength;
uniform vec2 pixel;
void main(){
 vec3 c=texture2D(src,v).rgb;
 vec3 side=(texture2D(src,v+pixel).rgb+texture2D(src,v-pixel).rgb)*.5;
 c=mix(c,side,smoothstep(.16,1.1,length(c-side))*.19);
 if(contact)c*=ao();
 vec2 p=v-.5;
 c=(c+texture2D(halo,v).rgb*power)*exposure*(1.04-.67*dot(p,p));
 c=max(vec3(.0),c);
 c=c*(2.51*c+.03)/(c*(2.43*c+.59)+.14);
 c=clamp(c,0.,1.);
 c=pow(c,vec3(.47,.46,.455));
 // Ajustare în coduri de imagine, după transformarea de la HDR.
 // Unghiul razei în cameră urmărește discul solar și la rotirea camerei.
 if(gradeStrength>0.){
   vec3 dir=normalize(vec3((v*2.-1.)*lens,-1.));
   float q=clamp(dot(dir,sunInCamera),0.,1.);
   float strength=clamp(dot(c,vec3(.2126,.7152,.0722))*5.,0.,1.);
   vec3 veil=vec3(1.,.88,.70)*dot(dispersion,vec2(pow(q,10.),pow(q,46.)));
   c+=gradeStrength*strength*((c-.45)*scaleRGB+shiftRGB+veil);
 }
 c+=.005*(fract(sin(dot(gl_FragCoord.xy,vec2(12.342,72.712)))*42545.)-.5);
 gl_FragColor=vec4(c,1.);
}`;

export function studio(renderer,scene,camera,rng) {
  const high=renderer.extensions.has('EXT_color_buffer_float');
  const noise=new T.DataTexture(Uint8Array.from({length:256*256},()=>rng()*256),256,256,T.RedFormat);
  noise.magFilter=noise.minFilter=T.LinearFilter;
  noise.wrapS=noise.wrapT=T.RepeatWrapping;
  noise.needsUpdate=true;
  const u={sun:{value:new V()},night:{value:0},time:{value:0},clouds:{value:noise},
    zenith:{value:new C()},horizon:{value:new C()},amber:{value:new C()}};
  const globe=new T.Mesh(new T.SphereGeometry(3400,48,32),new T.ShaderMaterial({
    side:T.BackSide,depthWrite:false,uniforms:u,fragmentShader:sky,
    vertexShader:`varying vec3 ray;void main(){ray=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`
  }));
  globe.frustumCulled=false;globe.renderOrder=-999;
  const fill=new T.HemisphereLight(),key=new T.DirectionalLight();
  key.castShadow=true;
  key.shadow.mapSize.set(2048,2048);
  Object.assign(key.shadow.camera,{left:-342,right:342,bottom:-342,top:342,near:1,far:1500});
  key.shadow.camera.updateProjectionMatrix();
  key.shadow.normalBias=.081;key.shadow.bias=-.000076;
  renderer.shadowMap.enabled=true;
  renderer.shadowMap.type=T.PCFSoftShadowMap;
  renderer.shadowMap.autoUpdate=false;
  scene.add(globe,key,key.target,fill);
  scene.fog=new T.FogExp2();
  const target=(depthBuffer=false)=>new T.WebGLRenderTarget(1,1,{
    type:high?T.HalfFloatType:T.UnsignedByteType,depthBuffer,generateMipmaps:false
  });
  const image=target(true),x=target(),y=target();
  image.depthTexture=new T.DepthTexture(1,1,T.UnsignedIntType);
  const ortho=new T.OrthographicCamera(-1,1,1,-1,0,1);
  const post=new T.Scene(),plane=new T.PlaneGeometry(2,2);
  const fit=calibration.params;
  const uniforms={sunInCamera:{value:new V()},gradeStrength:{value:0},
    scaleRGB:{value:new V().fromArray(fit)},shiftRGB:{value:new V().fromArray(fit,3)},
    dispersion:{value:new T.Vector2().fromArray(fit,6)},depth:{value:image.depthTexture},lens:{value:new T.Vector2()},
    planes:{value:new T.Vector2(camera.near,camera.far)},contact:{value:true},src:{value:null},halo:{value:y.texture},pixel:{value:new T.Vector2()},
    stepUV:{value:new T.Vector2()},selectBright:{value:false},power:{value:0},exposure:{value:1}};
  const mat=fragmentShader=>new T.ShaderMaterial({vertexShader,fragmentShader,uniforms,depthTest:false,depthWrite:false});
  const blur=mat(glow),composite=mat(print),quad=new T.Mesh(plane,blur);
  quad.frustumCulled=false;post.add(quad);
  let prev='';
  function draw(time,{night:n,quality,edition,exposure=1,azimuth=0,haze=1,grade=true}) {
    const ramp=(a,b,c)=>n<.45?T.MathUtils.lerp(a,b,n/.45):T.MathUtils.lerp(b,c,(n-.45)/.55);
    const tint=(target,a,b,c)=>n<.45?target.set(a).lerp(new C(b),n/.45):target.set(b).lerp(new C(c),(n-.45)/.55);
    const sun=sunPosition(n,azimuth);
    u.sun.value.set(sun.x,sun.y,sun.z);
    tint(u.zenith.value,0x126fb6,0x006a9f,0x020716);
    tint(u.horizon.value,0xa7d7f0,0xf7ba82,0x132344);
    tint(u.amber.value,0xfff0cc,0xff8745,0x596ca9);
    u.horizon.value.lerp(new C(0x1b2b58),.85*T.MathUtils.smoothstep(n,.45,.82));
    u.night.value=n;u.time.value=time;globe.position.copy(camera.position);
    scene.fog.color.copy(u.horizon.value);
    scene.fog.density=haze*ramp(.00082,.00124,.00155)/Math.max(1,camera.position.y/345);
    tint(fill.color,0xebf6ff,0xffe6d3,0x8db3ff);
    tint(fill.groundColor,0xb7a58d,0xba9292,0x9b6b97);
    fill.intensity=ramp(1.52,1.58,.51);
    key.position.copy(u.sun.value);key.position.y=Math.max(.08,key.position.y);key.position.setLength(740);
    tint(key.color,0xfff8ed,0xffb161,0x768aff);
    key.intensity=ramp(2.78,4.38,.25);
    const stamp=[n,quality,azimuth,edition].join();
    if(prev!==stamp){renderer.shadowMap.needsUpdate=true;prev=stamp}
    // Păstrăm umbra decorului la redare. Recalculăm doar la schimbarea iluminării sau a decorului.
    key.castShadow=n<.89;
    const {width:w,height:h}=renderer.domElement;
    const bw=Math.ceil(w/4),bh=Math.ceil(h/4);
    const samples=quality==='high'&&renderer.capabilities.maxSamples>=4?4:0;
    if(samples!==image.samples){image.dispose();image.samples=samples}
    image.setSize(w,h);x.setSize(bw,bh);y.setSize(bw,bh);
    renderer.setRenderTarget(image);
    renderer.render(scene,camera);
    quad.material=blur;
    uniforms.src.value=image.texture;
    uniforms.selectBright.value=true;uniforms.stepUV.value.set(1.38/bw,0);
    renderer.setRenderTarget(x);renderer.render(post,ortho);
    uniforms.src.value=x.texture;
    uniforms.selectBright.value=false;uniforms.stepUV.value.set(0,1.38/bh);
    renderer.setRenderTarget(y);renderer.render(post,ortho);
    quad.material=composite;
    uniforms.src.value=image.texture;
    uniforms.power.value=ramp(.12,.32,.6);
    uniforms.exposure.value=ramp(.83,.88,1.03)*exposure;
    uniforms.pixel.value.set(.65/w,.65/h);
    uniforms.planes.value.set(camera.near,camera.far);
    uniforms.lens.value.set(1/camera.projectionMatrix.elements[0],1/camera.projectionMatrix.elements[5]);
    uniforms.sunInCamera.value.copy(u.sun.value).transformDirection(camera.matrixWorldInverse);
    uniforms.gradeStrength.value=grade?T.MathUtils.smoothstep(n,.25,.45)*(1-T.MathUtils.smoothstep(n,.45,.69)):0;
    uniforms.contact.value=quality==='high';
    renderer.setRenderTarget(null);renderer.render(post,ortho);
  }
  return draw;
}
