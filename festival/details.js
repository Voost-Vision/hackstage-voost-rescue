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
  // Luminile albastre ale cupolei de jocuri, vizibile prin portic.
  b.beam(0x152347,[0,.04,0],[0,.12,0],9,32,9,true);
  // Dale luminoase pătrate pe pardoseala cupolei.
  for(let j=-11;j<=11;j++)for(let i=-11;i<=11;i++){
    if(i*i+j*j>128)continue;
    const color=(i+j+36)%9===0 && (i-j+30)%3===0?0xffdb71:
      (i*3+j*5+100)%7===0?0x54d6ee:0x1688db;
    lights.floor(color,i*.48,.139,j*.48,.419,.419);
  }
  for(const s of [-1,1]){
    b.box(iron,s*4.8,2.1,0,.38,4.14,9.7);
    for(let i=-7;i<=7;i++)for(let j=0;j<4;j++)lights.box(0x2796e2,s*4.58,.46+j*.63,i*.63,.08,.56,.58);
    lights.box(0x61d3ff,s*4.58,4.07,0,.08,.1,9.7);
  }
  for(let i=0;i<14;i++){
    const a=tau*i/14;
    b.frame(6.6*Math.sin(a),6.6*Math.cos(a),a);
    lights.frame(6.6*Math.sin(a),6.6*Math.cos(a),a);
    b.box(iron,0,1.16,0,1.56,2.15,1);
    lights.box(i%2?0x267dff:0x52d5fa,0,1.53,-.51,1.31,.81,.053);
    b.box(iron,0,.98,-.6,1.55,.13,.79);
  }
  b.frame();lights.frame();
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
  // Piațeta se află între grădinile centrale și amfiteatru. Ecranul de
  // 33 m se desfășoară pe arc, cu fața spre mesele de la est.
  const screen=group(root,edit,'Space Theater · ecran panoramic',120,11);
  const frame=new Batch(),ribbon=new Batch(),arc=1.04,radius=33/arc;
  const p=(u,y,inset=0)=>{
    const a=arc*(u-.5);
    return [radius-(radius-inset)*Math.cos(a),y,(radius-inset)*Math.sin(a)];
  };
  for(let i=0;i<72;i++){
    const u=i/72,v=(i+1)/72;
    const strip=(target,tone,low,high,x)=>target.face(tone,p(u,low,x),p(v,low,x),p(v,high,x),p(u,high,x));
    strip(frame,iron,2.4,8,-.19);
    strip(ribbon,0x182957,2.7,7.7,0);
    for(let j=0;j<4;j++){
      const y=3.08+j*.94+.4*Math.sin(u*11+1.6*j);
      const z=3.08+j*.94+.4*Math.sin(v*11+1.6*j);
      ribbon.face([0x2d99ca,0x7d57ea,0xe94e9e,0xff9a52][j],p(u,y,.07),p(v,z,.07),p(v,z+.45,.07),p(u,y+.45,.07));
    }
    if(i%6===0){
      frame.beam(iron,p(u,.05,-.42),p(u,8,-.42),.173,6);
      frame.beam(iron,p(u,2.5,-.4),p(v+.069,7.92,-.4),.065);
    }
    for(const y of [2.59,7.87])ribbon.beam(0x56bafb,p(u,y),p(v,y),.057);
  }
  frame.beam(iron,p(1,.05,-.42),p(1,8,-.42),.173,6);
  mesh(screen,'Spatele ecranului și montanți',frame,m.solid).castShadow=true;
  mesh(screen,'Unde de culoare',ribbon,m.lit);
}
