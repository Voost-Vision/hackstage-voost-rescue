import * as T from 'three'

// Ecranul filmului arată o reluare din simulare. Ora și zona sunt fictive.
export function operatorDisplay(lid){
 const c=document.createElement('canvas'),ctx=c.getContext('2d')
 c.width=1536;c.height=1056
 const surface=new T.CanvasTexture(c)
 surface.colorSpace=T.SRGBColorSpace
 const screen=new T.Mesh(new T.PlaneGeometry(.403,.277),new T.MeshBasicMaterial({map:surface}))
 lid.add(screen);screen.position.z=-.009;screen.rotation.y=Math.PI
 const type=(s,x,y,sz,color='#fff9ed',align='left')=>{
   ctx.font='bold '+sz+'px Arial';ctx.fillStyle=color;ctx.textAlign=align;ctx.fillText(s,x,y)
 }
 return t=>{
   if(window.mesh){
     screen.visible=t>=29&&t<30.75
     if(!screen.visible)return
     const color='#74dcff'
     ctx.fillStyle='#061127';ctx.fillRect(0,0,1536,1056)
     type('VOOST RESCUE MESH',68,114,64);type('EXERCIȚIU',1468,114,51,color,'right')
     ctx.fillStyle='#15293d';ctx.fillRect(66,173,1404,5)
     for(let i=0;i<3;i++){
       const u=(t-29+.45*i)%1.35/1.35
       ctx.beginPath();ctx.arc(362,535,166+u*100,0,Math.PI*2);ctx.strokeStyle=color
       ctx.lineWidth=7;ctx.globalAlpha=1-u;ctx.stroke()
     }
     ctx.globalAlpha=1;ctx.beginPath();ctx.arc(362,535,156,0,Math.PI*2);ctx.fillStyle=color;ctx.fill()
     type('SOS',362,569,112,'#071021','center')
     type('Alertă primită',682,511,113,color)
     type('Scena principală',689,628,75)
     ctx.fillStyle='#142d42';ctx.beginPath();ctx.roundRect(69,828,1398,153,41);ctx.fill()
     type('În așteptarea preluării',768,933,72,'#e1efff','center')
     surface.needsUpdate=true
     return
   }
   screen.visible=!!window.replay&&t>=44.5&&t<47.25
   if(!screen.visible)return
   const lime='#c8ff4b',white='#fffcf3'
   ctx.fillStyle='#0a1121';ctx.fillRect(0,0,c.width,c.height)
   type('VOOST  X',46,87,68,white);type('DE VERIFICAT',1484,86,53,lime,'right')
   ctx.save()
   ctx.beginPath();ctx.roundRect(32,132,1472,664,26);ctx.clip()
   ctx.filter='brightness(1.46) saturate(1.13)';ctx.drawImage(window.replay,14,109,1508,848);ctx.filter='none'
   ctx.fillStyle='#080e1fbc';ctx.fillRect(40,153,362,86)
   type('RELUARE',78,214,47,white)
   const d=(t-44.5)/2.75
   const x=772,y=457
   ctx.strokeStyle=lime;ctx.lineWidth=7;ctx.lineJoin='round'
   for(const a of [-1,1])for(const b of [-1,1]){
    const left=x+a*219,top=y+b*158
    ctx.beginPath();ctx.moveTo(left-48*a,top);ctx.lineTo(left,top);ctx.lineTo(left,top-48*b);ctx.stroke()
   }
   ctx.fillStyle='#fff9eb5e';ctx.fillRect(32,783,1472,13)
   ctx.fillStyle=lime;ctx.fillRect(32,783,1472*d,13)
   ctx.restore()
   type('Posibil semn X',46,902,76,lime)
   type('Scena principală',46,1000,64,white)
   type('22:47:16',1482,1000,79,white,'right')
   surface.needsUpdate=true
 }
}
