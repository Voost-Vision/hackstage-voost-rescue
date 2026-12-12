import {storefronts} from './terase.js';
import {boulevard,lineTrees} from './bulevard.js';
import {sport} from './terenuri.js';
import {experiences} from './spots.js';
import {camp,pavilions} from './details.js';
import * as T from 'three';
import {Batch,mesh,materials,pose,tau} from './sectors/edge/geometry.js';

const dark=0x293d44,amber=0xffce81,shell=0xf2e5ca;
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
  lane(-68,-46.5,0,4.8,1);
  lane(-14,62,0,6.85,19);
  lane(121.5,64,0,6.6,19);
  lane(19,51,-6,0,6);
  lane(70,50,6.5,0,27);
  lane(-204,-41.5,7,0,6);
  lane(-136,-41.5,7,0,16);
  lane(-191,-101,7,0,18);
  lane(-84,-184,0,6,13);
  lane(166,-183,0,7,12);
  lane(-188,-189,7,0,13);
  lane(-160,-211,8,0,24);
  const seasonal=boulevard(group,m,trees,shade);
  lineTrees(group,m,trees);
  mesh(group,'Legături pavate',bed,m.paving);
  mesh(group,'Jardiniere și stâlpi',lamps,m.solid).castShadow=true;
  mesh(group,'Lămpi',light,m.lit);
  mesh(group,'Lumina aleilor',pools,m.glow);
  mesh(group,'Umbre la sol',shade,m.shade);
  // În survolul de vară se vede teren deschis în spatele șirului comercial.
  // Părintele de sezon menține neschimbat pivotul campingului pentru regie.
  const july=new T.Group();root.add(july);
  camp(july,m,rng,edit);pavilions(root,m,edit);
  const update=experiences(root,m,edit);
  const terraces=storefronts(root,m,edit);
  return (t,state)=>{
    july.visible=state.edition==='festival';
    update(t,state);m.light(state.night);m.glow.opacity*=T.MathUtils.smoothstep(state.night,.36,.63);
    courts(state);seasonal(state);terraces(state);
  };
}
