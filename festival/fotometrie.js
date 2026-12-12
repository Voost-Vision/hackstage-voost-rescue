import * as T from 'three';
import model from './analiza/nocturna.json' with {type:'json'};
import survey from './analiza/masuratori.json' with {type:'json'};

export const peTeren=model.cameras[252].shot, dinAer=model.cameras[321].shot;
const [cross,along,exponent,back,indirect]=model.parameters;
const gap=survey.gap;
const emitters=[];
function add(x,z,h,u,v,power,n){
  const k=1/Math.hypot(u,v,h);
  emitters.push({x,z,h,ax:u*k,az:v*k,ay:h*k,power,n});
}
for(const s of [-1,1])for(const a of [-1,1]){
  for(const cx of [-5,5+gap])add(cx+s*5,10+a*6,6.04,-s*cross,-a*along,a===1?back:1,exponent);
  // Patru surse scenografice distincte pentru baschet. Separarea la gard
  // păstrează fix modelul ajustat pe cele două suprafețe albastre.
  add(30.2+s*9,.25+(a+1)*9.75,6.78,-s*4,-a*6,1.48,2.4);
}
export function irradiance(u,v){
  let sum=indirect;
  for(const e of emitters){
    if((e.x<15)!==(u<15))continue;
    const dx=u-e.x,dz=v-e.z;
    const r=1/Math.hypot(dx,dz,e.h);
    const cos=Math.max(0,(dx*e.ax+dz*e.az+e.h*e.ay)*r);
    sum+=e.power*cos**e.n*(e.h*r)**3;
  }
  return sum/model.normalization;
}
export function reflectors(night=0,lamps=1){
  return T.MathUtils.smoothstep(night,.28,.69)*lamps;
}

// Tabel local la 25 cm. Se interpolează direct pe GPU, inclusiv după
// mutarea și rotirea terenurilor. O singură citire per fragment, fără 12 umbre.
function lookup(){
  const w=241,h=97,a=new Uint8Array(w*h);
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    a[x+w*y]=Math.min(255,Math.round(irradiance(x*.25-13,y*.25-2)*128));
  }
  const map=new T.DataTexture(a,w,h,T.RedFormat);
  map.magFilter=map.minFilter=T.LinearFilter;map.needsUpdate=true;
  return map;
}

export function flood(surface,lit){
  const material=surface.clone(), emit=lit.clone();
  const level={value:0}, profile={value:lookup()};
  material.customProgramCacheKey=()=> 'padel-lumina-v1';
  material.onBeforeCompile=shader=>{
    shader.uniforms.uPower=level;
    shader.uniforms.uField=profile;
    const varying='varying vec3 vCourt;\n';
    shader.vertexShader=varying+shader.vertexShader.replace('#include <begin_vertex>',
        '#include <begin_vertex>\nvCourt=position;');
    shader.fragmentShader=varying+'uniform sampler2D uField; uniform float uPower;\n'+shader.fragmentShader
      .replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
      vec2 uvCourt=(4.*(vCourt.xz+vec2(13.,2.))+.5)/vec2(241.,97.);
      float height=clamp(vCourt.y*.8,0.,1.);
      float e=texture2D(uField,uvCourt).r*(255./128.);
      float margin=max(max(-vCourt.x-11.,vCourt.x-45.),abs(vCourt.z-10.)-11.);
      float perimeter=1.-smoothstep(.0,6.,margin);
      float sideLight=mix(e,.68+e*.49,height);
      float scale=mix(.052,sideLight,perimeter);
      float pad=(1.-step(13.,vCourt.x))*step(-10.1,vCourt.x);
      float netDistance=abs(vCourt.z-10.);
      float net=1.-smoothstep(.0,.09,netDistance);
      float penumbra=1.-smoothstep(.12,1.23,netDistance);
      float rimDistance=min(min(abs(vCourt.x+10.),abs(vCourt.x)),min(abs(vCourt.x-2.9192),abs(vCourt.x-12.9192)));
      float border=1.-smoothstep(.0,.39,rimDistance);
      scale*=1.-(1.-height)*pad*(.16*penumbra+.21*net+.23*border);
      float wall=1.-smoothstep(.1,1.62,abs(vCourt.z));
      scale*=mix(1.,.94+.08*cos((vCourt.x-2.92)*.54)+.08*vCourt.y,wall*height);
      float grain=fract(52.982*fract(dot(vCourt.xz,vec2(11.376,29.28))));
      float stripe=1.+.018*cos(vCourt.x*3.14159);
      float surfaceGain=mix((.947+.1*grain)*stripe,1.,height);
      totalEmissiveRadiance+=diffuseColor.rgb*scale*surfaceGain*uPower*vec3(.76,.737,.682);`);
  };
  return {material,emit,update:({night,lamps})=>{
    level.value=reflectors(night,lamps);
    emit.color.setScalar(.35+level.value*6.4);
  }};
}

// Legendă și scară fixe pentru comparație între reglaje. Grila de citire este
// a acelorași două terenuri. Procentul 100 desemnează mediana de la reglaj.
export function lightMeter(canvas,legend){
  const ctx=canvas.getContext('2d'), w=canvas.width=280,h=canvas.height=244;
  const raster=ctx.createImageData(w,h),base=new Float32Array(w*h);
  for(let j=0;j<h;j++)for(let i=0;i<w;i++){
    const u=i/12-10.2,v=j/12-.16;
    if(v>=0&&v<=20&&((u>=-10&&u<=0)||(u>=gap&&u<=gap+10)))
      base[j*w+i]=irradiance(u,v);
  }
  let previous=-1;
  return state=>{
    const power=reflectors(state.night,state.lamps);
    if(power===previous)return;
    previous=power;
    let low=Infinity,high=0;
    for(let i=0;i<base.length;i++){
      const e=base[i]*power, a=Math.min(1,e*.91);
      if(base[i]){low=Math.min(low,e);high=Math.max(high,e)}
      raster.data.set([11+235*a**2.5,23+194*a,40+121*Math.sin(a*Math.PI),255],4*i);
    }
    ctx.putImageData(raster,0,0);
    ctx.strokeStyle='#edfaff9a';ctx.lineWidth=1;
    for(const x of [2.4,122.4+gap*12]){
      ctx.strokeRect(x,2,120,240);
      ctx.strokeRect(x,38.6,120,166.8);
      ctx.beginPath();ctx.moveTo(x,122);ctx.lineTo(x+120,122);
      ctx.moveTo(x+60,38.6);ctx.lineTo(x+60,205.4);ctx.stroke();
      for(const b of [x,x+120])for(const y of [50,194]){
        ctx.fillStyle=power?'#fff5b4':'#7e94ac';ctx.fillRect(b-2,y-2,4,4);
      }
    }
    legend.textContent=power?Math.round(low*100)+' – '+Math.round(high*100)+' % · putere relativă':'Proiectoare stinse';
  };
}
