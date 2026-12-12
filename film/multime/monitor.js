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
