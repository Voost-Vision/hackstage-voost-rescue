import {execFileSync} from 'node:child_process';
import {registerHooks} from 'node:module';
import {fileURLToPath} from 'node:url';
import * as T from 'three';

// O singură copie Three.js chiar și cu instalarea izolată din contract.
const hooks=registerHooks({
  resolve(id,context,next){
    return id==='three'||id.startsWith('three/')?next(id,{...context,parentURL:import.meta.url}):next(id,context);
  }
});
const {playground}=await import('../../playground.js');
const {finishes}=await import('../rides/geometry.js');
export const {makeGLB}=await import('../../exports.js');
hooks.deregister();

export const base='fd856313f440d5f89fbca1c931596223c6b54319';
export async function scene(before=false){
  let build=playground;
  if(before){
    const original=execFileSync('git',['show',base+':festival/playground.js'],
      {encoding:'utf8',cwd:fileURLToPath(new URL('.',import.meta.url))});
    const source=original.replace('./sectors/edge/geometry.js',new URL('../edge/geometry.js',import.meta.url).href);
    build=(await import('data:text/javascript,'+encodeURIComponent(source))).playground;
  }
  const group=new T.Group();
  group.position.set(188.5,0,121.5);
  build(group,finishes(()=>.5));
  group.updateMatrixWorld(true);
  return group;
}

// Orientare orizontală pozitivă către +X, înclinare pozitivă în sus, fără ruliu.
// Focala este în pixeli. Planul imaginii are originea sus în stânga.
function camera(w,h,f,eye,yaw,pitch){
  const radians=T.MathUtils.degToRad;
  const c=new T.PerspectiveCamera(T.MathUtils.radToDeg(2*Math.atan(h/(2*f))),w/h,.1,300);
  c.position.fromArray(eye);
  c.rotation.set(radians(pitch),-radians(yaw),0,'YXZ');
  c.updateMatrixWorld();
  return p=>{
    const v=p.clone().project(c);
    return [(v.x+1)*w/2,(1-v.y)*h/2];
  };
}
const front=camera(1200,1600,2920,[164.44,1.75,116.75],-.96,5.84);
const side=camera(1600,1067,1370,[188.5,1.8,117],-25.9,-1.62);

// Fața din 04. Poziția fiecărei nervuri interioare la cele două
// schimbări de pantă și pe secțiunea frontală. În baza veche măsurăm
// suprafața în aceleași fracții ale lățimii, fără penalizare de număr.
const ridges=[
  [76,[[510,683],[620,678],[728,679]]],
  [84,[[471,853],[612,849],[750,852]]],
  [97.999,[[336,1281],[585,1281],[831,1281]]]
];

// Profilul din 09. Centrul aparent al dungilor luminoase, în amonte de gard.
const strips=[[200,924,1043],[250,907,1030],[300,891,1018],[350,874,1006],[400,857,997],[430,847,989]];

// Conturul superior din A, din 25 în 25 px, cu prima verticală la u=325.
const outline=[222,214,210,199,190,200,216,219,224,248,261,255,240,259,214,201,205,241,260,258,285,290,309];
// B, la u=342. Mijlocul celor șase rulouri, de jos în sus.
const bumpers=[584,571,560,546,534,516];

function stats(errors){
  return {n:errors.length,rms:Math.sqrt(errors.reduce((sum,e)=>sum+e*e,0)/errors.length),
    max:Math.max(...errors.map(Math.abs)),abateri:errors};
}

// Colțurile panourilor albe din A. Proiecție locală separată deoarece
// terasa este mai departe de cameră decât latura gonflabilă din prim-plan.
const panels=[
  [800,179],[865,193],[895,160],[962,173],
  [909,156],[976,170],[975,145],[1041,156],
  [864,201],[893,207],[1051,161],[1082,166]
];
function terrace(mesh){
  const {color,position,normal}=mesh.geometry.attributes;
  const corners=[];
  for(let i=0;i<position.count;i++){
    const p=new T.Vector3().fromBufferAttribute(position,i).applyMatrix4(mesh.matrixWorld);
    if(p.x>145.7||p.z>94||p.y<8||normal.getY(i)<.99||color.getX(i)<.9)continue;
    const dx=p.x-131.85,dz=p.z-91.83;
    corners.push([800+6.78*dx-7.63*dz,179+1.48*dx+1.67*dz-10.3*(p.y-9.065)]);
  }
  return {...stats(panels.map(([x,y])=>Math.min(...corners.map(([u,v])=>Math.hypot(u-x,v-y))))),
    colțuri:corners.length};
}

// Intersecția segmentelor proiectate cu dreapta u=constant.
function slice(a,b,u){
  const t=(u-a[0])/(b[0]-a[0]);
  return t>=0&&t<=1?a[1]+t*(b[1]-a[1]):Infinity;
}

function inflatables(group){
  const y=outline.map(()=>Infinity),caps=new Map();
  const mesh=group.getObjectByName('Traseu gonflabil și turn de escaladă');
  const {attributes:{position:p},index}=mesh.geometry;
  const projected=[];
  for(let i=0;i<p.count;i++){
    const {x,y:h,z}=new T.Vector3().fromBufferAttribute(p,i).applyMatrix4(mesh.matrixWorld);
    if(x<145||x>215||z<120||z>147||(x<170&&z<126.4))continue;
    projected[i]=[300+(x-146)*550/68-(z-144)*68/16,267+(x-146)*157/68+(z-144)*36/16-10.1*h];
    // Centrul fiecărui capac reapare în toate triunghiurile evantaiului.
    if(x===146&&z===128&&h<5)caps.set(h,(caps.get(h)??0)+1);
  }
  for(let i=0;i<index.count;i+=3){
    for(let j=0;j<3;j++){
      const a=projected[index.getX(i+j)],b=projected[index.getX(i+(j+1)%3)];
      if(!a||!b)continue;
      for(let k=0;k<y.length;k++)y[k]=Math.min(y[k],slice(a,b,325+k*25));
    }
  }
  const levels=[...caps].filter(([,n])=>n>=6).map(([h])=>594-22.6*h);
  return {contur:stats(y.map((v,i)=>v-outline[i])),rulouri:levels.length,
    capăt:stats(bumpers.map(v=>Math.min(...levels.map(t=>Math.abs(t-v)))))};
}

// Cele patru prize mari se văd în ambele prim-planuri. Gruparea după
// culoare separă prizele de discurile mici și de linia dintre ele.
function holds(mesh,before){
  const {position,color}=mesh.geometry.attributes;
  const rows=[6,5,4,3].map(j=>({h:before ? .73+j*.96 : 1+j*.99,colors:new Map()}));
  for(let i=0;i<position.count;i++){
    const {x,y,z}=new T.Vector3().fromBufferAttribute(position,i).applyMatrix4(mesh.matrixWorld);
    if(Math.abs(x-200)>1.65||z<113.255||z>113.9)continue;
    const row=rows.find(r=>Math.abs(r.h-y)<.48);
    if(!row)continue;
    const key=new T.Color().fromBufferAttribute(color,i).getHex();
    const [a,d]=row.colors.get(key)??[Infinity,-Infinity];
    row.colors.set(key,[Math.min(a,x),Math.max(d,x)]);
  }
  const widths=rows.map(({colors})=>Math.max(...Array.from(colors.values(),([a,b])=>b-a)));
  const panel=before?3.33:3.56;
  const project=pairs=>stats(pairs.map(([w,p],j)=>widths[j]*p/panel-w));
  return {prize07:project([[120,466],[164,469],[113,479],[157,488]]),
    prize10:project([[197,790],[315,807],[234,847],[261,867]])};
}

export async function measure(before=false){
  const group=await scene(before);
  const target=group.getObjectByName(before?'Traseu gonflabil și turn de escaladă':'Piste și rampe');
  const ray=new T.Raycaster(new T.Vector3(),new T.Vector3(0,-1,0));
  function surface(x,z){
    ray.ray.origin.set(x,18,z);
    const hit=ray.intersectObject(target,false)[0];
    if(!hit)throw Error('Lipsește suprafața la '+[x,z]);
    return hit.point;
  }
  const frontal=ridges.flatMap(([z,uv])=>uv.map(([u,v],j)=>{
    const x=before?163+2.465*(j-1):164+1.6*(j-1);
    const [a,b]=front(surface(x,z));
    return Math.hypot(u-a,v-b);
  }));
  const profiles=[171,before?175:175.05].map(x=>{
    const line=[];
    for(let j=0;j<=96;j++){
      const [u,v]=side(surface(x,69.1+j*.2));
      line.push([v,u]);
      if(v>strips.at(-1)[0])break;
    }
    return line;
  });
  const lateral=strips.flatMap(([v,...u])=>profiles.map((line,j)=>{
    for(let k=1;k<line.length;k++){
      const x=slice(line[k-1],line[k],v);
      if(Number.isFinite(x))return x-u[j];
    }
    throw Error('Profilul nu trece prin rândul '+v);
  }));
  // Eliminăm și decalajul orizontal al fiecărui canal față de primul
  // rând vizibil. Rămâne abaterea de formă pe celelalte cinci rânduri.
  const profile=lateral.slice(2).map((e,i)=>e-lateral[i%2]);
  return {frontal:stats(frontal),lateral:stats(lateral),profilRelativ:stats(profile),
    acoperiș:terrace(target),...inflatables(group),
    ...holds(group.getObjectByName('Traseu gonflabil și turn de escaladă'),before)};
}

if(import.meta.main)console.log(JSON.stringify(await measure(process.argv.includes('--baza')),
  (_,v)=>typeof v==='number'?Number(v.toFixed(2)):v,2));
