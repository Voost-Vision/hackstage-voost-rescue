import * as T from 'three';
import {Batch,mesh,pose,repeat} from './sectors/edge/geometry.js';
import loc from './analiza/fronturi.json' with {type:'json'};

const iron=0x171820,cream=0xe6e1d7,oak=0xb88a59,orange=0xe68825;
const dark=0x283038,steel=0x8e9397,glass=0x253543,sides=[-1,1];
const point=k=>loc[k].xyz;
// Toate măsurătorile sunt ale acoperișurilor. Profilele comerciale și textele
// de pe vitrine sunt înlocuite prin grafisme procedurale fără mărci.
function moduleAt(parent,m,edit,label,x,z,build){
  const node=new T.Group();
  node.position.set(x,0,z);parent.add(node);edit(label,node);
  const solid=new Batch(),lit=new Batch(),trim=new Batch(),contact=new Batch(),pool=new Batch();
  build(solid,lit,trim,contact,pool);
  mesh(node,'Pereți și pergolă',solid,m.solid).castShadow=true;
  mesh(node,'Lumină de contur',lit,m.lit);
  mesh(node,'Finisaje și mobilier',trim,m.paint);
  mesh(node,'Umbră sub cornișă',contact,m.shade);
  mesh(node,'Reflexii pe trotuar',pool,m.glow);
  return node;
}
function bar(b,l,d,shade,pool,w,h,base,glow){
  b.box(base,0,1.59,2.64,w,3.18,5.08);
  b.box(glass,0,1.71,.067,w-.28,2.67,.106);
  const bays=Math.ceil(w/2.5);
  for(let i=0;i<bays;i++){
    const u=w*((i+.5)/bays-.5);
    d.box(iron,u,2.84,-.137,w/bays-.11,.67,.12);
    for(let j=0;j<4;j++)l.box(cream,u,2.64+.129*j,-.21,w/bays*(.72-.116*(i*j%4)),.033,.026);
    d.box(steel,u,1.29,-.16,w/bays-.12,.046,.15);
    if(i===bays-1)continue;
    for(let k=0;k<8;k++){
      const v=u+(.5-k/7)*w/bays*.72;
      const c=[0x884431,0x346052,0xe4c687,0x9b272e][(k+i)%4];
      d.box(c,v,1.58,-.12,.121,.4,.118);
      d.box(0xc3b082,v,1.83,-.12,.06,.12,.06);
      d.box(cream,v,1.55,-.181,.12,.088,.012);
    }
    b.box(base,u,.58,-.34,w/bays-.05,1.13,.77);
    b.box(oak,u,1.161,-.37,w/bays-.025,.082,.97);
    for(let k=0;k<6;k++)l.box(glow,u+(.5-k/5)*w/bays*.82,.64,-.74,.043,.66,.05);
  }
  for(let j=0;j<=bays;j++)b.box(iron,w*(j/bays-.5),h*.5,-.05,.113,h,.144);
  l.box(0xffc284,0,3.03,-.35,w-.3,.073,.15);
  shade.floor(0xffffff,0,.048,1.6,w*1.52,10);
  pool.floor(glow,0,.05,-.36,w,5.92);
}
function pergola(b,d,y,w,z,t,color){
  for(const s of sides){
    b.box(color,s*w*.5,y,z,.157,.21,t);
    b.box(color,0,y,z+s*t*.5,w,.21,.157);
  }
  for(let i=0;i<w*2.15;i++)d.box(color,.12+i*.46-w/2,y+.018,z,.073,.11,t);
}
function tables(parent,m){
  const base=new Batch(),trim=new Batch(),shadow=new Batch(),places=[];
  base.box(0x41404a,0,.059,0,.53,.092,.53);
  base.box(0x606266,0,.419,0,.068,.8,.068);
  base.box(0xefe9d9,0,.855,0,.826,.072,.804);
  for(const s of sides){
    base.box(iron,0,.26,.671*s,.364,.49,.322);
    base.box(0x858688,0,.512,.672*s,.405,.035,.4);
    base.box(0x97928a,0,.758,.874*s,.406,.432,.032);
    for(let i=0;i<5;i++)trim.box(0xbcb8b1,i*.081-.162,.742,.901*s,.038,.44,.027);
  }
  shadow.floor(0xffffff,0,.047,0,2.85,3.38);
  for(const [a,n] of [[-60,4],[-34,5],[-5,4],[12,7],[59,18],[102,9]]){
    for(let j=0;j<n;j++){
      const x=a+2.01*j;
      const z=-119.135+.09*Math.sin(x*3);
      if([-59,-46,-34,-22,-9,4,22,32,56,71,99,130,148].some(k=>Math.abs(k-x)<1.64))continue;
      places.push(pose(x,0,z,.092*Math.sin(x*.81),1,1,1,j%3?0xfff8ef:0x9cb6ba));
    }
  }
  repeat(parent,'Mesele de lângă frontul nordic',base,m.solid,places).castShadow=true;
  repeat(parent,'Spătare de terasă',trim,m.paint,places);
  repeat(parent,'Umbrele meselor',shadow,m.shade,places);
}
export function storefronts(root,m,edit){
  const summer=new T.Group();root.add(summer);
  moduleAt(summer,m,edit,'Galeria cu lamele bicolore',10.26,-100.97,(b,l,d,shade,pool)=>{
    const w=point('dungi_cornisa_est')[0]-point('dungi_cornisa_vest')[0];
    const h=(point('dungi_cornisa_est')[1]+point('dungi_cornisa_vest')[1])*.5;
    bar(b,l,d,shade,pool,w,h,iron,0xffb358);
    b.box(iron,0,3.28,3.41,w,.29,7.49);
    for(const s of sides){
      b.box(0x281e28,s*(w/2-.08),3.29,3.43,.16,6.58,7.12);
      b.box(iron,s*(w/2-.115),4.76,.12,.25,3.4,.51);
      for(const f of [-1,1]){
        const x=s*(w/2-.51)+f*.27;
        b.box(f>0?orange:cream,x,4.92,-.15,.539,2.61,.111);
      }
    }
    b.box(0x311a2c,-.75,4.81,5.62,w+1.49,3.68,3.21);
    b.box(0xe7d2ab,-.75,6.71,5.76,w+1.5,.15,3.06);
    b.box(iron,0,4.13,.19,w-.58,1.55,.09);
    l.box(0xffd891,0,3.83,.11,w-2.37,.057,.063);
    for(let j=-4;j<=4;j++){
      d.box(0x36434a,j*.823,5.19,.137,.064,1.18,.071);
      d.box(0x222029,j*.823,5.76,.137,.824,.073,.068);
      l.box(0xf8cd94,j*.823,3.61,-.097,.49,.159,.05);
    }
    pergola(b,d,h,w,1.2,2.79,iron);
    b.box(iron,7.54,1.82,3.29,4.83,3.64,6.42);
    b.box(steel,7.56,3.43,-.14,4.93,.16,2.37);
    l.face(0xffc47a,[6.7,2.5,-.02],[8.56,2.5,-.02],[7.8,1.22,-.02]);
  });
  moduleAt(summer,m,edit,'Pavilionul argintiu',29.73,-102.42,(b,l,d,shade,pool)=>{
    const w=point('argint_cornisa_est')[0]-point('argint_cornisa_vest')[0]-.42;
    const h=point('argint_cornisa_vest')[1],u=point('argint_acoperis_vest')[1];
    bar(b,l,d,shade,pool,w,h,0x636e72,0x4efab3);
    b.box(steel,0,3.48,3.51,w,.53,7.24);
    b.box(0xa6a6a1,0,3.794,3.51,w+.21,.13,7.42);
    b.box(0x515459,0,4.99,3.45,w-.82,2.45,2.18);
    for(let k=0;k<84;k++){
      const x=(k/83-.5)*(w-.72);
      d.box(k%2?0xa9a9a4:0xd9d3c7,x,5.14,2.301,.127,u-h-.02,.13);
    }
    for(const s of sides){
      b.box(dark,s*w*.5,1.67,3.3,.102,3.35,6.87);
      for(let j=0;j<8;j++){
        const z=4.05+j*.369;
        d.box(iron,s*(w/2+.074),.81,z,.065,1.67,.09);
        l.box(0x25cf9e,s*(w/2+.125),.98,z,.052,1.07,.08);
      }
      for(let j=0;j<3;j++){
        const x=s*(4.42+j*.541);
        l.box(j%2?cream:0x34d46e,x,5.18,2.188,.407,.54+.9*(j%2),.098);
      }
    }
    pergola(b,d,u,w-.56,3.43,2.48,steel);
    b.box(0x181616,3.54,1.56,-.114,4.18,3.15,.44);
    d.box(0x252731,3.74,1.52,-.345,3.29,1.84,.086);
  });
  moduleAt(summer,m,edit,'Pergola portocalie',25.46,-132.19,(b,l,d,shade,pool)=>{
    const w=point('portocaliu_est')[0]-point('portocaliu_vest')[0],h=6.67;
    const color=0xcc651f;
    // Un stand de modă și unul de mâncare se află deja în spatele terasei.
    b.box(0x292831,0,1.57,.14,w-.34,3.14,4.7);
    b.box(0x725046,0,3.21,0,w,.23,5.02);
    for(const s of sides){
      b.box(color,0,3.9,s*2.42,w,1.31,.156);
      b.box(color,s*(w/2-.068),3.9,0,.144,1.31,4.9);
      for(const a of sides)b.box(color,s*(w/2-.126),h*.5,a*2.42,.214,h,.19);
    }
    for(let i=0;i<6;i++){
      const x=-4.6+1.85*i;
      b.box(dark,x,3.97,.27,.12,1.29,.12);
      b.box(0xe9e3ce,x,4.63,.27,.94,.062,.61);
      l.box(0xffa43a,x,6.31,.8,.12,.146,.11);
    }
    l.box(0xffa462,0,3.13,2.53,w,.06,.038);
    b.box(color,0,h-.23,2.49,w,.45,.185);
    pergola(b,d,h,w,0,4.93,dark);
    pool.floor(0xffa32f,0,.065,3.76,10,7);
    shade.floor(0xffffff,0,.061,0,w*1.21,7.9);
  });
  tables(summer,m);
  return state=>summer.visible=state.edition==='park';
}
