import {experiences} from './spots.js';
import {camp,pavilions} from './details.js';
import * as T from 'three';
import {Batch,mesh,materials,repeat,pose,tau} from './sectors/edge/geometry.js';

const dark=0x293d44,amber=0xffce81,shell=0xf2e5ca;
function sport(root,m,edit) {
  const under=new T.Group(),group=new T.Group();root.add(under);under.add(group);
  group.position.set(-51.5,0,-72);edit('Padel și baschet',group);
  const b=new Batch(),lit=new Batch(),lines=new Batch(),net=new Batch(),park=new Batch(),glass=new Batch();
  b.box(0x69767b,0,.03,0,24,.056,54);
  park.floor(0xffd221,0,.063,-15,23.5,23.5);
  for(const s of [-1,1]){
    park.floor(s>0?0x171d24:0xe54792,0,.079,11+s*7,15,14);
    park.floor(0x249dcf,0,.083,11+s*9.51,15,1);
    park.floor(0x49badc,0,.087,11+s*11.1,4.91,5.72);
    for(let k=0;k<11;k++)park.box(0xfecb27,s*9.78,1.84,k*3-4,.083,3.6,.083);
    for(const y of [.23,3.66]){
      park.box(0xffc526,s*9.78,y,11,.083,.086,30);
      park.box(0xffc526,0,y,11+s*15,19.65,.082,.08);
    }
    net.face(0x819398,[9.78*s,.1,-4],[9.78*s,.1,26],[9.78*s,3.66,26],[9.78*s,3.66,-4],110,14);
  }
  for(const s of [-1,1]){
    const x=s*5.45;
    park.box(0xf9a52f,x,1.63,-25.1,10.29,3.25,.09);
    for(let j=0;j<7;j++)park.box(j%3?0xfff4db:0x42c8e6,x-4.32+j*1.44,3.61,-25.1,1.44,.78,.11);
    b.floor(0x1354ae,x,.065,-15,10.6,20.6);
    for(const z of [-10,-7,7,10])lines.floor(shell,x,.08,-15+z,10,.065);
    lines.floor(shell,x,.08,-15,.065,14);
    b.box(dark,x,.97,-15,10,.05,.06);
    net.face(0xcdd2d4,[x-5,.13,-15],[x+5,.13,-15],[x+5,.94,-15],[x-5,.94,-15],88,8);
    for(const side of [-1,1]){
      const xx=x+5*side;
      lines.floor(shell,xx,.08,-15,.064,20);
      for(let j=0;j<=10;j++)b.box(dark,xx,1.56,-25+j*2,.08,3.12,.08);
      b.box(dark,xx,3.12,-15,.06,.085,20);
      glass.face(0x99cad7,[xx,.08,-25],[xx,.08,-5],[xx,1.92,-5],[xx,1.92,-25]);
      net.face(0x172b33,[xx,1.92,-25],[xx,1.92,-5],[xx,3.08,-5],[xx,3.08,-25],80,14);
      const zz=-15+10*side;
      b.box(dark,x,3.12,zz,10,.085,.06);
      glass.face(0x9cbdc3,[x-5,.08,zz],[x+5,.08,zz],[x+5,3.08,zz],[x-5,3.08,zz],40,14);
      b.box(dark,xx,3,-15+8*side,.13,6,.13);
      lit.box(0xdff6ff,xx,6,-15+8*side,.54,.25,.7);
    }
  }
  b.floor(0x28738b,0,.065,11,20,30);
  b.floor(0x2050a0,0,.076,11,15,28);
  lines.floor(shell,0,.095,11,15,.082);
  function circle(x,y,z,r,c){
    for(let i=0;i<36;i++){
      const point=n=>[x+Math.cos(n*tau/36)*r,y,z+Math.sin(n*tau/36)*r];
      lines.beam(c,point(i),point(i+1),.033,4);
    }
  }
  circle(0,.1,11,1.85,shell);
  for(const s of [-1,1]){
    const z=11+14*s;
    lines.floor(shell,s*7.5,.095,11,.082,28);
    lines.floor(shell,0,.095,z,15,.082);
    b.floor(0xb66b46,0,.085,z-2.85*s,4.9,5.7);
    circle(0,.106,z-5.7*s,1.72,shell);
    b.box(dark,0,1.72,z+s,.23,3.44,.23);
    b.box(dark,0,3.42,z-.13*s,.18,.18,2.4);
    b.box(0xfaf3dc,0,3.5,z-1.3*s,1.85,1.1,.09);
    circle(0,3.1,z-1.55*s,.23,0xff6918);
    for(let j=0;j<12;j++){
      const a=j*tau/12;
      b.beam(0xeeead3,[.23*Math.sin(a),3.1,z-1.55*s+.23*Math.cos(a)],[.14*Math.sin(a+.3),2.72,z-1.55*s+.14*Math.cos(a+.3)],.012);
    }
    for(const i of [-1,1]){
      b.box(dark,9.3*i,3.55,z,.15,7.1,.15);
      lit.box(0xffe6c6,9.3*i,7.1,z,.8,.32,.6);
    }
  }
  const pixels=new Uint8Array(16*16*4).fill(255);
  for(let i=0;i<256;i++)if(i%16>1&&i>31)pixels[4*i+3]=0;
  const grid=new T.DataTexture(pixels,16,16);
  grid.wrapS=grid.wrapT=T.RepeatWrapping;grid.needsUpdate=true;
  const wire=new T.MeshBasicMaterial({map:grid,vertexColors:true,transparent:true,opacity:.66,side:T.DoubleSide,depthWrite:false});
  mesh(group,'Padel și baschet',b,m.solid).castShadow=true;
  mesh(group,'Fileuri',net,wire);
  mesh(group,'Marcaje',lines,m.solid);
  mesh(group,'Reflectoare',lit,m.lit);
  const seasonal=mesh(group,'Culori și împrejmuire de vară',park,m.solid);
  mesh(group,'Panouri vitrate',glass,new T.MeshStandardMaterial({side:T.DoubleSide,transparent:true,opacity:.27,depthWrite:false,vertexColors:true}));
  return state=>{under.visible=!state.prop;seasonal.visible=state.edition==='park'};
}

export function create({root,rng,edit}){
  const m=materials(rng),courts=sport(root,m,edit);
  const group=new T.Group();root.add(group);edit('Alei între sectoare',group);
  const bed=new Batch(),lamps=new Batch(),light=new Batch(),pools=new Batch(),shade=new Batch();
  function pave(l,r,n,s,level=.013){
    bed.floor(0xd9c4a4,(l+r)/2,level,(n+s)/2,r-l,s-n,5);
  }
  pave(217,255,124,193,.029);
  pave(-205,-22,-45,-36);
  pave(-38,-23,-104,-45);
  pave(-39,-22,-36,49,.015);
  pave(-22,-12,49,194);
  pave(-22,250,49,56,.017);
  pave(119,130,56,192);
  pave(-199,-22,-104,-99,.018);
  pave(-90,-82,-191,-104);
  pave(155,168,-190,-102);
  pave(-205,-199,-192,-104);
  pave(37,50,-193,-183);
  pave(37,50,-102,-100);
  pave(-12,37,44,49,.014);
  pave(-251,-205,-78,-68);
  pave(248,256,-35,-23);
  pave(-226,43,-215,-206);
  for(const x of [-226,43,162])pave(x-6,x+6,-227,-198,.016);
  const trees=[];
  function lane(x,z,dx,dz,count){
    for(let i=0;i<count;i++){
      const a=x+i*dx,c=z+i*dz;
      const isTree=i%3!==0;
      if(isTree){
        const scale=.77+.39*rng();
        trees.push(pose(a,0,c,tau*rng(),scale,scale,scale,0xeaffd1));
        shade.floor(0xffffff,a,.036,c,7.5,7.5);
        lamps.box(0xccb29c,a,.29,c,2.2,.56,2.2);
        lamps.box(0x394b31,a,.59,c,1.87,.1,1.87);
        light.box(amber,a,.47,c,2.22,.04,2.22);
      }else{
        lamps.beam(dark,[a,0,c],[a,5.6,c],.095,7,.055);
        lamps.box(dark,a,5.69,c,.84,.12,.84);
        light.box(amber,a,5.57,c,.74,.15,.74);
        pools.floor(0xffb255,a,.046,c,11,11);
      }
    }
  }
  lane(-37.3,-17,0,7,10);
  lane(-24.4,-95,0,8,7);
  lane(-14,62,0,6.85,19);
  lane(121.5,64,0,6.6,19);
  lane(19,51,-6,0,6);
  lane(70,50,6.5,0,27);
  lane(-204,-42,7,0,26);
  lane(-191,-101,7,0,23);
  lane(-84,-184,0,6,13);
  lane(166,-183,0,7,12);
  lane(-188,-189,7,0,13);
  lane(-160,-211,8,0,24);
  const crown=new Batch();
  crown.beam(0x4f3a29,[0,0,0],[0,3.4,0],.16,7,.09);
  for(let i=0;i<5;i++){
    const a=tau*i/5,x=Math.sin(a)*.95,z=Math.cos(a)*.95,y=3.62+rng()*.91;
    crown.beam(0x745039,[0,2.4,0],[x,y,z],.085,5,.051);
    const top=[x,y+1.6,z],bottom=[x,y-1.13,z];
    const side=k=>[x+1.32*Math.sin(k*tau/6),y+.21*Math.cos(k*2),z+1.32*Math.cos(k*tau/6)];
    for(let k=0;k<6;k++){
      crown.face([0x405e24,0x405d2f,0x20391c],side(k),side(k+1),bottom);
      crown.face([0x769442,0x617a35,i%2?0xaac75e:0x91b948],side(k),side(k+1),top);
    }
  }
  repeat(group,'Aliniamente de arbori',crown,m.leaf,trees).castShadow=true;
  mesh(group,'Legături pavate',bed,m.paving);
  mesh(group,'Jardiniere și stâlpi',lamps,m.solid).castShadow=true;
  mesh(group,'Lămpi',light,m.lit);
  mesh(group,'Lumina aleilor',pools,m.glow);
  mesh(group,'Umbre la sol',shade,m.shade);
  camp(root,m,rng,edit);pavilions(root,m,edit);
  const update=experiences(root,m,edit);
  return (t,state)=>{update(t,state);m.light(state.night);courts(state)};
}
