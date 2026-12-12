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
  scene.userData={unitate:'metru',azimutAxaMinusZ: bearing,scop:'Decor estimativ, fără date radio',
    atribuire:'Țărm generalizat. © ESA WorldCover project 2021 (CC BY 4.0, doi:10.5281/zenodo.7254221). Contains modified Copernicus Sentinel data (2021) processed by ESA WorldCover consortium. Contains modified Copernicus Sentinel data (2026). Două repere prin Mapcarta, © contributorii OpenStreetMap, ODbL 1.0, openstreetmap.org/copyright.'};
  const materials=new Map(),geometries=new Map();
  function safeGeometry(geo){
    if(geometries.has(geo))return geometries.get(geo);
    const color=geo.attributes.color;
    if(!color || color.normalized || color.array.every(v=>v>=0&&v<=1))return geo;
    // glTF COLOR_0 is normalized. Keep the HDR values in the live set.
    const copy=geo.clone();
    const values=copy.attributes.color.array;
    for(let i=0;i<values.length;i++)values[i]=Math.max(0,Math.min(1,values[i]));
    geometries.set(geo,copy);
    return copy;
  }
  function normalize(mat) {
    if(materials.has(mat))return materials.get(mat);
    const m=mat.isMeshLambertMaterial||mat.isMeshPhongMaterial?
      new T.MeshStandardMaterial({name:mat.name,color:mat.color,map:mat.map,vertexColors:mat.vertexColors,side:mat.side,
        emissive:mat.emissive,emissiveMap:mat.emissiveMap,emissiveIntensity:mat.emissiveIntensity,
        alphaTest:mat.alphaTest,opacity:mat.opacity,transparent:mat.transparent,roughness:.82}):mat.clone();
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
      out.geometry=safeGeometry(obj.geometry);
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
  const scale=Math.min(w/source.width,h/source.height);
  const dw=scale*source.width,dh=scale*source.height;
  ctx.fillStyle='#080d14';ctx.fillRect(0,0,w,h);
  ctx.drawImage(source,(w-dw)/2,(h-dh)/2,dw,dh);
  const label='Exercițiu · Reconstrucție 3D';
  const info='   /   '+(edition==='park'?'Parc':'Festival')+' 2026   /   Fără date radio';
  const size=Math.max(12,Math.round(w*.0125));
  ctx.font='600 '+size+'px Arial, sans-serif';
  const text=w>640?label+info:label;
  const x=w*.022,y=h-size*3.1;
  if(ctx.measureText(text).width+size*2>w-2*x)ctx.font='600 '+Math.max(7,Math.floor(size*(w-2*x-size*2)/ctx.measureText(text).width))+'px Arial, sans-serif';
  ctx.fillStyle='rgba(6,14,25,.86)';ctx.fillRect(x,y,ctx.measureText(text).width+size*2,size*1.98);
  ctx.fillStyle='#ffb677';ctx.fillRect(x,y,size*.18,size*1.98);
  ctx.fillStyle='#f8fcff';ctx.fillText(text,x+size,y+size*1.34);
  return canvas;
}
