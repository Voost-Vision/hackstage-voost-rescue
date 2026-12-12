import {bearing} from './geo.js';
import {GLTFExporter} from 'three/addons/exporters/GLTFExporter.js';
import * as T from 'three';

export function download(data,name,type) {
  const blob=data instanceof Blob?data:new Blob([data],{type});
  const a=document.createElement('a');
  a.download=name;
  a.href=URL.createObjectURL(blob);
  a.click();
  setTimeout(()=>URL.revokeObjectURL(a.href),30000);
}

export async function makeGLB(roots) {
  const scene=new T.Scene();
  scene.name='Voost Rescue Mesh · Exercițiu · Reconstrucție 3D';
  scene.userData={unitate:'metru',azimutAxaMinusZ: bearing,scop:'Decor estimativ, fără date radio'};
  const materials=new Map();
  function normalize(mat) {
    if(materials.has(mat))return materials.get(mat);
    const m=mat.clone();
    if(m.color){
      const peak=Math.max(1,m.color.r,m.color.g,m.color.b);
      m.color.multiplyScalar(1/peak);
    }
    materials.set(mat,m);
    return m;
  }
  function include(obj,dest){
    if(!obj.visible||obj.userData.noExport||obj.isSprite||obj.isLight||obj.isPoints||
       obj.material?.isShaderMaterial||obj.isInstancedMesh&&obj.count===0)return;
    const out=obj.isMesh?obj.clone(false):new T.Group();
    out.name=obj.name;
    out.userData={};
    out.position.copy(obj.position);out.quaternion.copy(obj.quaternion);out.scale.copy(obj.scale);
    if(obj.isMesh) {
      out.material=Array.isArray(obj.material)?obj.material.map(normalize):normalize(obj.material);
      if(obj.instanceColor && obj.instanceColor.count!==obj.count)
        out.instanceColor=new T.InstancedBufferAttribute(obj.instanceColor.array.slice(0,obj.count*3),3);
    }
    dest.add(out);
    obj.children.forEach(c=>include(c,out));
  }
  for(const [id,root] of Object.entries(roots))if(id!=='crowd')include(root,scene);
  scene.updateMatrixWorld(true);
  return new GLTFExporter().parseAsync(scene,{binary:true,trs:true,maxTextureSize:2048});
}

export function printFrame(canvas,source,edition) {
  const ctx=canvas.getContext('2d',{alpha:false});
  const w=canvas.width,h=canvas.height;
  ctx.drawImage(source,0,0,w,h);
  const label='Exercițiu · Reconstrucție 3D';
  const info='   /   '+(edition==='park'?'Parc':'Festival')+' 2026   /   Fără date radio';
  const size=Math.max(12,Math.round(w*.0125));
  ctx.font='600 '+size+'px Arial, sans-serif';
  const text=w>640?label+info:label;
  const x=w*.022,y=h-size*3.1;
  ctx.fillStyle='rgba(6,14,25,.86)';ctx.fillRect(x,y,ctx.measureText(text).width+size*2,size*1.98);
  ctx.fillStyle='#ffb677';ctx.fillRect(x,y,size*.18,size*1.98);
  ctx.fillStyle='#f8fcff';ctx.fillText(text,x+size,y+size*1.34);
  return canvas;
}
