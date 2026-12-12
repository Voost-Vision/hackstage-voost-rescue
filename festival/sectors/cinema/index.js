import * as T from 'three';
import {Batch,mesh} from '../edge/geometry.js';
import {marquee} from './marquee.js';

const width=33, radius=width/.29, top=10.68, base=.06, crown=base+8.16;
const metal=0x202236, shadow=0x111222;

// s este distanța pe arc din centru spre dreapta privitorului. Fața privește spre +X.
function point(s,y,depth=0){
  const a=s/radius;
  return [radius-(radius-depth)*Math.cos(a),y,-(radius-depth)*Math.sin(a)];
}

function structure(frame){
  for(let i=0;i<24;i++){
    const a=width*(i/24-.5), b=width*((i+1)/24-.5);
    const panel=(color,y,z,h,d)=>frame.face(color,
      point(b,y,z),point(a,y,z),point(a,h,d),point(b,h,d));
    panel(i%2?0x35384b:0x303348,.028,-.32,top,-.32);
    panel(0x565573,top,-.32,top,.09);
    panel(shadow,.028,.02,base,.02);
    panel(0x302538,base,.02,base,-.32);
    panel(0x261739,crown,.04,crown,-.04);
    if(i%2===0){
      const c=a+width/12;
      frame.beam(metal,point(a,.03,-.49),point(a,10.6,-.49),.15);
      frame.beam(0x41475e,point(a,.22,-.48),point(c,10.5,-.48),.063);
    }
  }
  frame.beam(metal,point(width/2,.03,-.49),point(width/2,10.6,-.49),.15);
  for(const y of [.24,5.25,10.56]){
    for(let i=0;i<12;i++){
      const s=width*(i/12-.5);
      frame.beam(metal,point(s,y,-.55),point(s+width/12,y,-.55),.09);
    }
  }
}

// O suprafață continuă, cu o creastă sidefată și pliuri de lumină.
function artwork(lit){
  const columns=53; // Axa optică trece printr-o față, între două rosturi.
  const colors=[0x71203c,0xa6324c,0xd96b78,0xffedd9,0xdb5671,0x97234d,
    0xd44e72,0xfba2b0,0xfff9ed,0xbb496d,0x952750,0x8b254e].map(c=>new T.Color(c));
  function column(i){
    const u=i/columns, phase=u*Math.PI*2;
    const crest=.5+.5*Math.cos(phase-3.1);
    const amp=.65+.35*crest;
    return colors.map((color,j)=>{
      const v=j/(colors.length-1);
      const bend=.107*Math.sin(phase*1.6+v*2)+.052*Math.cos(phase*3.1-1.6*v);
      const y=base+(crown-base)*(v+bend*Math.sin(v*Math.PI));
      const gain=amp*(.76+.15*Math.sin(phase*2+v*6));
      return [point((u-.5)*width,y),color.clone().multiplyScalar(gain)];
    });
  }
  let prev=column(0);
  for(let i=1;i<=columns;i++){
    const next=column(i);
    for(let j=0;j<colors.length-1;j++){
      const row=[prev[j],next[j],next[j+1],prev[j+1]];
      lit.face(row.map(p=>p[1]),...row.map(p=>p[0]));
    }
    prev=next;
  }
  // Semilună și orbită oblică, desenate în coordonatele ecranului.
  const orbit=(a,r)=>point(1.7+5.4*r*Math.cos(a),
    4.24+1.25*r*Math.sin(a)+1.62*r*Math.cos(a),.067);
  const moon=(i,inside)=>{
    const a=Math.PI*(i/24-.5);
    return point(1.7+.51*Math.sin(a)-(inside ? .55 : 1.94)*Math.cos(a),
      4.24+1.94*Math.sin(a),.032);
  };
  for(let i=0;i<24;i++){
    const a=moon(i,false),b=moon(i+1,false),c=moon(i+1,true),d=moon(i,true);
    if(i===0)lit.face([0xffdbb6,0xffdbb6,0xf27883],a,b,c);
    else if(i===23)lit.face([0xffdbb6,0xffdbb6,0xf27883],a,b,d);
    else lit.face([0xffdbb6,0xffdbb6,0xf27883,0xf27883],a,b,c,d);
  }
  for(let i=0;i<48;i++){
    const a=2*Math.PI*i/48,b=2*Math.PI*(i+1)/48;
    lit.face(0xffead6,orbit(a,1),orbit(b,1),orbit(b,.965),orbit(a,.965));
  }
}

function ribs(frame,lit){
  for(const side of [-1,1]){
    const p=(s,y,d)=>point(side*(width/2+s),y,d);
    // Profilul întors pe colț lasă între lamele o fantă întunecată.
    const corners=[[0,.08],[.63,.08],[.8,-.09],[.8,-.53],[0,-.53],[0,.08]];
    for(let k=1;k<corners.length;k++){
      const [a,d]=corners[k-1], [b,e]=corners[k];
      frame.face(0x331633,p(a,.04,d),p(b,.04,e),p(b,top,e),p(a,top,d));
      if(k<4)frame.face(metal,p(0,top,-.53),p(a,top,d),p(b,top,e));
    }
    lit.face(0x175fe6,p(0,.1,.1),p(.095,.1,.1),p(.095,top,.1),p(0,top,.1));
    // Profil exterior și retragerea spre casetă, în aceeași ordine la colțuri.
    const ridge=[[.10,.15],[.66,.15],[.84,-.04],[.84,-.51]];
    const back=[[.10,.07],[.63,.07],[.79,-.09],[.79,-.51]];
    for(let i=0;i<24;i++){
      const y=top-(i+.55)*.44;
      const at=(path,j,h)=>p(path[j][0],y+h,path[j][1]);
      for(let j=1;j<ridge.length;j++){
        const hot=j===1?0xc30751:0x9e0748;
        const lip=(k,h)=>at(ridge,k,h);
        lit.face([0x780439,0x870438,hot,hot],lip(j-1,-.073),lip(j,-.073),lip(j,.073),lip(j-1,.073));
        for(const h of [-.073,.073]){
          frame.face(h>0?0x72224b:0x481333,lip(j-1,h),lip(j,h),at(back,j,h),at(back,j-1,h));
        }
      }
    }
  }
}

function booth(frame,lit){
  // Podium scund, două trepte și pupitru în fața centrului de proiecție.
  frame.box(shadow,2,.29,0,3.8,.5,5.8);
  frame.box(0x413847,2,.58,0,3.86,.08,5.88);
  for(let i=0;i<2;i++){
    frame.box(metal,4.14+i*.46,.23-i*.095,0,.46,.38-i*.19,2.4);
    lit.box(0x8c4a49,4.36+i*.46,.395-i*.19,0,.026,.037,2.38);
  }
  frame.box(shadow,2.45,1.14,0,.89,1.04,4.48);
  frame.box(0x47374e,2.45,1.7,0,1.08,.08,4.65);
  lit.box(0xfb9781,3,1.7,0,.026,.046,4.61);
  for(const side of [-1,1]){
    frame.box(0x35364b,2.46,1.79,side*.95,.68,.1,1.2);
    for(let j=0;j<6;j++)lit.box(j%3?0xa65566:0x6bbccc,2.55,1.847,side*(.56+.15*j),.18,.015,.05);
    for(let i=0;i<2;i++){
      const z=side*3.65,y=.47+i*.89;
      frame.box(metal,2.66,y,z,1.18,.87,1.08);
      frame.box(0x10121e,3.26,y,z,.04,.77,.96);
      for(const h of [-.29,.29])frame.box(0x353446,3.29,y+h,z,.026,.045,.88);
      lit.box(0x74324a,3.29,y,z,.025,.054,.14);
    }
  }
}

export function theater(screen,m){
  const frame=new Batch(),lit=new Batch(),spill=new Batch(),shade=new Batch();
  structure(frame);
  artwork(lit);
  marquee(lit,point,width,crown,top);
  ribs(frame,lit);
  booth(frame,lit);
  for(const s of [-13,-7,0,7,13]){
    const [x,,z]=point(s,0);
    shade.floor(0xffffff,x+.14,.042,z,2.84,8);
    spill.floor(s===0?0x87333c:0x972454,x+2.1,.051,z,4.3,8.25);
  }
  shade.floor(0xffffff,2.1,.043,0,6.6,8.2);
  for(const side of [-1,1])shade.floor(0xffffff,2.65,.044,side*3.65,2.35,2.32);
  mesh(screen,'Spatele ecranului și montanți',frame,m.solid).castShadow=true;
  mesh(screen,'Unde de culoare',lit,m.lit);
  mesh(screen,'Umbre la baza ecranului',shade,m.shade);
  mesh(screen,'Reflexe pe pavaj',spill,m.glow);
}
