import {CatmullRomCurve3, Vector3, MathUtils} from 'three';
import model from './analiza/masuratori.json' with {type:'json'};
import extension from './analiza/extindere.json' with {type:'json'};
import {corners} from './terenuri.js';

export const cameras=[...extension.cameras,model.cameras.find(c=>c.frame===model.control_frame)].sort((a,b)=>a.frame-b.frame);
export const flight=cameras.map(c=>c.shot);
// Filmul sursă are porțiuni accelerate în montaj. Parcurgem distanțe egale
// între cadrele randate, păstrând orientarea și înclinarea fiecărei stații.
const trajectory=new CatmullRomCurve3(flight.map(s=>new Vector3().fromArray(s)));
const samples=32;
trajectory.arcLengthDivisions=samples*(flight.length-1);
const distances=trajectory.getLengths();
export const stations=flight.map((_,i)=>distances[i*samples]/distances.at(-1));
export const mark=stations[cameras.findIndex(c=>c.frame===model.control_frame)];
export const alongFlight=t=>trajectory.getUtoTmapping(t);
export const reference=cameras.find(c=>c.frame===model.control_frame).shot;
const targets=[...Object.values(model.corners),...model.service.find(c=>c.frame===model.control_frame).obs];

// Același pătrat de referință, centrat și la ecran lat și în portret.
export function matchAspect(shot,aspect){
  const out=shot.slice();
  out[6]=Math.min(110,MathUtils.radToDeg(2*Math.atan(Math.tan(MathUtils.degToRad(shot[6]/2))/Math.min(aspect,1))));
  return out;
}
export function cameraMatrix(camera,target,roll){
  camera.lookAt(target);
  if(roll)camera.rotateZ(MathUtils.degToRad(roll));
  camera.updateMatrixWorld();
}
export function residuals(camera,plane){
  const scale=540*Math.tan(MathUtils.degToRad(camera.fov/2))/Math.tan(MathUtils.degToRad(reference[6]/2));
  plane.updateWorldMatrix(true,false);
  return corners.map((pt,i)=>{
    const p=new Vector3().fromArray(pt).applyMatrix4(plane.matrixWorld).project(camera);
    const x=540+scale*p.x*camera.aspect,y=540-scale*p.y;
    const [u,v]=targets[i];
    return {x,y,u,v,err:Math.hypot(u-x,v-y)};
  });
}
export function guides(canvas,root){
  const overlay=document.querySelector('#control'),board=document.querySelector('#deviation');
  const plane=root.getObjectByName('Grila survolului');
  let stamp;
  return (camera,active)=>{
    overlay.hidden=board.hidden=!active;
    if(!active)return;
    for(let o=plane;o;o=o.parent)if(!o.visible){
      overlay.hidden=true;board.textContent='Terenuri ascunse';return;
    }
    const w=canvas.clientWidth,h=canvas.clientHeight;
    const side=h*Math.tan(MathUtils.degToRad(reference[6]/2))/Math.tan(MathUtils.degToRad(camera.fov/2));
    const key=[w,h,side,...plane.matrixWorld.elements,...camera.matrixWorld.elements].join(',');
    const rows=residuals(camera,plane);
    const errors=rows.map(p=>p.err).sort((a,b)=>a-b);
    board.textContent='9 repere · abatere mediană '+errors[4].toFixed(2).replace('.',',')+' px / 1.080';
    if(key===stamp)return;
    stamp=key;
    const dpr=Math.min(devicePixelRatio,2);
    overlay.width=Math.round(w*dpr);overlay.height=Math.round(h*dpr);
    const ctx=overlay.getContext('2d');
    ctx.scale(dpr,dpr);
    ctx.translate((w-side)/2,(h-side)/2);
    ctx.lineWidth=1;ctx.strokeStyle='#ffffff88';ctx.strokeRect(.5,.5,side-1,side-1);
    ctx.shadowColor='#030812';ctx.shadowBlur=3;
    const k=side/1080;
    for(const {x,y,u,v} of rows){
      ctx.beginPath();ctx.moveTo(u*k,v*k);ctx.lineTo(x*k,y*k);
      ctx.strokeStyle='#fff4c6';ctx.lineWidth=1.5;ctx.stroke();
      ctx.beginPath();ctx.arc(u*k,v*k,6,0,Math.PI*2);ctx.strokeStyle='#ffc45f';ctx.lineWidth=2;ctx.stroke();
      ctx.fillStyle='#69ffcf';ctx.beginPath();ctx.arc(x*k,y*k,2.4,0,Math.PI*2);ctx.fill();
    }
  };
}
