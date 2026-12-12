import * as T from 'three';
import north from './analiza/nord.json' with {type:'json'};
import sections from './analiza/gradini.json' with {type:'json'};
import {Batch,mesh,pose,repeat,tau} from './sectors/edge/geometry.js';

// Folosim numai cele patru segmente pe care verificarea cromatică le separă
// clar de vecinătatea pavată. Lățimea și înălțimea sunt alegeri de decor.
export const beds=sections.filter(s=>s.check_inside.fraction>.5&&s.check_edges.fraction<.3);
export function gardens(root,m,foliage,lineTrees){
  let seed=90376;
  const rng=()=>(seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296;
  const stones=new Batch(),ground=new Batch(),shrubs=new Batch(),relief=new Batch();
  const trees=[],clusters=[];
  const palette=[0x648f27,0x809836,0x475e24,0x69933d,0x849f3e,0x426922,0x9ab44c];
  for(let i=0;i<15;i++){
    const a=2.4*i,r=.43+.42*rng(),h=.56+.62*rng(),w=.33+.43*rng();
    const leaf=(s,t)=>[r*t*Math.cos(a)-s*Math.sin(a),h*t,r*t*Math.sin(a)+s*Math.cos(a)];
    const tip=new T.Color(palette[i%7]).multiplyScalar(1.7);
    const base=tip.clone().multiplyScalar(.25);
    shrubs.face([base,base,tip,tip],leaf(-.32,0),leaf(.32,0),leaf(w,1),leaf(-w,1));
  }
  // Insula estică este mai lată decât arboretul de pe curbă. Cele două
  // serii sunt mediate și banda se oprește înainte de aleea transversală.
  for(const [i,[z,l,r]] of north.even.entries()){
    if(z> -37.5)continue;
    const [,u,v]=north.odd.find(q=>q[0]===z);
    const x0=Math.max((l+u)/2,z>=-47.5?185:181),x1=Math.min((r+v)/2,194);
    if(x1<=x0)continue;
    const w=x1-x0;
    ground.floor(0x474020,(x0+x1)/2,.118,z,w,4.99);
    for(let j=0;j<w*3;j++){
      const x=x0+.15+(w-.3)*rng(),pos=z+4.4*(rng()-.5),s=.9+.65*rng();
      const colors=[0xd5eeba,0xc0dfb6,0xffe994,0xd1edb2,0xe7834b,0xd0e7c7];
      clusters.push(pose(x,.12,pos,tau*rng(),s,1.42*s,s,colors[(i+j)%colors.length]));
      relief.floor(0xffffff,x,.127,pos,4.15,4.15);
    }
    const count=Math.ceil(w/4.5);
    for(let j=0;j<count;j++){
      const x=x0+w*(j+.5)/count;
      trees.push(pose(x,.12,z+rng()*1.6-.8,tau*rng(),1.72,.8+.41*rng(),1.68,0xe0f3ca));
    }
  }
  for(const {line} of beds){
    let arc=0,next=1.6;
    const points=line.map(([x,z])=>new T.Vector2(x,z));
    const edges=points.map((p,i)=>{
      const v=points[Math.min(i+1,points.length-1)].clone().sub(points[Math.max(i-1,0)]).normalize();
      const P=k=>[p.x-v.y*k,.17,p.y+v.x*k];
      return [P(-1.65),P(1.65)];
    });
    for(let i=1;i<points.length;i++){
      const p=points[i-1],q=points[i],v=q.clone().sub(p),l=v.length();
      v.normalize();
      ground.face(0x454120,edges[i-1][1],edges[i][1],edges[i][0],edges[i-1][0],l,3.3);
      for(const s of [0,1])stones.beam(0xb9b7a9,edges[i-1][s],edges[i][s],.144,6);
      if(i===1)stones.beam(0xd0cdc4,...edges[0],.144,6);
      if(i===points.length-1)stones.beam(0xd0cdc4,...edges[i],.144,6);
      for(let j=0;j<Math.ceil(l*4.3);j++){
        const d=(j+.5)/Math.ceil(l*4.3)*l,side=(j%3-1)*.92+(rng()-.5)*.49;
        const x=p.x+v.x*d-v.y*side,z=p.y+v.y*d+v.x*side;
        const s=.68+.69*rng();
        clusters.push(pose(x,.16,z,rng()*tau,s,s*(.63+rng()),s,rng()<.08?0xf78e63:0xfffcd3));
        if(j%4===0)relief.floor(0xffffff,x,.175,z,s*4,s*4);
      }
      while(next<arc+l){
        const x=p.x+v.x*(next-arc),z=p.y+v.y*(next-arc);
        const s=.59+rng()*.52;
        trees.push(pose(x,.08,z,rng()*tau,s*1.52,s,s*1.49,0xebffe1));
        next+=3.8+rng()*1.97;
      }
      arc+=l;
    }
  }
  mesh(root,'Bordurile grădinilor',stones,m.solid).castShadow=true;
  mesh(root,'Substrat',ground,m.paving);
  mesh(root,'Sub frunziș',relief,m.shade);
  repeat(root,'Tufe pe curbă',shrubs,foliage(),clusters).castShadow=true;
  lineTrees(root,m,trees);
}
