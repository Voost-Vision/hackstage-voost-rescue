import {Batch,mesh,tau} from './sectors/edge/geometry.js';

const navy=0x141937,ink=0x11151e,steel=0x59606c,blue=0x124edf,
  yellow=0xffd321,magenta=0xf52185,red=0xe72a4d,cyan=0x00d3df,green=0x90ee44;
const colors=[magenta,yellow,cyan,blue,green,red];
const sides=[-1,1];

// Pereți rotunjiți din tuburi paralele. Desenul și succesiunea culorilor
// sunt originale. Nu folosim grafica imprimată pe jocurile reale.
function inflatables(b,l){
  function arch(x,z,r,axis,color){
    const p=i=>{
      const a=i*Math.PI/12,d=Math.cos(a)*r;
      return [x+(axis?d:0),1.35+r*Math.sin(a),z+(axis?0:d)];
    };
    for(let i=0;i<12;i++)b.beam(color,p(i),p(i+1),.54,8);
  }
  function orb(x,y,z,r,color){
    for(let i=-3;i<3;i++){
      const p=i=>[x,y+r*Math.sin(i*Math.PI/6),z];
      const size=i=>Math.max(.012,r*Math.cos(i*Math.PI/6));
      b.beam(color,p(i),p(i+1),size(i),10,size(i+1));
    }
  }
  b.box(navy,180,.55,136,68,1,16);
  for(let i=0;i<8;i++){
    const x=150.25+i*8.5;
    for(const s of sides)for(let k=0;k<4;k++){
      const z=136+s*7.57;
      b.beam(colors[(k+i)%6],[x-4.25,.78+.75*k,z],[x+4.25,.78+.75*k,z],.41,7,.41,true);
    }
    for(let k=0;k<5;k++)b.beam(colors[(k+i)%6],[x-3.23+1.62*k,1.12,129],[x-3.23+1.62*k,1.12,143],.83,6);
    if(i===2||i===6){
      for(let j=0;j<4;j++)arch(x-1.6+j*1.04,136,5.9,false,colors[j]);
    }else if(i===1||i===5){
      for(const s of sides)orb(x+1.56*s,3.54,136+2.6*s,2.38,s>0?blue:magenta);
      orb(x,6.45,136,1.56,cyan);
    }else{
      for(let j=0;j<5;j++){
        const h=3+.85*Math.sin(j*1.4);
        b.beam(colors[(i+j)%6],[x-3+j*1.5,1.5,133],[x-3+j*1.5,h+2,135],.69,8,.64,true);
      }
      arch(x,139,3.2,true,colors[(i+2)%6]);
    }
  }
  for(const z of [127,145]){
    for(let i=0;i<=17;i++){
      const x=146+i*4,k=i%6;
      if(i!==17){
        b.box(k%2?navy:0x303079,x+2,1.86,z,4,3.68,.17);
        for(let v=0;v<3;v++)b.beam(colors[(i+v)%6],[x+.25+v*.45,.45,z],[x+2.58+v*.45,3.16,z],.14,5);
      }
      b.beam(ink,[x,.04,z+(z<136?-1.3:1.3)],[x,4,z],.095);
      l.beam(k%2?magenta:cyan,[x,.28,z],[x,3.88,z],.085);
    }
  }
  for(const x of [146,214]){
    for(let j=0;j<5;j++)b.beam(colors[j],[x,.52+j*.82,128],[x,.52+j*.82,144],.45,7,.45,true);
  }
  for(const s of sides){
    b.box(navy,179+4*s,3.55,145.5,2,7,1);
    b.box(blue,179+4*s,3.2,146.04,1.68,5.8,.1);
    for(let j=0;j<13;j++)l.box(yellow,179+3.16*s,.32+j*.52,146.16,.13,.14,.12);
  }
  b.box(navy,179,6.65,145.7,10.05,2.31,1.28);
  for(let j=0;j<16;j++)l.box(colors[j%6],174.5+j*.6,6.66,146.4,.33,1+.6*Math.sin(j*.73),.16);
  // Două incinte gonflabile, inclusiv inelul pentru rodeo.
  for(const z of [100,111]){
    b.box(blue,214,.52,z,9,1,7.6);
    for(const s of sides){
      for(let j=0;j<6;j++){
        const x=209.5+j*1.5;
        b.beam(j%2?yellow:magenta,[x,1.24,z+s*3.43],[x+1.5,1.24,z+s*3.43],.48,7);
      }
      b.beam(yellow,[214+s*4,1.27,z-3.4],[214+s*4,1.27,z+3.4],.52,7,.52,true);
    }
    if(z===100){
      b.beam(ink,[214,1,z],[214,1.68,z],.48,7);
      b.beam(0x714124,[212.9,1.91,z],[215,1.93,z],.56,8,.45,true);
      for(const s of sides)b.beam(0xffefd3,[215,2,z],[215.28,2.6,z+.57*s],.13,5,.026);
    }else arch(214,z,3.1,true,blue);
  }
}

function climb(b,l){
  b.box(navy,200,6.6,111,4.4,13.2,4.4);
  for(let i=0;i<4;i++){
    for(const m of [b,l])m.frame(200-188.5,111-121.5,i*tau/4);
    b.box(0x253473,0,6.18,2.23,3.33,12.36,.1);
    for(const s of sides){
      l.box(cyan,1.8*s,6.15,2.24,.058,12.17,.056);
      b.box(steel,1.99*s,6.27,2.27,.06,12.54,.1);
    }
    for(let j=0;j<12;j++){
      const x=.81*Math.cos(.3+i+j*2.35),y=.73+j*.96;
      const r=j%3===0?.39:.26;
      b.beam(colors[(i+j)%6],[x,y,2.26],[x,y,2.59],r,9,r*.62,true);
      b.beam(colors[(i+j+2)%6],[-x-.32,y+.4,2.26],[-x-.32,y+.4,2.47],.112,6,.067,true);
      if(j%3===0)l.beam(0xfde5b6,[x-.56,y-.24,2.6],[x+.56,y+.24,2.6],.05);
    }
    b.box(ink,0,13,2.27,5.06,1.06,.53);
    l.box(0x93dfff,0,13.52,2.54,5.12,.081,.13);
    for(let j=0;j<5;j++)l.box(0x93dfff,1.43-j*.7,13,2.56,.36,.19+.48*Math.sin(j*1.57)**2,.09);
    b.box(0x524896,0,.24,3.4,4,.48,2.39);
  }
  for(const m of [b,l])m.frame(-188.5,-121.5);
  b.box(ink,200,13.35,111,5,.31,5);
}

// Pistele folosesc secțiuni continue. Profilul construit în metri e estimat.
export function flumes(b,l){
  const lanes=[[153,4.6,yellow,9],[163,4.93,red,12.3],[171,1.5,red,12.7],[175,1.5,blue,12.7]];
  for(const [x,w,c,h] of lanes){
    const checker=c===yellow,wave=w>4&&!checker;
    function pt(i,j){
      const u=i/24,t=j/8,edge=2*t-1;
      const f=checker?(2*u-1)**2:wave?1-u+.127*Math.sin(4*Math.PI*u):.5+.5*Math.cos(Math.PI*Math.min(1,u*1.31));
      const height=(w>4?.46:1.45)*edge**4;
      return [x+w*edge,1+h*f+height,69+29*u];
    }
    for(let i=0;i<24;i++){
      for(let j=0;j<8;j++){
        const col=checker?((Math.floor(j/2)+Math.floor(i/3))%2?ink:yellow):wave?(j%2?red:0xff7088):c;
        b.face(col,pt(i,j),pt(i,j+1),pt(i+1,j+1),pt(i+1,j));
      }
      for(const j of [0,8]){
        const a=pt(i,j),d=pt(i+1,j);
        b.beam(ink,a,d,.144,5);
        l.beam(c,[a[0],a[1]+.14,a[2]],[d[0],d[1]+.14,d[2]],.063);
        if(i%3===0){
          b.beam(ink,[a[0],.07,a[2]],a,.101);
          if(a[1]>2)b.beam(steel,[a[0],.07,a[2]],pt(i+3,j),.059);
        }
      }
    }
    if(!checker)b.box(0x27202a,x,.47,100,w*2,.88,4.2);
  }
  for(const x of [148,153,158,163,168,173,177]){
    for(const z of [64,68.6]){
      b.box(ink,x,7,z,.24,14,.24);
      for(let i=1;i<6;i++)b.beam(steel,[x,2*i,64],[x,2*i+2,68.6],.075);
    }
    if(x===177)continue;
    const h=x<158?10:13.33;
    b.box(ink,x+2.5,h,66.4,5,.42,5.2);
    b.box(ink,x+2.5,h+1.31,64,5,.1,.13);
    for(let j=0;j<9;j++)b.box(steel,x+.52*j,h+.66,64,.068,1.25,.06);
  }
  // Platformă lângă piste, cu acoperiș alb și două niveluri deschise.
  for(let i=0;i<4;i++)for(const x of [134,145]){
    const z=68+i*8;
    b.box(ink,x,4.48,z,.25,8.96,.25);
    for(let j=0;j<2;j++)b.beam(steel,[134,1+j*4,z],[145,3.86+j*4,z],.071);
  }
  for(const y of [4.1,8.95])b.box(y>5?0xf6f3e7:ink,139.5,y,80,12,.31,25);
  for(const x of [134,145])for(const y of [5.1,5.4])b.box(steel,x,y,80,.11,.08,24);
}

export function playground(parent,mat){
  const b=new Batch(),l=new Batch(),shadow=new Batch(),glow=new Batch();
  for(const m of [b,l,shadow,glow])m.frame(-188.5,-121.5);
  inflatables(b,l);
  shadeCourt(b,l,shadow,glow);
  flumes(b,l);
  climb(b,l);
  for(const [x,z,w,d] of [[180,136,78,26],[200,111,15,14],[214,105,14,24],[162,83,44,40]]){
    shadow.floor(0x010108,x,.078,z,w,d);
    glow.floor(magenta,x,.084,z+3,w*.88,d);
  }
  mesh(parent,'Traseu gonflabil și turn de escaladă',b,mat.solid).castShadow=true;
  mesh(parent,'Contururi și prize',l,mat.lamp);
  mesh(parent,'Contact',shadow,mat.contact);
  mesh(parent,'Reflexii pe pavaj',glow,mat.reflected);
}

// Umbrare cu pânze ușor concave și tiranți. Plăcile de sol nu se exportă.
export function shadeCourt(b,l,shadow,glow){
  for(const [x,z] of [[144,111],[176,112],[187,160],[223,155],[229,110],[159,173],[187,79]]){
    const p=(i,r,y)=>[x+r*Math.cos(i*tau/6),y,z+r*Math.sin(i*tau/6)];
    b.beam(0xf6f5ea,[x,.04,z],[x,4.69,z],.41,8,.93,true);
    b.beam(steel,[x,4.7,z],[x,5,z],.96,8,.96,true);
    for(let i=0;i<6;i++){
      const c=p(i+.5,.89,4.8),u=p(i,5,7.88),v=p(i+1,5,7.88);
      const mid=p(i+.5,3.01,6.12);
      for(const end of [u,v]){
        b.beam(0xb7bdc2,c,end,.074,5);
        b.beam(steel,p(i+.5,.82,5.9),end,.042);
      }
      b.beam(steel,c,p(i+.5,.82,5.9),.064);
      const sail=i%2?0xffead3:0xf8e2b7;
      b.face(sail,c,u,mid);b.face(sail,c,mid,v);
      for(let j=0;j<4;j++){
        const edge=j=>u.map((a,k)=>a+(v[k]-a)*j/4-(k===1?.4*Math.sin(j*Math.PI/4):0));
        b.face(sail,mid,edge(j),edge(j+1));
      }
      l.beam(0xffbf6a,p(i,.99,4.65),p(i+1,.99,4.65),.058);
    }
    shadow.floor(0x000005,x,.084,z,10,10);
    glow.floor(0xffae41,x,.094,z,13,13);
  }
  // Insule triunghiulare în afara traseelor de mers.
  for(const [x,z,w,d] of [[135,154,26,23],[188,92,12,10],[210,160,17,18],[137,119,18,6]]){
    const p=[x,.29,z],q=[x+w,.29,z+d],r=[x,.29,z+d];
    b.face(0x426330,p,q,r);
    for(const [a,c] of [[p,q],[q,r],[r,p]]){
      const bottom=v=>[v[0],.04,v[2]];
      b.face(steel,a,c,bottom(c),bottom(a));b.beam(0xb5b7ac,a,c,.067);
    }
    for(let i=0;i<28;i++){
      const u=.1+.8*((i*.618)%1),v=.06+.87*u*((i*.347)%1);
      const a=x+w*v,c=z+d*u,h=i%8===0?4.7:.6+.58*Math.sin(i*18)**2;
      if(h>4)b.beam(0x593824,[a,.25,c],[a,h,c],.12,6,.081);
      for(let j=0;j<6;j++){
        const ang=j*tau/6+i,s=h>4?2:1;
        b.face([0x44662b,0x699534,0x274716],[a,h+.6*s,c],
          [a+s*Math.cos(ang),h-.23*s,c+s*Math.sin(ang)],
          [a+s*Math.cos(ang+.89),h-.1*s,c+s*Math.sin(ang+.89)]);
      }
      if(i%8===0)l.box(0xffdb94,a,.45,c,.24,.31,.25);
    }
  }
}
