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
  const colors=[0xf7f7ed,0xe5e6dc,0xc6c7c1,0xc9d1da];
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
  // Tipul de cazare se vede în oferta de camping. Împărțirea pe loturi este estimată.
  const bells=[],canvas=new Batch(),bulbs=new Batch(),glow=new Batch();
  for(const side of [-1,1])for(let block=0;block<4;block++){
    const glamping=block===0&&side===-1;
    for(let i=0;i<13;i++)for(let row=0;row<8;row++){
      if(rng()<(glamping?.04:.17))continue;
      const x=-182+block*96+i*6.28+rng()*.19,z=side*(10+7.25*row+rng()*.17);
      const f=glamping?1:.86+.24*rng();
      const direction=(row%2?Math.PI:0)+.07*(rng()-.5);
      const color=colors[Math.floor(rng()*colors.length)];
      (glamping?bells:sites).push(pose(x,.045,z,direction,f,f,f,color));
      shade.floor(0xffffff,x,.05,z,6*f,7*f);
      if(glamping){
        bulbs.box(0xffcf82,x+2.2,.27,z+2.35,.17,.45,.17);
        glow.floor(0xff9632,x+2.2,.074,z+2.35,5,5);
      }
    }
  }
  const pt=(i,r,h)=>[r*Math.sin((i-.5)*tau/12),h,r*Math.cos((i-.5)*tau/12)];
  for(let i=0;i<12;i++){
    canvas.face(i%2?0xffefcf:0xfff9e9,pt(i,2.4,.78),pt(i+1,2.4,.78),[0,3.33,0]);
    if(i>0)canvas.face(0xffedce,pt(i,2.4,.78),pt(i+1,2.4,.78),pt(i+1,2.48,0),pt(i,2.48,0));
    if(i%2===0)canvas.beam(cream,pt(i,2.4,.76),pt(i,2.87,.01),.014,3);
  }
  canvas.face(0x675341,[-.65,.02,2.44],[.65,.02,2.44],[0,1.92,2.54]);
  for(const s of [-1,1])canvas.face(0xffe6bd,[s*.65,0,2.44],[0,1.92,2.54],[0,3.33,0],pt(s<0?0:1,2.4,.78));
  repeat(area,'Corturi clopot',canvas,m.leaf,bells).castShadow=true;
  mesh(area,'Lămpi joase',bulbs,m.lit);
  mesh(area,'Iluminare pe alee',glow,m.glow);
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
  for(const [name,x,z] of [['Cupola de nord',2.4,-83.9],['Cupola de sud',-11,13]]){
    const unit=group(root,edit,name,x,z);
    if(z<0){
      for(const k of [-1,1]){
        const cap=new T.Group();unit.add(cap);cap.position.x=k*3.13;
        vault(cap,m,4.91,true);
      }
    }else vault(unit,m,7.6,false);
  }
  const room=group(root,edit,'Tobogane și cupolă albă',233,83);
  vault(room,m,9.1,true);
  const b=new Batch(),lights=new Batch();
  // Luminile albastre ale cupolei de jocuri, vizibile prin portic.
  b.beam(0x152347,[0,.04,0],[0,.12,0],9,32,9,true);
  // Dale luminoase pătrate pe pardoseala cupolei.
  for(let j=-9;j<=10;j++)for(let i=-9;i<=9;i++){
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
    if([0,1,6,7,8,13].includes(i))continue;
    const a=tau*i/14;
    b.frame(6.6*Math.sin(a),6.6*Math.cos(a),a);
    lights.frame(6.6*Math.sin(a),6.6*Math.cos(a),a);
    b.box(iron,0,1.16,0,1.56,2.15,1);
    lights.box(i%2?0x267dff:0x52d5fa,0,1.53,-.51,1.31,.81,.053);
    b.box(iron,0,.98,-.6,1.55,.13,.79);
  }
  b.frame();lights.frame();
  // Coajă albă cu fâșie vitrată, portic, punct de acces și fotolii VR.
  const windows=new Batch();
  for(let i=0;i<16;i++){
    if(i===3||i===4)continue;
    const at=(i,y)=>[9.05*Math.cos(tau*i/16),y,9.05*Math.sin(tau*i/16)];
    windows.face(0x6498ab,at(i,.4),at(i+1,.4),at(i+1,2.63),at(i,2.63));
    b.face(cream,at(i,.06),at(i+1,.06),at(i+1,.4),at(i,.4));
    b.beam(cream,at(i,.4),at(i+1,2.63),.042);
  }
  mesh(room,'Geamurile cupolei',windows,new T.MeshStandardMaterial({vertexColors:true,
    transparent:true,opacity:.46,side:T.DoubleSide,roughness:.22,depthWrite:false}));
  b.box(0xefeee6,0,3.54,10.6,8.94,.37,4.94);
  for(const s of [-1,1]){
    b.box(iron,s*4.25,1.85,12.76,.24,3.7,.24);
    b.box(cream,s*3.43,1.56,10.67,1.77,3.12,3.99);
    b.box(0x101531,s*3.43,1.84,12.69,1.6,1.31,.1);
    lights.box(0x8075ff,s*3.43,1.9,12.76,1.4,.78,.05);
    b.box(0x192036,s*3.43,1.04,12.9,1.85,.14,.7);
    for(let i=0;i<5;i++){
      const x=s*(.12+i*.44);
      lights.box(i%2?0xa9d2fa:0x84f5fe,x,3.31,13.07,.31,.16,.07);
    }
  }
  b.box(0x192036,0,3.37,12.98,9,.79,.09);
  for(const x of [-1.6,1.6]){
    b.box(0x223447,x,.3,-5.27,2.68,.37,1.59);
    b.box(0x172d42,x,1.44,-5.88,2.37,2.34,.4);
    for(const s of [-1,1]){
      const u=x+s*.55;
      b.box(0x252948,u,.66,-5.19,.97,.45,.91);
      b.box(0x161b2a,u,1.42,-5.55,.92,1.39,.24);
      b.box(0x204c7d,u,1.94,-5.28,.6,.44,.32);
      for(const k of [-1,1])lights.box(0x45ebff,u+.428*k,1.24,-5.27,.048,1.18,.065);
    }
    for(let i=0;i<12;i++){
      const p=i=>[x-1.42+i*2.84/12,2.25+.49*Math.sin(i*Math.PI/12),-4.37];
      const q=i=>[p(i)[0],p(i)[1],-6.12];
      b.face(0x124b50,p(i),p(i+1),q(i+1),q(i));
      lights.beam(0x16f7b3,p(i),p(i+1),.07);
    }
  }
  const colors=[0xf1adbc,0xf8ccd2,0xf7b7c8,0xf0afbd];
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
      isles.face(0xb88c58,p(0,0,.09),p(i,5,.09),p(i+1,5,.09));
      isles.face(0xbeb9a8,p(i,5,.09),p(i,5.6,.09),p(i+1,5.6,.09),p(i+1,5,.09));
      lit.beam(lamp,p(i,5.2,.12),p(i+1,5.2,.12),.046);
    }
  }
  isles.box(iron,0,.73,0,7,1.4,5.4);
  for(const x of [-3.34,3.34])for(const z of [-2.57,2.57])isles.beam(iron,[x,.04,z],[x,3.4,z],.086);
  isles.box(iron,0,3.38,0,7.44,.22,5.72);
  lit.box(lamp,0,3.26,-2.81,7.42,.054,.09);
  mesh(center,'Insule, borduri și pavilion',isles,m.solid).castShadow=true;
  mesh(center,'Baghete',lit,m.lit);
  // La curbura redusă, lungimea desfășurată rămâne 33 de metri.
  const screen=group(root,edit,'Space Theater · ecran panoramic',120,11);
  const frame=new Batch(),ribbon=new Batch(),arc=.29,radius=33/arc;
  const p=(u,y,inset=0)=>{
    const a=arc*(u-.5);
    return [radius-(radius-inset)*Math.cos(a),y,(radius-inset)*Math.sin(a)];
  };
  for(let i=0;i<72;i++){
    const u=i/72,v=(i+1)/72;
    const strip=(target,tone,low,high,x)=>target.face(tone,p(u,low,x),p(v,low,x),p(v,high,x),p(u,high,x));
    strip(frame,iron,.12,10.68,-.19);
    strip(ribbon,0x941b44,.33,8.49,0);
    strip(ribbon,0xffdac7,8.66,10.42,0);
    if(i%3!==0&&i>1&&i<70)strip(frame,0x9b1740,8.94,10.1,.06);
    for(let j=0;j<6;j++){
      const y=t=>.41+j*1.23+.6*Math.sin(t*17+j*1.77)*Math.sin(t*Math.PI);
      const h=t=>.29+.48*Math.cos(t*14-j*2.1)**2;
      ribbon.face([0xff394f,0xfe9576,0xfff0df,0xffc6ba,0xff6e7c,0x772754][j],
         p(u,y(u),.067),p(v,y(v),.067),p(v,y(v)+h(v),.067),p(u,y(u)+h(u),.067));
    }
    if(i%6===0){
      frame.beam(iron,p(u,.05,-.42),p(u,10.6,-.42),.173,6);
      frame.beam(iron,p(u,.2,-.4),p(v+.069,10.6,-.4),.065);
    }
    for(const y of [.29,8.56,10.48])ribbon.beam(0x998fff,p(u,y),p(v,y),.075);
  }
  for(const side of [0,1]){
    frame.beam(iron,p(side,.05,-.08),p(side,10.52,-.08),.5,8,.91,true);
    for(let i=0;i<21;i++){
      const y=i*.5+.32;
      ribbon.beam(0xff3896,p(side,y,-.08),p(side,y+.105,-.08),.56+i*.021,8);
    }
  }
  frame.box(iron,2,.34,0,7,.64,3.74);
  frame.box(0x161a31,2.81,1.25,0,.93,1.29,4.37);
  for(const s of [-1,1])for(let i=0;i<4;i++)frame.box(0x191729,2.63,.43+i*.82,3.79*s,1.2,.81,1.07);
  ribbon.box(0xf7ab8f,3.3,1.81,0,.087,.073,4.31);
  mesh(screen,'Spatele ecranului și montanți',frame,m.solid).castShadow=true;
  mesh(screen,'Unde de culoare',ribbon,m.lit);
}
