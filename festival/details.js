import * as T from 'three';
import {Batch,mesh,pose,repeat,tau} from './sectors/edge/geometry.js';

const cream=0xffefcf, iron=0x284150, lamp=0xffc575;
function group(parent,edit,name,x,z){
  const g=new T.Group();
  g.position.set(x,0,z);parent.add(g);edit(name,g);
  return g;
}

// Rânduri de corturi fără însemne. Toate pozițiile sunt sintetice.
export function camp(root,m,rng,edit){
  const area=group(root,edit,'Campingul de nord',-12,-298);
  const gravel=new Batch(),tent=new Batch(),trim=new Batch(),shade=new Batch(),lit=new Batch(),fixtures=new Batch();
  const colors=[0xf1e8c9,0x297589,0x467077,0xec9756,0xc0ad76,0xeaecdc,0xc55d46];
  const sites=[];
  gravel.floor(0xb4a86d,0,.024,0,410,142,8);
  gravel.floor(0xdac095,0,.029,0,410,9,4);
  for(const x of [-192,-96,0,96,192]){
    gravel.floor(0xd4bf99,x,.033,0,7,140,4);
    for(const z of [-54,-22,22,54]){
      fixtures.beam(iron,[x+3,.02,z],[x+3,6,z],.085);
      fixtures.box(iron,x+3,5.88,z,1.9,.18,.65);
      lit.box(lamp,x+3,5.75,z,1.82,.13,.61);
    }
  }
  for(const side of [-1,1])for(let block=0;block<4;block++){
    for(let i=0;i<13;i++)for(let row=0;row<8;row++){
      if(rng()<.24)continue;
      const x=-182+block*96+i*6.28+rng()*.78,z=side*(10+7.25*row+rng());
      const f=.84+.32*rng();
      sites.push(pose(x,.045,z,(row%2?Math.PI:0)+.26*rng(),f,f,f,colors[Math.floor(rng()*colors.length)]));
      shade.floor(0xffffff,x,.05,z,6*f,7*f);
    }
  }
  const ridge=[[-1.86,.02],[-1.18,1.37],[0,2.1],[1.18,1.37],[1.86,.02]];
  for(let i=0;i<4;i++){
    const [x,y]=ridge[i],[u,v]=ridge[i+1];
    tent.face(i%2?0xd4d7d2:0xffffff,[x,y,2],[u,v,2],[u,v,-2],[x,y,-2]);
    for(const s of [-1,1])tent.face(0xecefe2,[x,y,2*s],[u,v,2*s],[0,.02,2*s]);
  }
  trim.face(iron,[-.84,.02,2.02],[.84,.02,2.02],[.48,1.54,2.02],[-.48,1.54,2.02]);
  trim.face(cream,[-.84,.02,2.04],[-.44,1.56,2.04],[.46,1.56,2.04]);
  repeat(area,'Corturi',tent,m.leaf,sites).castShadow=true;
  repeat(area,'Clape de pânză',trim,m.leaf,sites.map(({matrix})=>({matrix,color:new T.Color(0xffffff)})));
  mesh(area,'Poteci și peluză',gravel,m.paving);
  mesh(area,'Umbrele corturilor',shade,m.shade);
  mesh(area,'Stâlpi',fixtures,m.solid);
  mesh(area,'Lumină de seară',lit,m.lit);
}

// Cupolele au nervuri în diagonală și inele la înălțimi diferite.
function vault(parent,m,radius,skin){
  const beams=new Batch(),trim=new Batch(),cover=new Batch();
  const p=(j,i)=>{
    const a=tau*(i+(j%2)*.5)/16,b=Math.PI*j/12;
    return [radius*Math.cos(a)*Math.cos(b),2.65+.78*radius*Math.sin(b),radius*Math.sin(a)*Math.cos(b)];
  };
  for(let i=0;i<16;i++){
    const base=p(0,i);
    beams.beam(iron,[base[0],.04,base[2]],base,.103,6);
    trim.beam(lamp,base,p(0,i+1),.072);
    for(let j=0;j<6;j++){
      const a=p(j,i),b=p(j,i+1),c=p(j+1,i),d=p(j+1,i+(j%2?1:-1));
      beams.beam(cream,a,c,.067);
      if(j<5)beams.beam(cream,a,d,.067);
      if(j>0)beams.beam(cream,a,b,.065);
      if(skin)cover.face(i%2?0xf9f3e8:0xe9e6db,a,b,p(j+1,i+1),c);
      else if(j===3||j===5)trim.beam(0x93f6ff,a,b,.082);
    }
  }
  mesh(parent,'Nervuri',beams,m.solid).castShadow=true;
  mesh(parent,'Coroane',trim,m.lit);
  if(skin)mesh(parent,'Învelitoare',cover,m.leaf).castShadow=true;
}

export function pavilions(root,m,edit){
  for(const [name,x,z] of [['Cupola de nord',-15,-63],['Cupola de sud',-11,13]]){
    vault(group(root,edit,name,x,z),m,7.6,false);
  }
  const room=group(root,edit,'Tobogane și cupolă albă',233,83);
  vault(room,m,9.1,true);
  const b=new Batch(),lights=new Batch();
  const colors=[0x54dadd,0xe06f71,0xffcb43,0x508de1];
  for(let i=0;i<4;i++){
    const x=-26+i*2.6;
    const at=(u,off=0)=>[x+off,.48+8.8*(1-u)**2+.38*Math.sin(4*Math.PI*u)*(1-u),-14+24*u];
    for(let j=0;j<20;j++){
      const a=j/20,c=(j+1)/20;
      b.face(colors[i],at(a,-1.3),at(a,1.3),at(c,1.3),at(c,-1.3));
      for(const s of [-1,1])b.beam(cream,at(a,1.22*s),at(c,1.22*s),.206,6);
      if(j%4===0){
        const [u,,v]=at(a);b.beam(iron,[u,.04,v],at(a),.13);
      }
    }
  }
  b.box(iron,-22,4.59,-15.5,11,9.13,3);
  lights.box(lamp,-22,9.3,-15.5,11.38,.26,3.2);
  mesh(room,'Patru piste',b,m.solid).castShadow=true;
  mesh(room,'Streașină',lights,m.lit);
  const center=group(root,edit,'Insulele Arenei',54,97.5);
  const isles=new Batch(),lit=new Batch();
  for(const x of [-28,28]){
    const p=(j,r,y)=>[x+r*Math.cos(tau*j/48),y,-6.5+r*Math.sin(tau*j/48)];
    for(let i=0;i<48;i++){
      isles.face(0x739553,p(0,0,.09),p(i,5,.09),p(i+1,5,.09));
      isles.face(0xbeb9a8,p(i,5,.09),p(i,5.6,.09),p(i+1,5.6,.09),p(i+1,5,.09));
      lit.beam(lamp,p(i,5.2,.12),p(i+1,5.2,.12),.046);
    }
  }
  isles.box(iron,0,.73,0,7,1.4,5.4);
  for(const x of [-3.34,3.34])for(const z of [-2.57,2.57])isles.beam(iron,[x,.04,z],[x,3.4,z],.086);
  isles.box(iron,0,3.38,0,7.44,.22,5.72);
  lit.box(lamp,0,3.26,-2.81,7.42,.054,.09);
  mesh(center,'Iarbă, borduri și pavilion',isles,m.solid).castShadow=true;
  mesh(center,'Baghete',lit,m.lit);
  const screen=group(root,edit,'Cinema în aer liber',-11,39);
  const frame=new Batch(),ribbon=new Batch();
  frame.box(iron,0,5.07,0,16,9.67,1);
  frame.box(0x112139,0,5.07,-.52,15.46,8.94,.09);
  for(let j=0;j<8;j++){
    const dot=i=>[Math.cos(tau*i/64)*(1.12+j*.38),5.04+Math.sin(tau*i/64)*(1.12+j*.38),-.62];
    for(let i=0;i<64;i++)ribbon.beam(j%2?0x59deef:0xff8664,dot(i),dot(i+1),.086);
  }
  mesh(screen,'Ecran',frame,m.solid).castShadow=true;
  mesh(screen,'Inele de lumină',ribbon,m.lit);
}
