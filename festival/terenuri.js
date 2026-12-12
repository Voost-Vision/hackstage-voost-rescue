import {flood} from './fotometrie.js';
import * as T from 'three';
import {Batch,mesh,tau} from './sectors/edge/geometry.js';
import masuri from './analiza/masuratori.json' with {type:'json'};

// Coordonate locale în reperul de calcul al survolului. Originea este colțul
// din dreapta al primului perete portocaliu. Punctele apar și în modul de control.
export const gap=masuri.gap, wall=masuri.wall, fence=masuri.fence;
export const corners=[
  [0,0,0],[gap,0,0],[gap+10,0,0],[-10,0,20],
  [0,wall,0],[gap+10,wall,0],[-10,fence,20],[-5,0,3.05],[gap+5,0,3.05]
];
const steel=0x18202d,white=0xf5f2e5,yellow=0xffcb28;
const sides=[-1,1];
function sidesOfPadel(b,park,lit,lines,net,glass,benches) {
  park.floor(0xffcf19,1.42,-.017,10,26.8,23.4);
  for(const x of [-5,5+gap]){
    const left=x-5,right=x+5;
    b.floor(0x0b70a4,x,-.011,10,10.07,20.06);
    for(const z of [3.05,16.95])lines.floor(white,x,0,z,10,.05);
    lines.floor(white,x,0,10,.05,14.2);
    // Fileul e mai jos în mijloc. Benzile urmăresc segmentul înclinat.
    for(const s of sides){
      const edge=x+s*5;
      net.face(0x192f48,[x,.025,10],[edge,.025,10],[edge,.92,10],[x,.88,10],50,9);
      lines.beam(white,[x,.88,10],[edge,.92,10],.024,5);
      b.box(steel,edge,.49,10,.1,.98,.12);
      for(const z of [0,20]){
        const end=z===20?fence:3.88;
        b.box(steel,x,end,z,10.1,.07,.07);
        if(s===1){
          glass.face(0xb9d6dd,[left,0,z],[right,0,z],[right,3,z],[left,3,z]);
          net.face(steel,[left,3,z],[right,3,z],[right,end,z],[left,end,z],80,7);
          for(let k=1;k<5;k++)b.box(steel,left+2*k,1.52,z,.028,3.04,.054);
          const dz=z===0?-.065:20.065;
          for(let j=0;j<20;j++){
            const start=left+j*.5,shade=[0xf2eee3,0x296aca,0xffbb33,0xe83963,0xe1e7ed][(j*j+3*j+Math.floor(j/3))%5];
            const base=z===20?fence-.9:wall;
            park.box(white,start+.25,base+.43,dz,.501,.86,.036);
            park.face(shade,[start,base,dz+(z?-.024:.024)],[start+.49,base,dz+(z?-.024:.024)],
               [start+.49,base+.85,dz+(z?-.024:.024)]);
          }
        }
      }
      for(let j=0;j<=10;j++){
        const z=2*j,h=j<2||j>8?3.88:3.16;
        b.box(steel,edge,h*.5,z,.072,h,.072);
        if(j===10)continue;
        if(j!==4&&j!==5){
          const high=j<2||j>7, base=high?2.97:0, top=high?3.86:3.13;
          const segment=(batch,y1,y2,u,v)=>batch.face(0x8ba9b5,[edge,y1,z],[edge,y1,z+2],
              [edge,y2,z+2],[edge,y2,z],u,v);
          if(high)segment(glass,0,base,1,1);
          segment(net,base,top,20,Math.round((top-base)*10));
          b.box(steel,edge,top,z+1,.062,.07,2.1);
        }else b.box(steel,edge,3.14,z+1,.062,.085,2.1);
      }
      // Panoul grafic pe laterala dinspre baschet și întoarcerea fileului.
      if(x>0 && s===1){
        park.box(0x144078,edge-.051,1.56,5.15,.064,3.12,2.24);
        for(let i=0;i<8;i++){
          const a=4.05+.26*i;
          park.box(i%2?0x3e84ba:0xe9bb37,edge-.089,2.62,a,.024,.33,.2);
          park.box(white,edge-.089,.13+.04*i*i,6.18-i*.07,.024,.12+.04*i,.076);
        }
      }
      for(const z of [4,16]){
        b.box(steel,edge,3.04,z,.121,6.08,.121);
        b.box(steel,edge,6.1,z,.23,.26,1.16);
        lit.box(0xdff4ff,edge-s*.14,6.04,z,.13,.19,1.12);
      }
    }
    park.box(0xf89122,x,wall/2,-.038,10,wall,.065);
    // Forme geometrice originale pe fața dinspre joc.
    for(let i=0;i<20;i++){
      const pt=(j,r)=>[x-2.98+r*Math.cos(j*tau/24),1.89+r*Math.sin(j*tau/24),.036];
      park.face(0xffaa0e,pt(i,.94),pt(i+1,.94),pt(i+1,1.47),pt(i,1.47));
    }
    for(let i=0;i<8;i++){
      const px=x-.32+i*.53,h=.18+.5*(.5+.5*Math.sin(i*.89));
      park.box(0x222033,px,1.76,.04,.32,h,.018);
      park.box(0x643a28,px,.99,.04,.409,.066,.029);
    }
    for(let i=0;i<3;i++)park.beam(0xe37920,[x-4.9+i*.51,.07,-.002],[x-3.1+i*.51,wall-.02,-.002],.16,6);
  }
  for(const z of [5.1,14.8]){
    benches.box(0x293848,gap*.39,.48,z,.59,.12,3);
    benches.box(steel,gap*.39+.27,.73,z,.078,.52,3);
    for(const s of sides)benches.box(steel,gap*.39,.24,z+s*1.17,.54,.48,.085);
  }
}
function basketball(b,park,lit,lines,net){
  // Latura lungă urmărește frontul magazinelor, perpendicular pe fileurile laterale.
  const x=30.2;
  b.floor(0x2b7090,x,-.023,10,29.9,19.5);
  b.floor(0x2960a1,x,-.016,10,28,15);
  for(const s of sides){
    park.floor(s>0?0xe3669b:0x171d24,x+s*7,-.01,10,14,15);
    park.floor(0x2a97c4,x+s*9.51,-.008,10,1,15);
    park.floor(0x61bbd1,x+s*11.11,-.006,10,5.72,4.91);
    lines.floor(white,x,.008,10+s*7.5,28,.08);
    lines.floor(white,x+s*14,.008,10,.08,15);
    b.box(steel,x+s*14.75,1.7,10,.22,3.4,.22);
    b.box(steel,x+s*13.7,3.34,10,2.31,.16,.17);
    b.box(white,x+s*12.77,3.46,10,.092,1.12,1.85);
    for(const a of sides){
      b.box(steel,x+s*12.7,3.28+a*.21,10,.043,.05,.6);
      b.box(steel,x+s*12.7,3.28,10+a*.28,.043,.45,.05);
    }
    for(let i=0;i<24;i++){
      const pt=(j,y,r)=>[x+s*12.43+Math.cos(j*tau/24)*r,y,10+Math.sin(j*tau/24)*r];
      b.beam(0xff5523,pt(i,3.05,.23),pt(i+1,3.05,.23),.022,5);
      if(i%2===0)b.beam(white,pt(i,3.04,.23),pt(i+2,2.66,.14),.011);
      const arc=j=>[x+8.23*s+1.78*Math.cos(j*tau/24),.018,10+1.78*Math.sin(j*tau/24)];
      lines.beam(white,arc(i),arc(i+1),.027,4);
    }
    for(let j=0;j<=10;j++){
      const px=x-15+j*3,pz=10+s*9.75;
      b.box(yellow,px,1.81,pz,.085,3.62,.085);
      if(j===2||j===8){
        b.box(steel,px,3.4,pz,.155,6.8,.155);
        lit.box(0xfff0cc,px,6.78,pz,.89,.24,.63);
      }
    }
    for(const y of [.12,3.61]){
      b.box(yellow,x,y,10+s*9.75,30,.072,.077);
      b.box(yellow,x+s*15,y,10,.077,.072,19.5);
    }
    net.face(steel,[x-15,.1,10+s*9.75],[x+15,.1,10+s*9.75],[x+15,3.6,10+s*9.75],[x-15,3.6,10+s*9.75],160,20);
    net.face(steel,[x+s*15,.1,.25],[x+s*15,.1,19.75],[x+s*15,3.6,19.75],[x+s*15,3.6,.25],105,20);
  }
  lines.floor(white,x,.013,10,.074,15);
  // Motiv radial original, inspirat de contrastul celor două jumătăți filmate.
  for(let i=0;i<48;i++){
    const p=(n,r,h)=>[x+r*Math.cos(n*tau/48),h,10+r*Math.sin(n*tau/48)];
    lines.beam(white,p(i,1.81,.023),p(i+1,1.81,.023),.027);
    if(!(i%2))park.face(i>=12&&i<36?0x58bee6:0x29354b,p(i,1.84,.002),p(i+1,4.2,.002),p(i+2,1.84,.002));
  }
}

// Volumele vizibile la marginile terenurilor. Funcția fiecărui spațiu rămâne
// necunoscută. Sunt fațade de decor, fără o nouă numerotare comercială.
function kiosks(park,lit,benches) {
  function block(x,z,w,d,h,color,back,pergola,open=false){
    const s=back?-1:1;
    const front=z+s*d/2;
    if(open){
      for(const k of sides){
        park.box(steel,x+k*(w/2-.083),h/2,z,.17,h,d);
        park.box(steel,x,2.95,z+k*(d/2-.081),w,.21,.17);
        park.box(steel,x,h-.14,z+k*(d/2-.081),w,.24,.17);
        park.box(0x8c7761,x,1.06,z+k*(d/2-.41),w-.2,1.06,.78);
        benches.box(0xb18862,x,1.64,z+k*(d/2-.41),w-.2,.11,.93);
      }
      park.box(0x202c34,x,3.09,z,w,.16,d);
      park.box(0x293340,x,h,z,w,.24,d);
      for(let j=0;j<20;j++){
        const px=x-w*.49+j*w*.051;
        park.box(0x151f2b,px,3.63,z+d*.492,.053,1.09,.061);
        if(j%4===0){
          lit.box(0xffbb60,px,5.67,z+1,.22,.11,.22);
          lit.box(0xffdda1,px,2.77,z-1,.16,.12,.17);
        }
        for(const k of sides)park.box(0x152939,px,h+.14,z+k*d*.32,.094,.132,d*.34);
      }
      park.box(0x1c2834,x,4.16,z+d*.492,w,.072,.062);
      return;
    }
    park.box(color,x,1.56,z,w,3.12,d);
    park.box(0x1d2b37,x,1.67,front+s*.05,w-.43,2.52,.11);
    for(let i=0;i<5;i++){
      const u=x+w*(i/4-.5);
      park.box(steel,u,1.58,front+s*.14,.12,3.16,.11);
      if(i<4)park.box(i%2?0x344451:0x293f4f,u+w/8,1.62,front+s*.124,w/4-.1,2.41,.03);
    }
    park.box(color,x,1.06,front+s*.41,w-.43,1.12,.76);
    benches.box(0xc49366,x,1.64,front+s*.44,w-.24,.11,.91);
    lit.box(0xffcd86,x,2.92,front+s*.25,w-.3,.1,.25);
    for(const a of sides){
      for(const b of sides)park.box(color,x+a*(w*.5-.083),h/2,z+b*(d*.5-.084),.17,h,.17);
      park.box(color,x,h-.14,z+a*(d*.5-.1),w,.28,.2);
      park.box(color,x+a*(w*.5-.09),h-.14,z,.18,.28,d);
    }
    if(!pergola){
      park.box(color,x,(h+3.1)/2,z-s*(d/2-.07),w-.2,h-3.1,.14);
      for(let j=0;j<w*3;j++)park.box(color,x-w*.5+j/3,4.55,z-s*d*.5,.076,2.84,.079);
      park.box(color,x,h-.15,front,w,.3,.085);
    }else{
      // Terasă vitrată, două copertine cu gol pe centru și mobilier.
      const rail=front-.1*s;
      park.box(color,x,3.8,rail,w,1.31,.2);
      park.box(0x80766b,x,3.13,z,w,.16,d);
      park.box(0x38333e,x,4.62,z-s*d*.5,w,2.62,.12);
      for(let j=0;j<9;j++){
        const u=x-w*.5+(w-.12)*j/8+.06;
        park.box(steel,u,4.99,rail,.063,1.26,.072);
        if(j<8)park.box(steel,u+w/16,5.64,rail+.035*s,w/8,.051,.056);
        if(j<8){
          const c=u+w/16;
          benches.box(0x544445,c,3.89,z+s*.82,w/10,.093,.88);
          for(const k of sides)benches.box(0x2c363d,c+k*.5,3.49,z+s*.82,.061,.79,.57);
        }
      }
      park.box(color,x,h-.1,front,w,.29,.12);
      for(const k of sides)park.box(color,x,h-.12,z+k*d*.146,w,.19,.14);
      for(const k of sides)park.box(color,x+k*(w/2-.44),1.6,front+s*.24,.81,3.2,.54);
      for(let i=0;i<13;i++){
        const px=x-.42*w+i*w*.07;
        park.box([0x92401d,0xc0ad68,0x468753,0x46465a][i%4],px,1.87,front+s*.46,.103,.38,.103);
        park.box(0xc9bbab,px,2.08,front+s*.46,.052,.11,.056);
      }
      for(const k of sides){
        const px=x+k*w*.37;
        park.box(steel,px,2.45,front+s*.29,w*.18,.81,.068);
        for(let l=0;l<5;l++)lit.box(0xffd084,px,2.18+.123*l,front+s*.333,w*(l===4?.13:.09),.025,.016);
      }
    }
    for(let j=0;j<w*2;j++){
      if(pergola)for(const k of sides)park.box(color,x-w*.5+.15+j*.5,h,z+k*d*.32,.094,.132,d*.34);
      else park.box(0xb3b6af,x-w*.5+j*.5,h,z,.129,.15,d);
    }
    lit.box(0xffdf98,x,3.14,front+s*.068,w-.09,.06,.12);
  }
  for(const [i,tone] of [0x73c2be,0x29303c,0x29303c,0x77bcb8,0xde8b91].entries()){
    block(-6.48+i*6.05,-5.56,5.99,6.6,6.14,tone,true,false,i===1||i===2);
  }
  for(const x of [26.9,39.7])block(x,-5.46,6.1,5.72,5.74,0xcf7a8a,true,true);
  for(const [x,w,c] of [[-3.52,12.36,0xa2002b],[9.62,13.4,0x9e3529],[23.69,13.4,0x1c252b],[38.36,6.45,0x1e222b]]){
    const h=x<0?6.54:x<16?5.82:5.74;
    block(x,x<0?30.9:30.1,w,x<0?7.2:6.24,h,c,false,true);
    if(x>0&&x<16){
      park.box(0xc79f6a,x,h,33.29,w,.76,.35);
      for(const k of sides)park.box(0xd0a367,x+k*(w/2-.18),h,30.2,.39,.66,6.25);
    }
    for(const i of [-2,0,2]) {
      const px=x+i*1.52;
      benches.beam(steel,[px,.05,37.25],[px,.94,37.25],.087,6);
      benches.beam(white,[px,.94,37.25],[px,1.04,37.25],.49,10,.49,true);
      benches.beam(c,[px,.04,37.2],[px,.4,37.2],.27,8,.27,true);
    }
  }
  // Estradă acoperită între fileuri, chenar bleu și bancă.
  for(const s of sides)for(const d of sides)park.box(0x142444,14.01+.8*s,1.42,9.3+d*2.03,.095,2.84,.095);
  park.box(0x1b2c47,14.75,1.4,9.3,.12,2.8,4.11);
  for(const d of sides)park.box(0x173659,14.01,.54,9.3+1.6*d,1.65,1.08,.72);
  park.box(0x192a3c,13.07,1.99,8.53,.145,1.12,1.64);
  lit.box(0x38f5ff,12.99,1.98,8.53,.02,.99,1.51);
  lit.box(0x3e97ff,14.01,2.66,9.3,1.95,.11,4.41);
  park.box(white,14.01,2.91,9.3,1.98,.33,4.52);
}
export function sport(root,m,edit) {
  const under=new T.Group(),group=new T.Group(),plane=new T.Group();
  root.add(under);under.add(group);group.add(plane);
  group.position.set(-35.6,0,-73.2);edit('Padel și baschet',group);
  plane.name='Grila survolului';
  plane.position.fromArray(masuri.offset).sub(group.position);
  plane.rotation.y=Math.PI;
  const b=new Batch(),lit=new Batch(),lines=new Batch(),net=new Batch(),park=new Batch(),glass=new Batch(),benches=new Batch();
  b.box(0x69767b,16.9,-.055,10,57.6,.044,24);
  sidesOfPadel(b,park,lit,lines,net,glass,benches);
  basketball(b,park,lit,lines,net);
  const shopLight=new Batch();
  kiosks(park,shopLight,benches);
  const pixels=new Uint8Array(32*32*4).fill(255);
  for(let i=0;i<1024;i++)if(i%32>2&&i>95)pixels[4*i+3]=0;
  const grid=new T.DataTexture(pixels,32,32);
  grid.wrapS=grid.wrapT=T.RepeatWrapping;
  grid.generateMipmaps=true;grid.magFilter=T.LinearFilter;grid.minFilter=T.LinearMipmapLinearFilter;grid.needsUpdate=true;
  const wire=new T.MeshBasicMaterial({map:grid,vertexColors:true,transparent:true,opacity:.81,side:T.DoubleSide,depthWrite:false});
  const lamps=flood(m.solid,m.lit);
  mesh(plane,'Padel și baschet · structuri',b,lamps.material).castShadow=true;
  mesh(plane,'Fileuri',net,wire);
  mesh(plane,'Marcaje',lines,lamps.material);
  mesh(plane,'Reflectoare',lit,lamps.emit);
  const trim=mesh(plane,'Firme luminoase',shopLight,m.lit);
  const seasonal=mesh(plane,'Culori și împrejmuire de vară',park,lamps.material);
  seasonal.castShadow=true;
  const furniture=mesh(plane,'Mobilier la marginea terenurilor',benches,m.solid);
  const panes=new T.MeshStandardMaterial({side:T.DoubleSide,transparent:true,opacity:.185,depthWrite:false,vertexColors:true,roughness:.17});
  mesh(plane,'Panouri vitrate',glass,panes);
  return state=>{
    lamps.update(state);
    under.visible=!state.prop;
    trim.visible=seasonal.visible=furniture.visible=state.edition==='park';
  };
}
