import * as T from 'three';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';

function outline(w,h,r){
  const s=new T.Shape(),a=w/2,b=h/2;
  s.moveTo(-a+r,-b);s.lineTo(a-r,-b);s.absarc(a-r,-b+r,r,-Math.PI/2,0,false);
  s.lineTo(a,b-r);s.absarc(a-r,b-r,r,0,Math.PI/2,false);
  s.lineTo(-a+r,b);s.absarc(-a+r,b-r,r,Math.PI/2,Math.PI,false);
  s.lineTo(-a,-b+r);s.absarc(-a+r,-b+r,r,Math.PI,1.5*Math.PI,false);
  return s;
}
function mesh(group,g,m,z,x=0,y=0){
  const node=new T.Mesh(g,m);node.position.set(x,y,z);group.add(node);
  return node;
}
function body(group,w,h,r,z,depth,bevel,color){
  const g=new T.ExtrudeGeometry(outline(w,h,r),{depth,bevelEnabled:true,
    bevelSize:bevel,bevelThickness:bevel,bevelSegments:5,curveSegments:12});
  mesh(group,g,new T.MeshPhongMaterial({color,specular:0x9eaccb,shininess:54}),z);
}
function device(w,h,tablet=false){
  const group=new T.Group();
  const c=document.createElement('canvas');c.width=w*2;c.height=h*2;
  const ctx=c.getContext('2d',{alpha:false});
  const texture=new T.CanvasTexture(c);texture.colorSpace=T.SRGBColorSpace;
  texture.anisotropy=4;
  const r=tablet?18:28,lip=tablet?22:14;
  body(group,w+2*lip,h+2*lip,r+lip,-31,22,4,0x617489);
  body(group,w+lip*1.9,h+lip*1.9,r+lip,-8,4,2,0x0b121e);
  body(group,w+4,h+4,r+2,-3,1,1,0x192031);
  const surface=new T.ShapeGeometry(outline(w,h,r),16);
  const {position,uv}=surface.attributes;
  for(let i=0;i<position.count;i++)uv.setXY(i,position.getX(i)/w+.5,position.getY(i)/h+.5);
  mesh(group,surface,new T.MeshBasicMaterial({map:texture}),0);
  const glossy=new T.MeshPhongMaterial({color:0x4e5e75,specular:0xb7d2ef,shininess:62});
  if(!tablet){
    for(const [side,y,span] of [[-1,160,91],[1,84,66],[-1,72,48]])
      mesh(group,new RoundedBoxGeometry(7,span,13,4,3),glossy,-20,side*(w/2+18),y);
    mesh(group,new RoundedBoxGeometry(66,4,2,3,1),glossy,-1,0,h/2+7);
  }
  return {group,ctx,texture,w,h};
}
export function equipment(images,boxes){
  const renderer=new T.WebGLRenderer({alpha:true,antialias:true});
  renderer.setSize(1920,1080,false);
  const scene=new T.Scene();
  const camera=new T.OrthographicCamera(-960,960,540,-540,1,3000);
  camera.position.z=1600;
  scene.add(new T.HemisphereLight(0xebeaff,0x345183,1.05));
  for(const [hex,power,x,y,z] of [[0x99dbff,3,-7,8,2],[0xff906e,3,6,2,-1],[0x8df5dc,1.7,-1,-5,1]]){
    const l=new T.DirectionalLight(hex,power);l.position.set(x,y,z);scene.add(l);
  }
  const devices=[device(378,792),device(378,792),device(540,563,true)];
  devices.forEach(o=>scene.add(o.group));
  function reset(){devices.forEach(o=>o.group.visible=false)}
  function show(index,id,x,y,scale,yaw,roll,t,tap){
    if(![x,y,scale,yaw,roll,t].every(Number.isFinite))throw Error('Poziție nedefinită pentru '+id);
    const {ctx,group,texture,w,h}=devices[index];
    const shot=images[id];
    if(!shot)throw Error('Lipsește captura '+id);
    group.visible=true;group.scale.setScalar(scale);
    group.rotation.set(.022*Math.cos(t*1.55),yaw,roll,'YXZ');
    group.position.set(x-960,540-y,0);
    ctx.setTransform(2,0,0,2,0,0);
    ctx.fillStyle='#fff';ctx.fillRect(0,0,w,h);
    ctx.drawImage(shot,0,0,shot.width/2,shot.height/2);
    if(id==='hold'){
      const d=boxes.dial;
      ctx.beginPath();
      ctx.arc(d.x,d.y,d.w*119/340,-Math.PI/2,Math.PI*(t-8)-Math.PI/2);
      ctx.lineWidth=5*d.w/340;ctx.strokeStyle='#ffe4c5';ctx.lineCap='round';ctx.stroke();
    }
    if(tap){
      const [key,at]=tap,phase=(t-at+.39)/.39;
      if(phase>0&&phase<1){
        const p=boxes[key],x=p.x+p.w*.32;
        ctx.beginPath();ctx.arc(x,p.y,10+19*phase,0,Math.PI*2);
        ctx.strokeStyle='#ffae81';ctx.lineWidth=3;ctx.stroke();
        ctx.fillStyle='#ffffff4d';ctx.fill();ctx.beginPath();
        ctx.arc(x,p.y,8,0,Math.PI*2);ctx.fillStyle='#fff';ctx.fill();
      }
    }
    texture.needsUpdate=true;
  }
  function draw(ctx){
    renderer.render(scene,camera);
    ctx.save();
    ctx.drawImage(renderer.domElement,0,0);ctx.restore();
  }
  return {reset,show,draw};
}
