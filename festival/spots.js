import repere from './analiza/repere.json' with {type:'json'};
import * as T from 'three';
import {Batch,mesh,pose,repeat,tau} from './sectors/edge/geometry.js';

const iron=0x203047,glass=0x102032,ivory=0xffecd4,wood=0xb36a40;
const amber=0xffba57,coral=0xff534d,mint=0x55ffe9,ice=0x71a1ff,pink=0xf452af;
const signs=[-1,1];

// Rotim toate straturile unei piese în jurul aceluiași pivot de montaj.
function piece(parent,m,edit,label,x,z,make){
  const node=new T.Group();
  node.position.set(x,0,z);parent.add(node);edit(label,node);
  const b=new Batch(),lit=new Batch(),pools=new Batch(),shade=new Batch();
  const update=make(b,lit,pools,shade,node,m);
  mesh(node,'Construcție',b,m.solid).castShadow=true;
  mesh(node,'Tuburi și lămpi',lit,m.lit);
  if(pools.xyz.length)mesh(node,'Lumină pe sol',pools,m.glow);
  if(shade.xyz.length)mesh(node,'Contact',shade,m.shade);
  return update;
}
function consoleDJ(b,lit,y,z,color) {
  b.box(iron,0,y+.54,z,3.8,1.08,1.06);
  for(const s of signs){
    b.box(glass,s*1.04,y+1.12,z,1.3,.14,.8);
    b.beam(0x646e79,[s*1.04,y+1.2,z],[s*1.04,y+1.24,z],.3,18,.3,true);
    for(let i=0;i<3;i++) {
      b.box(0x111627,3.48*s,y+.43+i*.82,z,1.12,.8,1);
      const ax=d=>[3.48*s,y+.43+i*.82,z+d];
      b.beam(0x384653,ax(.5),ax(.55),.32,12,.213,true);
      b.beam(glass,ax(.56),ax(.581),.13,10,.13,true);
    }
  }
  for(let i=-9;i<=9;i++)lit.box(color,i*.18,y+.56,z+.55,.114,.19+.64*Math.cos(i*.79)**2,.043);
}
function vehicle(b,lit,color) {
  b.box(iron,0,.59,0,11.86,.42,2.38);
  b.box(color,0,1.97,0,11.98,2.53,2.54);
  b.box(ivory,0,3.25,0,11.97,.14,2.57);
  for(const s of signs){
    for(let i=0;i<9;i++){
      const x=-5.31+i*1.33;
      b.box(glass,x,2.42,s*1.284,1.23,1.29,.047);
      b.box(0x38536b,x,2.75,s*1.31,1.22,.19,.012);
    }
    b.box(glass,s*6.01,2.3,0,.07,1.49,2.42);
    b.box(iron,s*6.03,.82,0,.11,.22,2.59);
    for(const k of signs)lit.box(s>0?ivory:coral,6.04*s,1.23,.89*k,.13,.21,.46);
    lit.box(ivory,0,1.52,s*1.29,11.84,.086,.057);
    for(const x of [-4.06,-2.61,4.2]){
      const axle=d=>[x,.56,s*d];
      b.beam(0x161b23,axle(.98),axle(1.34),.56,16,.56,true);
      b.beam(0x8e9ba8,axle(1.35),axle(1.39),.325,12,.325,true);
      b.beam(iron,axle(1.395),axle(1.41),.167,8,.167,true);
    }
  }
}
function bus(b,lit,pools,shade,node,m) {
  vehicle(b,lit,0xd53549);
  b.box(0xf0563d,0,3.54,0,12.16,.52,2.88);
  for(const s of signs){
    for(let i=-6;i<=6;i++)b.box(iron,i*.98,4.3,s*1.37,.054,1.01,.058);
    lit.box(amber,0,4.81,s*1.37,11.93,.077,.081);
    for(const k of signs)b.box(iron,s*5.87,5.43,k*1.27,.14,3.61,.14);
    b.box(iron,s*5.87,7.23,0,.22,.21,3.44);
    lit.box(coral,s*5.86,5.6,1.37,.08,3.2,.063);
    for(let i=0;i<7;i++)lit.box(i%2?mint:amber,s*(1+i*.7),6.94,1.46,.21,.25,.4);
  }
  for(let i=0;i<14;i++)b.box(i%2?0xa33046:0xf46d45,(i-6.5)*.88,7.38,0,.88,.13,3.75);
  consoleDJ(b,lit,3.81,.48,mint);
  const bar=new Batch();bar.box(ivory,0,.5,0,.31,1,.08);
  const bars=repeat(node,'Ritm de lumină',bar,m.lit,Array.from({length:25},(_,i)=>pose((i-12)*.4,1.78,1.39,0,1,1,1,i%3?amber:mint)));
  bars.userData.noExport=true;bars.frustumCulled=false;
  shade.floor(0xffffff,0,.11,0,19,8);
  pools.floor(coral,0,.12,3,18,8);
  const matrix=new T.Matrix4();
  return time=>{
    for(let i=0;i<25;i++){
      const h=.14+1.13*(.5+.5*Math.sin(i*.72+time*5))*(.8+.2*Math.cos(time*7-i));
      bars.setMatrixAt(i,matrix.makeScale(1,h,1).setPosition((i-12)*.4,1.78,1.39));
    }
    bars.instanceMatrix.needsUpdate=true;
  };
}
function eclipse(b,lit,pools,shade) {
  b.box(iron,0,.5,0,14.4,.94,6.5);
  b.box(glass,0,3.67,-2.86,11.92,5.38,.38);
  for(let ring=0;ring<6;ring++) {
    const radius=2.14+.59*ring;
    const p=i=>[radius*Math.cos(i*tau/96),3.24+radius*Math.sin(i*tau/96),-2.2+ring*.43];
    for(let i=-7;i<55;i++){
      b.beam(iron,p(i),p(i+1),.18,6);
      if(i%8===7)continue;
      const front=([x,y,z])=>[x,y,z+.17];
      lit.beam([amber,coral,pink,0xbd62f5,ice,mint][ring],front(p(i)),front(p(i+1)),.096,5);
    }
  }
  b.beam(0x060813,[0,3.24,-2.51],[0,3.24,-2.02],2,48,2,true);
  for(const s of signs){
    for(let i=0;i<4;i++){
      const x=s*(5.17+.52*i);
      b.box(iron,x,2.86,-1,.49,4.6,2.9);
      lit.box(i%2?mint:pink,x,3.23,.52,.16,3.6,.15);
    }
    pools.floor(s>0?pink:ice,s*3,.1,4,12,10);
  }
  consoleDJ(b,lit,.98,1.88,pink);
  for(let i=0;i<3;i++)lit.box(i===1?pink:ice,0,.25+i*.26,3.27,14.3,.053,.06);
  shade.floor(0xffffff,0,.08,0,19,11);
}
function garden(b,lit,pools,shade) {
  b.box(wood,0,.32,0,10.64,.6,6.7);
  for(const x of [-4.86,-2.5,0,2.5,4.86])b.box(iron,x,3,-3,.22,6,.22);
  for(let i=-21;i<=21;i++){
    const x=i*.24,y=3.41+.36*Math.cos(i*.56);
    b.box(i%3?wood:0x864028,x,y,-2.86,.167,2*y-1.28,.17);
    lit.box(i%3?amber:coral,x,y*1.84,-2.73,.14,.38,.16);
  }
  for(const s of signs) {
    b.box(iron,4.86*s,3,2.62,.22,6,.22);
    b.box(iron,4.86*s,5.98,-.25,.25,.22,6.2);
    for(const z of [4.6,7.5,10.4]) {
      const p=y=>[s*4.29,y,z];
      b.beam(0x864924,p(.07),p(.53),.45,12,.54,true);
      b.beam(wood,p(.53),p(1),.54,12,.45,true);
      for(const y of [.24,.76])b.beam(iron,p(y),p(y+.06),.527,12);
      b.beam(0xc79150,p(1),p(1.1),.64,16,.64,true);
      lit.beam(amber,p(1.21),p(1.36),.084,6,.052,true);
    }
  }
  for(let i=-10;i<=10;i++)b.box(wood,i*.5,6.18,0,.21,.21,6.89);
  for(let j=0;j<4;j++)for(let i=-8;i<8;i++){
    const p=i=>[i*.61,5.16+i*i*.012,-1.8+j*1.5];
    b.beam(iron,p(i),p(i+1),.026);
    const [x,y,z]=p(i);lit.box(ivory,x,y-.085,z,.115,.18,.115);
  }
  consoleDJ(b,lit,.64,1.65,amber);
  shade.floor(0xffffff,0,.08,0,14,9);
  pools.floor(amber,0,.1,4,14,13);
}
function rink(b,lit,pools) {
  // Două semicercuri și două linii drepte paralele.
  const path=[];
  for(const s of signs)for(let i=0;i<=24;i++) {
    const a=Math.PI*(i/24-.5);
    path.push((r,y)=>[s*(6+r*Math.cos(a)),y,s*r*Math.sin(a)]);
  }
  for(let i=0;i<path.length;i++){
    const p=path[i],q=path[(i+1)%path.length];
    b.face(0x245084,[0,.087,0],p(7,.087),q(7,.087));
    for(const [j,color] of [0xf8ece1,0x21a4ab,0xe68c47,0xc6446b,0xffdb9c].entries()){
      const r=7+j,y=.087;
      b.face(color,p(r,y),q(r,y),q(r+1,y),p(r+1,y));
    }
    if(i===24)continue;
    b.beam(iron,p(12,.08),p(12,1.12),.068);
    b.beam(iron,p(12,.36),q(12,.36),.04);
    lit.beam(i%25<12?pink:mint,p(12,1.1),q(12,1.1),.066);
    if(i%6===0){
      b.beam(iron,p(12,.08),p(12,4.2),.098);
      lit.beam(ivory,p(12,4.2),q(12,4.2),.081);
      const [x,,z]=p(11,0);pools.floor(ice,x,.113,z,9,10);
    }
  }
  for(let i=-4;i<=4;i++)lit.floor(i%2?pink:ice,i*1.52,.092,0,.58,2+.99*Math.cos(i));
}
function games(b,lit,pools,shade) {
  // Patru pavilioane fără însemne. Activitățile sunt sugerate prin recuzită.
  for(let i=0;i<4;i++){
    const x=i*12-18,accent=[ice,mint,pink,amber][i];
    for(const batch of [b,lit,pools,shade])batch.frame(x,0);
    b.box(iron,0,.23,0,10,.44,5.8);
    b.box(0x22394a,0,2.33,-2.64,9.96,4.12,.45);
    for(const s of signs){
      b.box(iron,s*4.84,2.5,0,.23,4.96,5.7);
      lit.box(accent,s*4.84,2.5,2.87,.19,4.96,.14);
      b.box(0x485261,s*3.1,.94,1.85,3.1,1,.75);
      lit.box(accent,s*3.1,1.47,1.85,3.17,.063,.8);
    }
    for(let k=-3;k<=3;k++){
      const x=k*1.24;
      b.box(i===1?0x18544e:0x30374f,x,2.13,-1.85,1.14,2.87,.56);
      lit.box(accent,x,2.5,-1.55,.97,1.08,.06);
      if(i===0)b.box(iron,x,1.7,-1.27,1.02,.16,.71);
      else if(i===1)b.beam(0x466327,[x-.41,1.8,-1.42],[x+.26,2.83,-1.41],.082);
      else for(let j=-1;j<=1;j++)b.box(iron,x+j*.24,2.59,-1.5,.1,.4+.39*Math.abs(j),.068);
    }
    b.box(accent,0,5.09,0,10.36,.41,6.54);
    for(let k=-4;k<=4;k++)lit.box(accent,k*1.06,4.83,3.23,.98,.18,.13);
    shade.floor(0xffffff,0,.08,0,14,10);
    pools.floor(accent,0,.11,3.5,9,7);
  }
}

function goals(b,lit){
  for(let i=-5;i<=5;i++)b.floor(i%2?0x4a804c:0x588f59,i*4,.081,0,4,26);
  for(const s of signs){
    b.floor(ivory,s*20,.091,0,.1,23);
    b.floor(ivory,0,.091,s*11.5,40,.1);
    b.floor(ivory,s*15,.09,0,.09,11);
    for(const k of signs){
      b.floor(ivory,s*17.5,.09,k*5.5,5,.09);
      b.box(ivory,s*20,1,k*2,.1,2,.1);
      b.box(iron,s*21.5,3,k*12,.18,6,.18);
      lit.box(ivory,s*21.5,6,k*12,1.2,.26,.45);
    }
    b.box(ivory,s*20,2,0,.1,.1,4);
    for(let j=-8;j<=8;j++)b.beam(0xdad7ca,[s*20,2,j*.25],[s*21.1,.08,j*.25],.019,3);
  }
  b.floor(ivory,0,.09,0,.1,23);
  const p=k=>[3*Math.cos(k*tau/32),.107,3*Math.sin(k*tau/32)];
  for(let i=0;i<32;i++)b.beam(ivory,p(i),p(i+1),.045);
}

function cable(dx,dz,high,low) {
  return (b,lit,pools,shade,node,m)=>{
    for(const [x,z,h] of [[0,0,high],[dx,dz,low]]) {
      for(const s of signs)for(const k of signs){
        const p=y=>[x+1.85*s,y,z+1.85*k];
        b.beam(iron,p(0),p(h+1),.18,6);
        for(let i=0;i<5;i++){
          const [a,y,c]=p(.13+h*i/5);
          b.beam(0x267dc7,[a,y,c],[x-1.85*s,y+h/5,c],.124);
          b.beam(0x2764a7,[a,y,c],[a,y+h/5,z-1.85*k],.104);
        }
        lit.beam(ice,p(1),p(h-.4),.065);
      }
      b.box(0x1052b1,x,h-1.7,z,4.56,2,4.57);
      b.box(0x16568c,x,h+1.16,z,5.08,.29,5.06);
      lit.box(mint,x,h+1.32,z,5.12,.12,5.11);
      for(const s of signs){
        b.face(0xffbf17,[x+2*s,h+1.4,z-2.5],[x+5*s,h+.54,z+1.6],[x+2*s,h+1.4,z+2.5]);
        b.beam(iron,[x+5*s,h+.54,z+1.6],[x+1.85*s,h-2,z+1.85],.09);
      }
      shade.floor(0xffffff,x,.078,z,11,11);
      pools.floor(ice,x,.113,z,8,10);
    }
    const p=(u,d)=>[dx*u+d,high+(low-high)*u-9*u*(1-u),dz*u];
    for(const d of [-.68,.68]){
      for(let j=0;j<28;j++)b.beam(iron,p(j/28,d),p((j+1)/28,d),.047);
    }
    const trolley=new Batch();
    trolley.box(iron,0,-.17,0,1.67,.43,.48);
    trolley.box(amber,0,-.49,0,1.56,.18,.5);
    const car=mesh(node,'Cărucior de recuzită',trolley,m.lit);
    car.userData.noExport=true;
    return t=>car.position.fromArray(p(.5-.425*Math.cos(t*.32),0));
  };
}
function terminal(b,lit,pools,shade,node,m) {
  b.floor(0x75726c,0,.045,0,132,103);
  b.floor(0x868379,-29,.055,0,51,51);
  const p=k=>[-29+20*Math.sin(k*tau/64),.1,20*Math.cos(k*tau/64)];
  for(let i=0;i<64;i++){
    b.face(ivory,p(i),p(i+1),[-29+.97*(p(i+1)[0]+29),.1,.97*p(i+1)[2]],[-29+.97*(p(i)[0]+29),.1,.97*p(i)[2]]);
    if(i%4===0)lit.box(amber,p(i)[0],.28,p(i)[2],.51,.45,.51);
  }
  for(const s of signs)b.floor(ivory,-29+5.4*s,.085,0,2,18);
  b.floor(ivory,-29,.085,0,9,2);
  const bodies=new Batch(),lamps=new Batch(),coaches=[];
  vehicle(bodies,lamps,0x369499);
  for(let j=0;j<7;j++){
    const z=(j-3)*12;
    if(j!==4)coaches.push(pose(24,0,z,-.52));
    for(const mat of [b,lit,pools,shade])mat.frame(24,z,-.52);
    for(const s of signs)b.floor(ivory,0,.08,2.38*s,16,.21);
    shade.floor(0xffffff,0,.089,0,16,6.6);
  }
  repeat(node,'Autocare',bodies,m.paint,coaches).castShadow=true;
  repeat(node,'Faruri',lamps,m.lit,coaches);
  for(const mat of [b,lit,pools,shade])mat.frame();
  for(let i=-5;i<=5;i++){
    const z=i*8;
    b.box(iron,46,2.42,z,.4,4.84,.5);
    b.box(0xe4ddca,46,4.94,z,10.2,.27,7.88);
    b.box(wood,43,.48,z,1.1,.96,5.75);
    lit.box(ivory,40.86,4.87,z,.18,.31,7.82);
    pools.floor(amber,42,.08,z,16,15);
  }
}

// Exponate sezoniere. Pozițiile de filmare sunt aproximative.
function lawnTower(b,lit,pools,shade,node){
  node.scale.set(.83,repere.acoperis_albastru.xyz[1]/11.075,.89);
  const blue=0x0456ad, gold=0xffdb42;
  b.box(blue,0,5.75,0,7,10.94,5.9);
  b.box(0x073f8c,0,10.78,0,8.64,.59,6.52);
  b.box(gold,0,.63,0,8.33,.99,6.12);
  for(const s of signs){
    b.beam(blue,[3.46*s,1,0],[3.46*s,11.02,0],2.96,16,2.96,true);
    for(let i=0;i<17;i++){
      const x=(i-8)*.55;
      const z=3.03-.1*Math.max(0,Math.abs(x)-3.4);
      lit.box([0xfd3e54,0x307bd1,0xffcb32][i%3],x,4.87,s*z,.064,6.5+.82*Math.sin(i*.68),.086);
    }
    for(const k of signs){
      const corner=[s*9.88,.18,k*5.45];
      b.beam(iron,[s*4.4,10.3,k*2.15],corner,.046);
      b.face(0xffda4a,[s*4.52,10.12,k*2.93],[s*7.54,5.16,k*4.21],[s*4.52,6.5,k*3.13]);
      b.face(0xffe071,[s*7.54,5.16,k*4.21],corner,[s*4,2.15,k*3.34]);
      b.beam(0xb3b6c8,[s*3.3,11.06,k*1.1],[s*3.3,13.07,k*1.1],.12);
    }
    b.box(0xb3b6c8,0,13.07,1.1*s,6.87,.26,.23);
    for(let i=0;i<7;i++){
      const x=(i-3)*1.59;
      b.box(wood,x,.52,6.2*s,1,.15,1.63);
      b.beam(wood,[x,.42,6.21*s],[x,1.31,5.22*s],.41,4);
      for(const k of signs)b.box(iron,x+.4*k,.27,6.2*s,.08,.54,1.18);
    }
    pools.floor(0xffba57,5*s,.078,0,10,16);
  }
  shade.floor(0xffffff,0,.072,0,19,14);
}

function train(b,lit,pools,shade){
  const blue=0x143483,red=0xc62937;
  for(let i=0;i<5;i++){
    const x=6.2-i*3.23;
    const w=i?2.8:3.2;
    b.box(iron,x,.42,0,3.32,.19,1);
    b.box(i%2?ivory:blue,x,.83,0,w,.68,1.5);
    b.box(red,x,1.13,0,w+.08,.094,1.56);
    for(const s of signs){
      for(const k of signs){
        const p=r=>[x+k*.89,.342,s*r];
        b.beam(0x11151e,p(.56),p(.83),.31,12,.31,true);
        b.beam(0xc0c6d6,p(.83),p(.85),.18,10,.18,true);
      }
      for(let j=0;j<(i?4:2);j++){
        const xx=x-1.29+j*.86;
        b.box(blue,xx,1.64,.71*s,.086,1.05,.081);
        lit.box(0x91ceff,xx,1.66,.758*s,.038,1,.046);
        if(j<3&&i)b.box(red,xx+.38,1.26,0,.49,.21,1.31);
      }
      lit.box(0xff6067,x,.61,.754*s,w,.057,.042);
      lit.box(0x406dff,x,1.07,.79*s,w,.071,.04);
    }
    const a=i?x:x-.85;
    b.box(blue,a,2.17,0,i?2.97:1.55,.18,1.68);
    for(let k=0;k<(i?10:5);k++)for(const s of signs)
      lit.box(0xadceff,a+(k-(i?4.5:2))*.29,2.32,.78*s,.102,.136,.11);
    if(!i){
      b.beam(blue,[x-.15,1.28,0],[x+1.62,1.28,0],.57,12,.57,true);
      for(let k=0;k<4;k++)lit.beam(0x4681ff,[x+.41*k,1.28,0],[x+.41*k+.044,1.28,0],.581,12);
      lit.beam(amber,[x+1.62,1.29,0],[x+1.69,1.29,0],.34,12,.34,true);
      b.beam(red,[x+1.14,1.72,0],[x+1.14,2.19,0],.115,8,.21,true);
      b.box(red,x+1.62,.49,0,.46,.25,1.64);
    }
    shade.floor(0xffffff,x,.078,0,5,3);
    pools.floor(ice,x,.088,0,5,5);
  }
}

export function experiences(root,m,edit) {
  const park=new T.Group(),july=new T.Group();root.add(park,july);
  const animations=[];
  function add(name,x,z,make,parent=root) {
    const update=piece(parent,m,edit,name,x,z,make);
    if(update)animations.push(update);
  }
  add('The Bus · pupitru pe acoperiș',-111,-33,bus);
  add('Eclipse · scenă pe arc',229,-97,eclipse);
  add('Domeniile Mitroi · pergolă',-92,-152,garden);
  add('Jocuri, terarii, tatuaje și împletituri',-174,-33,games);
  add('Tiroliana de lângă scenă',169,-182,cable(78,104,28,12));
  add('Tiroliana peluzei',-78,-33,cable(46,51,19,10),july);
  add('Fântâna sferică și copertinele',242,172,fountain);
  add('Autocare și platformă circulară',-399,-305,terminal);
  add('Pista cu role',-224,-18,rink,park);
  add('Terenul de minifotbal',-90,127,goals,park);
  add('Magazinul sezonier',261.5,-135,marketHall);
  const [px,,pz]=repere.acoperis_albastru.xyz;
  add('Pavilion albastru cu vele',px,pz,lawnTower,park);
  add('Trenulețul promenadei',200,53,train,park);
  return (t,state)=>{
    park.visible=state.edition==='park';july.visible=!park.visible;
    for(const animate of animations)animate(t);
  };
}

// Sfera ajurată și bazinul din fotografiile de vară, cu desen propriu.
function fountain(b,lit,pools,shade,node,m){
  const silver=0x9ca5ad;
  const p=(u,r,y)=>[Math.cos(tau*u/48)*r,y,Math.sin(tau*u/48)*r];
  b.beam(0xac8a75,[0,.04,0],[0,.105,0],7.93,64,7.93,true);
  b.beam(0xf8efe4,[0,.1,0],[0,.72,0],6.9,48,6.91,true);
  lit.beam(0xe70848,[0,.72,0],[0,.79,0],6.56,48,6.56,true);
  const ball=new Batch(),stream=new Batch();
  // Îmbinări decalate pe latitudini, cu muchii unice între noduri.
  const point=(i,j)=>{
    i=(i+24)%24;
    const a=tau*(i+.48*(j%2)+.18*Math.sin(i*17+j*4))/24;
    const q=Math.PI*((j+(j===0||j===16?0:.26*Math.cos(i*25-j*14)))/16-.5);
    return [4.15*Math.cos(a)*Math.cos(q),5.04+4.15*Math.sin(q),4.15*Math.sin(a)*Math.cos(q)];
  };
  for(let i=0;i<24;i++)for(let j=0;j<16;j++){
    const color=[0x4c2854,0xc43876,0x714763,0x874978][(i+j)%4];
    ball.beam(color,point(i,j),point(i,j+1),.072,4);
    if(j>0)ball.beam(color,point(i,j),point(i+1,j),.065,4);
    if(j>0&&j<15)ball.beam(color,point(i,j),point(i+(j%2?1:-1),j+1),.059,4);
  }
  for(let i=0;i<48;i++){
    for(const y of [1.01,1.66])b.beam(silver,p(i,6.83,y),p(i+1,6.83,y),.038,5);
    if(i%2===0)b.beam(silver,p(i,6.83,.72),p(i,6.83,1.68),.044,5);
    if(i%3===0){
      const h=1.44+.51*Math.cos(i*2.35);
      stream.beam(0xffdfdf,p(i,5.76,.01),p(i,5.58,h),.09,6,.037);
      for(let j=0;j<7;j++){
        const a=tau*j/7;
        stream.beam(0xffb3bc,p(i,5.58,h),p(i+.48*Math.cos(a),5.59+.31*Math.sin(a),h*.64),.034,3,.01);
      }
    }
    lit.beam(0xffb92b,p(i,4.2,4.1),p(i+.92,4.2,4.1),.24,6);
    for(const y of [3.71,4.48])lit.beam(0xfff0cc,p(i,4.16,y),p(i+1,4.16,y),.082);
    lit.beam(pink,p(i,6.62,.73),p(i+1,6.62,.73),.061);
  }
  mesh(node,'Sferă ajurată',ball,m.lit);
  const water=mesh(node,'Jeturi',stream,m.lit);
  water.position.y=.79;water.userData.noExport=true;
  shade.floor(0xffffff,0,.112,0,20,20);
  pools.floor(0xff154e,0,.119,0,23,23);
  for(let k=0;k<2;k++){
    const x=(k-.5)*8;
    const h=(dx,z)=>[x+dx,4.71+2.16*(1-Math.abs(dx)/4),z];
    for(const s of signs){
      b.face(0xfffdf5,h(s*4,-38),h(0,-38),h(0,-20),h(s*4,-20));
      lit.beam(0xffdda2,h(s*4,-38),h(s*4,-20),.047);
      for(const z of [-38,-29,-20]){
        if(k===0||s>0)b.beam(silver,[x+s*4,0,z],h(s*4,z),.088);
        b.beam(silver,h(4*s,z),h(0,z),.084);
        b.beam(silver,h(4*s,z),[x,4.71,z],.081);
        for(let i=0;i<4;i++)b.beam(silver,[x+i*s,4.72,z],h((i+.84)*s,z),.045);
      }
      for(const z of [-35,-31,-27,-23])lit.box(0xffc167,x+s*2,5.52,z,.29,.135,.29);
    }
    shade.floor(0xffffff,x,.078,-29,13,24);
    pools.floor(0xffca74,x,.091,-29,13,21);
  }
  return time=>{water.scale.y=1+.22*Math.sin(2.42*time)};
}

// Gabarit de filmare cu arie de referință de 1.024 m². Forma este estimată.
function marketHall(b,lit,pools,shade){
  b.box(0xd2cbbd,0,3.3,0,16,6.6,64);
  for(const s of signs){
    b.face(ivory,[-8,6.6,s*32],[8,6.6,s*32],[0,9.3,s*32]);
    b.box(0x124367,s*8.01,5.62,0,.1,1.31,64);
    for(let i=0;i<16;i++){
      const z=i*4-32;
      b.face(i%2?0xf9eedc:0xedebdf,[s*8.37,6.5,z],[0,9.34,z],[0,9.34,z+4],[s*8.37,6.5,z+4]);
      b.beam(0xb7b8b3,[s*8.37,6.52,z],[0,9.4,z],.086);
      b.box(0x224155,s*8.06,3.2,z,.24,6.4,.22);
      lit.box(0x9fe5fc,s*8.17,5.7,z+2,.09,.16,3.95);
    }
  }
  b.box(0x124367,0,5.44,32.13,16.2,1.72,.24);
  b.box(0x1d3948,0,2.16,32.16,14.4,4.32,.22);
  for(let i=-5;i<=5;i++){
    b.box(0x5e8089,i*1.26,2.12,32.31,1.18,3.99,.1);
    lit.box(0xffd685,i*1.26,3.44,32.38,1.12,.54,.08);
    lit.box(i%2?mint:amber,i*1.04,5.51,32.28,.6,.51+.38*Math.cos(i),.08);
  }
  b.box(0xf0dda8,0,4.47,33.73,17.4,.26,3.46);
  for(const s of signs)b.box(iron,s*7.68,2.25,35,.23,4.5,.23);
  shade.floor(0xffffff,0,.082,0,21,70);
  pools.floor(amber,0,.137,34,17,9);
}
