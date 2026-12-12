import {gardens} from './gradini.js';
import * as T from 'three';
import {Batch,mesh,repeat,pose,tau} from './sectors/edge/geometry.js';
import repere from './analiza/repere.json' with {type:'json'};
import survey from './analiza/masuratori.json' with {type:'json'};

function noise(seed){
  return ()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
}
function surface(n,paint){
  const rgb=new Uint8ClampedArray(n*n*4);
  const rng=noise(1345);
  for(let y=0;y<n;y++)for(let x=0;x<n;x++)rgb.set(paint(x,y,rng),4*(x+y*n));
  const map=new T.DataTexture(new Uint8Array(rgb.buffer),n,n);
  map.wrapS=map.wrapT=T.RepeatWrapping;
  map.generateMipmaps=true;map.anisotropy=4;
  map.magFilter=T.LinearFilter;map.minFilter=T.LinearMipmapLinearFilter;map.needsUpdate=true;
  return map;
}

// Fiecare frunză aparține unei ramuri, cu nervură și margine neregulată.
// Decupajul este testat la adâncime pentru a lăsa umbre și ferestre în coroană.
function foliage(){
  const n=128,rng=noise(3451),sample=new Uint8Array(n*n*4);
  function stroke(x,y,dx,dy,w,d,tone){
    const len=Math.hypot(dx,dy),c=dx/len,s=dy/len;
    for(let i=0;i<Math.ceil(len+w+1);i++){
      const chord=w*(d?Math.pow(Math.sin(Math.PI*Math.min(1,i/len)),.71):1);
      for(let j=-Math.floor(chord);j<=chord;j++){
        const X=Math.round(x+c*i-s*j),Y=Math.round(y+s*i+c*j);
        if(X<0||Y<0||X>=n||Y>=n)continue;
        const k=d?Math.min(1,.75+(.2*j/chord||0)+(j===0?.12:0)):.7;
        sample.set([tone*k,tone*k,tone*k,255],4*(X+Y*n));
      }
    }
  }
  for(let i=0;i<12;i++){
    const side=i%2?1:-1,y=5+i*7.6,dx=side*(15+25*Math.sin(i*.27)),dy=22+rng()*14;
    stroke(64,y,dx,dy,1,false,153);
    for(let j=0;j<21;j++){
      const t=rng(),k=j%2?1:-1;
      const x=64+dx*t,z=y+dy*t;
      stroke(x,z,side*(3+rng()*10)+k*6,7+rng()*10-k*6,3+rng()*4,true,148+rng()*106);
    }
  }
  stroke(64,0,1,118,1,false,140);
  const map=new T.DataTexture(sample,n,n);
  map.magFilter=T.LinearFilter;map.minFilter=T.LinearMipmapLinearFilter;map.generateMipmaps=true;map.needsUpdate=true;
  return new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide,map,alphaTest:.53,emissive:0x151f0b,emissiveMap:map});
}
export function lineTrees(parent,m,places){
  const b=new Batch(),leaves=new Batch(),rng=noise(977);
  b.beam(0x5b4636,[0,.24,0],[.04,3.8,.06],.113,7,.056);
  b.beam(0x745741,[.04,3.8,.06],[0,5.49,0],.058,5,.014);
  for(let i=0;i<15;i++){
    const angle=i*2.39996,dx=Math.sin(angle),dz=Math.cos(angle);
    const r=(.93+rng()*.92)*(1-i*.046);
    const y=1.96+i*.197+.35*rng();
    const p=(u,v,w)=>[dx*u+dz*w,y+v,dz*u-dx*w];
    b.beam(0x735844,p(0,0,0),p(r,.97,0),.044,4,.015);
    for(let j=0;j<3;j++){
      const a=angle+j*.86-.86,dy=.73+.36*rng(),size=.44+.34*rng();
      const f=sign=>[Math.sin(a)*r+Math.cos(a)*size*sign,y+dy+.77,Math.cos(a)*r-Math.sin(a)*size*sign];
      const tone=new T.Color([0x679130,0x557918,0x718c36,0x88a64d,0x58751e][i%5]).multiplyScalar(1.37+i*.056);
      const dark=tone.clone().multiplyScalar(.72);
      leaves.face([dark,dark,tone,tone],p(r*.22,.12,-size*.72),p(r*.22,.12,size*.72),f(1),f(-1));
    }
  }
  repeat(parent,'Trunchiuri și ramificații',b,m.solid,places).castShadow=true;
  repeat(parent,'Frunziș perforat',leaves,foliage(),places).castShadow=true;
}

function asphalt(parent){
  const slab=new Batch();
  const map=surface(256,(x,y,rng)=>{
    const a=tau*x/256,b=tau*y/256;
    const seam=x%128===0||y%128===0;
    const grain=(rng()+rng()-.92)*49;
    const k=199+grain+7*Math.cos(a*2+b)+6*Math.sin(a-b)*Math.cos(3*b)+7*Math.sin(a*7+b*4)
      +(rng()<.023?-55:0)-(seam?15:0);
    return [k,k,k,255];
  });
  const mat=new T.MeshStandardMaterial({map,vertexColors:true,roughness:.56});
  // Axele urmează bazele umbrarelor observate și evită suprafețele scenelor.
  const strip=new Batch();
  for(const [x1,x2,z1,z2,c] of [
    [-65,162,-121,-95,0x939fae],[-65,1,-95,-49,0xbbb7ad],
    [1,37,-95,-93,0xbbb7ad],[50,157,-95,-93,0xbbb7ad],
    [-65,1,-49,-36,0xb7b2ac]
  ])slab.floor(c,(x1+x2)/2,.031,(z1+z2)/2,x2-x1,z2-z1,9.7);
  for(const z of [-119.5,-117.8,-101.48,-97.6]){
    slab.floor(0x6c6d6f,48.5,.034,z,226,.088,1);
    for(let i=0;i<14;i++){
      const x=-59+16*i;
      slab.floor(0x53504d,x,.035,z,1.31,.27,1);
      for(let j=0;j<9;j++)slab.floor(0x888684,x+.14*(j-4),.036,z,.046,.262);
    }
  }
  mesh(parent,'Pavaj mineral și rigole',slab,mat);
  // Piața de la cotul promenadei are suprafață minerală în survolul de vară.
  for(const [x,z,w,d] of [[142.5,-64,185,58],[184.5,-19.5,131,31],[175,-94,36,2],[180.5,-108,37,26]]){
    strip.floor(0x85888b,x,.031,z,w,d,9.7);
  }
  strip.floor(0xb4aca6,-44,.031,-32,42,8,9.7);
  return mesh(parent,'Racord la pajiștea parcului',strip,mat);
}

function sails(body,cloth,light,shade,glow,params){
  const [x,h,z]=params.xyz;
  for(const b of [body,cloth,light,shade,glow])b.frame(x,z);
  const p=(i,r,y)=>[r*Math.cos(tau*i/6),y,r*Math.sin(tau*i/6)];
  body.beam(0xedece4,[0,.04,0],[0,h-.19,0],.54,10,.88,true);
  body.beam(0x4a4254,[0,h-.19,0],[0,h+.25,0],.86,12,.87,true);
  body.beam(0x838388,[0,h,0],[0,h+3.46,0],.092,7);
  light.beam(0xf650da,[0,h-.15,0],[0,h+.015,0],.892,12);
  for(let i=0;i<6;i++){
    body.beam(0x977957,p(i,.68,h+.06),p(i,4.23,h+2.35),.076,5,.048);
    body.beam(0xc9a66a,p(i,4.23,h+2.35),p(0,0,h+3.46),.022,4);
    light.beam(0xffcc66,p(i,.85,h+.15),p(i,4.1,h+2.28),.026);
    const top=p(i,3.96,h+2.22),side=p(i+1,3.96,h+2.22),base=p(i+.5,.89,h+.36);
    function at(u,v){
      return top.map((a,j)=>T.MathUtils.lerp(base[j],T.MathUtils.lerp(a,side[j],u),v)
        -(j===1?.44*Math.sin(Math.PI*u)*v+.2*Math.sin(Math.PI*v):0));
    }
    const c=[0xffcf78,0xe8a854,0xffdc92][i%3];
    for(let j=0;j<6;j++){
      const a=j/6,b=(j+1)/6;
      cloth.face(c,base,at(a,.5),at(b,.5));
      cloth.face(c,at(a,.5),at(a,1),at(b,1),at(b,.5));
      body.beam(0xffdf96,at(a,1),at(b,1),.027);
    }
    body.beam(0xa6a7a5,p(i,.72,h),p(i,.8,h+1.18),.036,4);
  }
  shade.floor(0xffffff,0,.051,0,4.39,4.39);
  glow.floor(0xffb354,0,.059,0,13,13);
  for(const b of [body,cloth,light,shade,glow])b.frame();
}

function mirror(body,metal,shade){
  const [u,h,v]=survey.globes.sfera_alba.xyz;
  const [x,z]=[survey.offset[0]-u,survey.offset[2]-v],r=survey.globes.sfera_alba.radius;
  body.beam(0xbbbec2,[x,.04,z],[x,.54,z],2.65,32,2.52,true);
  shade.floor(0xffffff,x,.05,z,10,10);
  const p=(i,j)=>[x+r*Math.cos(i*tau/32)*Math.cos(j*tau/32),h+.08+r*Math.sin(j*tau/32),z+r*Math.sin(i*tau/32)*Math.cos(j*tau/32)];
  for(let i=0;i<32;i++)for(let j=-7;j<8;j++){
    const c=j<0?[0x615e60,0x9b947e,0x737076][(i+8)%3]:j>2?0xb7d2ef:[0xe2d6c9,0xc8d7e3,0xe4b6ca,0xd1ddb6][(i+1)%4];
    if(j===7)metal.face(c,p(i,j),p(i,j+1),p(i+1,j));
    else metal.face(c,p(i,j),p(i,j+1),p(i+1,j+1),p(i+1,j));
  }
}

export function boulevard(group,m,trees,shade){
  const strip=asphalt(group);
  const b=new Batch(),cloth=new Batch(),lit=new Batch(),pools=new Batch();
  for(const key of ['umbrar_vest','umbrar_centru','umbrar_est'])sails(b,cloth,lit,shade,pools,repere[key]);
  const rng=noise(673);
  function planter(x,z,r=.92){
    const s=.82+.4*rng();
    b.beam(0xd0cdc4,[x,.036,z],[x,.46,z],r,10,r*1.12,true);
    b.beam(0x493629,[x,.46,z],[x,.505,z],r,10,.91*r,true);
    b.beam(0x534743,[x,.12,z],[x,.21,z],r*1.09,10);
    shade.floor(0xffffff,x,.056,z,6,6);
    trees.push(pose(x,0,z,rng()*tau,s*.93,s,s*.93,0xfffacc));
  }
  for(const x of [-59,-46,-34,-22,-9,4,22,32,56,71,99,130,148]){
    const clear=x<4||x>36;
    if(clear)planter(x,-101.75);
    if(clear)for(const s of [-1,1]){
      const dx=x+s*2.72;
      b.box(0x909597,dx,.29,-101.75,2.97,.45,.67);
      for(let i=0;i<4;i++)b.box(0xc29567,dx,.54,-102.01+i*.18,3.05,.062,.157);
      b.box(0x30333a,x+s*4.68,.56,-101.75,.68,1.086,.73);
      b.box(0xe5bd63,x+s*4.68,1.106,-101.75,.69,.08,.75);
      b.box(0x171820,x+s*4.68,1.16,-101.75,.49,.032,.54);
    }
    for(let i=0;i<20;i++){
      const dx=x+(rng()-.5)*8,dz=-117.9+rng()*.7;
      b.beam(0x546629,[dx,.12,dz],[dx,.57+rng()*.56,dz],.34,5,.19,true);
    }
    planter(x,-117.7,.84);
  }
  for(const z of [-84,-78,-72,-66,-60,-54])planter(-5.57,z,.77);
  for(const z of [-89,-66,-49])planter(-64.78,z,.72);
  for(const x of [-53,-39,-23,-8,51,70,94,110,134,157]){
    const z=-99.52;
    b.beam(0xa4a8ad,[x,.05,z],[x,6.65,z],.086,7,.054);
    b.beam(0xc2c0bc,[x,6.63,z],[x,6.74,z-2.6],.049,6);
    b.box(0x757675,x,6.73,z-2.41,.38,.16,1.23);
    lit.box(0xfff0cc,x,6.64,z-2.41,.37,.043,1.17);
    pools.floor(0xffb753,x,.052,z-2.6,13,14);
  }
  mesh(group,'Mobilierul și grădinile bulevardului',b,m.solid).castShadow=true;
  mesh(group,'Pânze triunghiulare tensionate',cloth,m.leaf).castShadow=true;
  mesh(group,'Linia de lumină a bulevardului',lit,m.lit);
  mesh(group,'Lumina sub pânze',pools,m.glow);
  const field=new T.Group();group.add(field);
  gardens(field,m,foliage,lineTrees);
  // Pajiște sintetică. Doar caracterul deschis este susținut de survol.
  const fieldMat=new T.MeshLambertMaterial({map:surface(256,(x,y,rand)=>{
    const a=tau*x/256,b=tau*y/256;
    const k=183+37*rand()+17*Math.cos(2*b+Math.sin(a))+13*Math.sin(a+b)+10*Math.sin(3*b+4*a)
      +6*Math.cos(25*a+Math.sin(b));
    return [k,k,k,255];
  })});
  fieldMat.color.set(0xb6b46d);
  const north=new T.Mesh(new T.PlaneGeometry(410,142),fieldMat);
  north.name='Terenul nordic de vară';
  north.rotation.x=-Math.PI*.5;north.position.set(-12,.024,-298);
  north.geometry.attributes.uv.array.forEach((v,i)=>north.geometry.attributes.uv.array[i]=v*(i%2?2.45:7));
  north.receiveShadow=true;field.add(north);
  const stand=new Batch(),mirrorMetal=new Batch(),contact=new Batch(),outline=new Batch();
  mirror(stand,mirrorMetal,contact);
  // Pe peluză se vede un pavilion pătrat deschis cu două porți și panouri colorate.
  const [wx,wy,wz]=repere.front_peluza.xyz;
  for(const mat of [stand,contact,outline])mat.frame(wx,wz);
  stand.floor(0x599570,-8,.083,-7.7,16,15.4);
  for(let j=0;j<4;j++){
    for(const mat of [stand,outline])mat.frame(wx-8,wz-7.7,j*Math.PI/2);
    const d=j%2?8:7.7;
    for(const s of [-1,1]){
      stand.box(0xa01227,s*(d-.72),1.98,d,1.55,3.92,.59);
      stand.box(0x9f1737,s*(d-2),.56,d,3.65,1.1,.38);
      for(let i=0;i<4;i++)stand.box([0x8ccfc6,0xfab147,0x39847a,0x1d3b44][i],s*(2.27+i*1.27),wy-.63,d-.37,1.25,1.26,.094);
    }
    stand.box(0xb71839,0,wy-.74,d,16,1.47,.53);
    outline.box(0xff9a5c,0,wy-1.42,d+.29,15.94,.058,.06);
  }
  // Ramă de aluminiu și acoperiș alb în spațiul dintre pavilion și roată.
  stand.frame();contact.frame();
  for(const [x,z,w,h] of [[-80,-50.5,5,4.14],[-93,-52,8.52,5.31],[-105,-55,8,4.45]]){
    const tone=x===-80?0xf9f4ed:0x2a2527;
    for(const s of [-1,1])for(const a of [-1,1])stand.box(tone,x+s*w/2,h/2,z+a*2.58,.22,h,.22);
    stand.box(tone,x,h,z,w+.32,.37,5.48);
    stand.box(0x253241,x,1.2,z,w,.16,4.99);
    for(let i=0;i<8;i++)stand.box(0x363739,x-w/2+w*i/8,h+.26,z,.11,.14,5.43);
    contact.floor(0xffffff,x,.057,z,1.8*w,9);
  }
  mesh(field,'Pavilioane deschise pe peluză',stand,m.solid).castShadow=true;
  mesh(field,'Sferă fațetată',mirrorMetal,m.paint);
  mesh(field,'Contururi sub cornișe',outline,m.lit);
  mesh(field,'Umbrele pavilioanelor',contact,m.shade);
  return state=>strip.visible=field.visible=state.edition==='park';
}
