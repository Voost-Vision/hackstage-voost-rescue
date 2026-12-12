import * as T from 'three';
import {Batch,mesh,tau,tint} from '../edge/geometry.js';

const silver=0x9ca5ad;
const polar=(a,r,y)=>[Math.cos(a)*r,y,Math.sin(a)*r];

// Perforații în tablă. Împărțim cele șase fețe ale unui cub pe unghiuri
// egale, ca să evităm acumularea de bare la polii unei sfere pe latitudini.
function shell(ball){
  const turn=new T.Euler(.32,.23,-.46);
  const n=7;
  for(let axis=0;axis<3;axis++)for(const side of [-1,1]){
    function vertex(i,j){
      const edge=i===0||j===0||i===n||j===n;
      const angle=v=>Math.tan((v/n-.5)*Math.PI/2);
      const u=angle(i+(edge?0:.23*Math.sin(13*i+7*j)));
      const v=angle(j+(edge?0:.24*Math.cos(8*i-17*j)));
      const p=[u,v,side];
      return new T.Vector3(p[axis],p[(axis+1)%3],p[(axis+2)%3])
        .normalize().applyEuler(turn).multiplyScalar(4.15);
    }
    for(let i=0;i<n;i++)for(let j=0;j<n;j++){
      const a=vertex(i,j),b=vertex(i+1,j),c=vertex(i+1,j+1),d=vertex(i,j+1);
      const phase=11*i+5*j+side+axis;
      if(phase%4===0){
        const e=a.clone().lerp(b,.38),f=d.clone().lerp(c,.61);
        panel([a,e,f,d],phase);
        panel([e,b,c,f],phase+1);
      }else panel([a,b,c,d],phase);
    }
  }

  function panel(corners,phase){
    const center=new T.Vector3();
    for(const p of corners)center.addScaledVector(p,.25);
    const color=new T.Color(0x192a62).lerp(new T.Color(0x652055),T.MathUtils.smoothstep(-center.y,-4,.2))
      .lerp(new T.Color(0xb00732),T.MathUtils.smoothstep(-center.y,0,2.7));
    color.multiplyScalar(.83+.29*Math.sin(phase));
    const point=p=>[p.x,p.y+5.04,p.z];
    const border=corners.map(point);
    const cut=corners.map(p=>p.clone().lerp(center,.14));
    const lip=cut.map(point),back=cut.map(p=>point(p.multiplyScalar(.98)));
    for(let k=0;k<4;k++){
      const h=(k+1)%4;
      ball.face(color,border[k],border[h],lip[h],lip[k]);
      const edge=tint(color,k===1?1.8:.37);
      ball.face(edge,lip[k],lip[h],back[h],back[k]);
    }
  }
}

// Verigi luminoase abstracte, fără însemne comerciale.
function belt(lit){
  const white=tint(0xfff9eb,1.8),amber=0xff9527;
  const corners=[[-1,-1],[1,-1],[1,1],[-1,1]];
  for(let i=0;i<16;i++){
    // Alternăm deschiderile și două trăsături verticale.
    const gap=[2,6,0,4][i%4];
    function contour(width,height,bevel,r){
      const points=[];
      for(const [x,y] of corners){
        const p=(u,v)=>polar(i*tau/16+x*u/4.2,r,4.14+y*v);
        const a=p(width-bevel,height),b=p(width,height-bevel);
        points.push(...(x===y?[b,a]:[a,b]));
      }
      return points;
    }
    const outside=contour(.71,.74,.15,4.24),inside=contour(.39,.42,.08,4.24);
    const rim=contour(.75,.78,.17,4.18),recess=contour(.35,.38,.07,4.12);
    const back=contour(.75,.78,.17,3.8);
    for(let j=0;j<8;j++){
      const k=(j+1)%8;
      if(j===gap||(i%4===2&&j===4)){
        for(const h of [j,k])lit.face(amber,outside[h],inside[h],recess[h],rim[h]);
        continue;
      }
      lit.face(0x9b3514,back[j],back[k],rim[k],rim[j]);
      lit.face(white,outside[j],outside[k],inside[k],inside[j]);
      lit.face(amber,rim[j],rim[k],outside[k],outside[j]);
      lit.face(amber,inside[j],inside[k],recess[k],recess[j]);
    }
  }
}

function basin(b,lit,pools,shade){
  b.beam(0xac8a75,[0,.04,0],[0,.105,0],7.93,64,7.93,true);
  b.beam(0x4c2637,[0,.72,0],[0,.98,0],1.22,32,1.22,true);
  for(let i=0;i<48;i++){
    const p=(r,y)=>polar(i*tau/48,r,y),q=(r,y)=>polar((i+1)*tau/48,r,y);
    b.face(i%2?0xb8a293:0xc2ac9c,p(6.88,.11),p(7.91,.11),q(7.91,.11),q(6.88,.11));
    b.face(0xece2d8,p(6.9,.105),p(6.91,.72),q(6.91,.72),q(6.9,.105));
    b.face(i%3?0xffefe0:0xe9ddd5,p(6.91,.86),p(6.45,.86),q(6.45,.86),q(6.91,.86));
    b.face(0xe8c7c0,p(6.91,.72),p(6.91,.86),q(6.91,.86),q(6.91,.72));
    lit.face(0xe43663,p(6.45,.72),q(6.45,.72),q(6.45,.86),p(6.45,.86));
    b.beam(silver,p(6.79,1.66),q(6.79,1.66),.045,6);
    lit.face(0xc5cfe3,p(6.79,1.706),q(6.79,1.706),q(6.823,1.692),p(6.823,1.692));
    if(i%2===0){
      b.beam(silver,p(6.65,.86),p(6.7,1.38),.029);
      b.beam(silver,p(6.7,1.38),p(6.79,1.66),.029);
    }
  }
  shade.floor(0xffffff,0,.112,0,20,20);
  pools.floor(0xff154e,0,.119,0,23,23);
  // Reflexele se suprapun pe margine și păstrează întinderea haloului.
  const rose=tint(0xff3d46,.74);
  for(let i=0;i<16;i++){
    const [x,y,z]=polar(i*tau/16,7.3,.119);
    pools.floor(rose,x,y,z,8.4,8.4);
  }
}

function waterSurface(lit,stream){
  const radii=[1.17,2.85,4.48,5.24,5.76,6.46];
  const reds=[0x560d19,0x701021,0x96062b,0xc30332,0xfb0531,0xba0330];
  const point=(i,j)=>polar(i*tau/64,radii[j],.79+.014*Math.sin(i*11+j*17));
  const color=(i,j)=>tint(reds[j],.85+.28*Math.sin(i*7+j*3)+.13*Math.cos(i*13-j*5));
  for(let i=0;i<64;i++)for(let j=1;j<radii.length;j++){
    const k=(i+1)%64;
    lit.face([color(i,j-1),color(k,j-1),color(k,j),color(i,j)],
      point(i,j-1),point(k,j-1),point(k,j),point(i,j));
  }
  for(let i=0;i<16;i++){
    const [x,,z]=polar(i*tau/16,5.76,0);
    const h=1.04+.26*Math.cos(i*2.35);
    const p=(a,r,y)=>[x+r*Math.cos(a),y,z+r*Math.sin(a)];
    stream.beam(0xfff0f7,[x,-.03,z],[x,h,z],.052,5,.036);
    for(let j=0;j<7;j++){
      const a=tau*j/7+i,peak=h*(.8+.2*Math.cos(a*3));
      const tip=p(a,.07,peak);
      stream.face(j%2?0xff5578:0xff6a86,p(a-.7,.04,0),tip,p(a+.7,.15,.15));
      stream.face(0xff8395,tip,p(a,.13,peak-.07),p(a,.24,peak*.54));
      stream.beam(0xffe8eb,p(a,.1,.02),p(a,.27,.12+.07*Math.sin(a*4)),.048,3,.008);
      const r=.31+.11*Math.cos(3*a);
      lit.face(0xff7c9f,p(a,r,.817),p(a+.63,r,.817),p(a+.4,r+.064,.817));
      // Reflexe scurte, întrerupte, spre centrul bazinului.
      const d=i*tau/16+(j-3)*.035;
      const radius=4.98-.89*Math.sin(j*13+i*5)**2;
      lit.face(j%2?0xc52c47:0xf44762,polar(d,radius,.81),polar(d+.046,radius-.07,.81),
        polar(d+.035,radius+.046,.81));
    }
  }
}

function canopies(b,lit,pools,shade){
  for(const x of [-4,4]){
    for(const s of [-1,1]){
      const roof=(u,z)=>[x+s*u,6.87-.54*u,z];
      for(let j=0;j<4;j++){
        const z=-38+4.5*j;
        const cloth=s>0?0xb5d0e0:0xfffdf5;
        const seam=tint(cloth,.72);
        const mid=roof(2,z+2.25);
        mid[1]-=.09;
        const corners=[roof(0,z),roof(4,z),roof(4,z+4.5),roof(0,z+4.5)];
        for(let i=0;i<4;i++){
          b.face([seam,seam,cloth],corners[i],corners[(i+1)%4],mid);
        }
        if(j%2)b.beam(0x647d90,roof(0,z),roof(4,z),.035);
      }
      for(const z of [-38,-29,-20]){
        if(x<0||s>0)b.beam(silver,[x+s*4,0,z],roof(4,z),.088);
        b.beam(silver,roof(4,z),roof(0,z),.084);
        b.beam(silver,roof(4,z),[x,4.71,z],.081);
        for(let i=0;i<4;i++)b.beam(silver,[x+i*s,4.72,z],roof(i+.84,z),.045);
      }
      if(x<0||s>0){
        b.box(0x8293a2,x+4*s,4.61,-29,.08,.2,18);
        lit.beam(0xffdda2,roof(4,-38),roof(4,-20),.047);
      }
      for(const z of [-35,-31,-27,-23]){
        b.box(0x243040,x+s*2,5.67,z,.38,.24,.38);
        lit.box(0xffc167,x+s*2,5.52,z,.29,.135,.29);
      }
    }
    shade.floor(0xffffff,x,.078,-29,13,24);
    pools.floor(0xffca74,x,.091,-29,13,21);
  }
}

export function buildFountain(b,lit,pools,shade,node,m){
  const ball=new Batch(),stream=new Batch();
  shell(ball);
  belt(lit);
  basin(b,lit,pools,shade);
  waterSurface(lit,stream);
  canopies(b,lit,pools,shade);
  mesh(node,'Sferă ajurată',ball,m.lit);
  const water=mesh(node,'Jeturi',stream,m.lit);
  water.position.y=.79;
  water.userData.noExport=true;
  return time=>{water.scale.y=1+.22*Math.sin(2.42*time)};
}
