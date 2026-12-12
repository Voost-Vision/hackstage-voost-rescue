import {operatorDisplay} from './monitor.js'
import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'

const V=T.Vector3,pi=Math.PI,up=new V(0,1,0),v=(...p)=>new V(...p)
const mat=(color,e=0)=>new T.MeshStandardMaterial({color,roughness:.7,emissive:color,emissiveIntensity:e})
const glow=(c,x=1)=>new T.MeshBasicMaterial({color:new T.Color(c).multiplyScalar(x)})
const skin=mat(0xb76643,.085), light=mat(0xe19769,.08),dark=mat(0x151627),hair=mat(0x221b2c),acid=glow(0xd0ff55,1.3),white=glow(0xfff5dc,1.3),blue=mat(0x137aac,.08),red=mat(0xfc4826,.36)
const ease=(t,a,b)=>T.MathUtils.smoothstep(t,a,b)
function group(root,x=0,y=0,z=0){
 const node=new T.Group();node.position.set(x,y,z);root.add(node);return node
}
function item(root,geometry,material,x=0,y=0,z=0){
 const m=new T.Mesh(geometry,material);m.position.set(x,y,z);root.add(m);return m
}
const round=(g,m,x,y,z,w,h,d,r)=>item(g,new RoundedBoxGeometry(w,h,d,3,r),m,x,y,z)
const ball=(g,m,x,y,z,w,h=w,d=w)=>{
 const o=item(g,new T.SphereGeometry(1,20,16),m,x,y,z);o.scale.set(w,h,d);return o
}
function stick(root,material,r1,r2=r1){
 const obj=item(root,new T.CylinderGeometry(r2,r1,1,16),material)
 return (a,b)=>{obj.position.lerpVectors(a,b,.5);obj.scale.y=a.distanceTo(b);obj.quaternion.setFromUnitVectors(up,b.clone().sub(a).normalize())}
}
function loft(root,color,rows,scale){
 const obj=item(root,new T.LatheGeometry(rows.map(([y,r])=>new T.Vector2(r,y)),36),color);obj.scale.z=scale;return obj
}
function face(parent,patient){
 const head=group(parent),s=patient?light:skin,eyes=[]
 ball(head,s,0,0,.01,.101,.132,.113)
 ball(head,s,0,-.045,.035,.086,.084,.093)
 ball(head,hair,0,.044,-.021,.113,.113,.128)
 for(let i=0;i<13;i++){
   const a=i/13*pi*2
   ball(head,hair,.078*Math.cos(a),.068+.029*Math.sin(a),.075*Math.sin(a)-.017,.043,.047,.05)
 }
 for(const i of [-1,1]){
   ball(head,s,i*.099,-.016,0,.018,.032,.02)
   ball(head,hair,i*.039,.013,.118,.025,.004,.006).rotation.z=i*(patient?.04:-.32)
   eyes.push(ball(head,dark,i*.04,-.006,.119,.012,patient?.0025:.007,.004))
 }
 ball(head,s,0,-.027,.125,.014,.017,.014)
 const mouth=ball(head,mat(0x6a2c2d),0,-.064,.122,.021,.003,.004)
 head.userData.expression=(blink,speech)=>{
   for(const eye of eyes)eye.scale.y=.002+.006*(1-blink)
   mouth.scale.y=.003+.0076*speech
   mouth.scale.x=.021-.004*speech
   mouth.position.y=-.064-.004*speech
 }
 if(!patient){
   const cap=mat(0x212037)
   ball(head,cap,0,.094,-.006,.124,.086,.142)
   ball(head,cap,0,.07,-.127,.111,.011,.11)
   ball(head,red,0,.18,-.005,.014,.006,.014)
   round(head,red,0,.102,-.141,.053,.019,.008,.003)
 }
 return head
}
function palm(group0,s,side){
 const p=group(group0)
 ball(p,s,0,.038,0,.041,.061,.023)
 for(let i=0;i<4;i++){
   const x=(i-1.5)*.018
   ball(p,s,x*1.14,.11-Math.abs(i-1)*.008,0,.0105,.053-Math.abs(i-1)*.006,.012).rotation.z=-x*4.8
 }
 ball(p,s,-side*.042,.049,0,.015,.039,.017).rotation.z=side*.51
 return p
}
function human(parent,patient=false){
 const base=group(parent),body=group(base),s=patient?light:skin,top=patient?blue:red
 const head=face(body,patient);head.position.set(0,.69,.008)
 const shoulder=.49
 loft(body,top,[[-.083,0],[-.08,.188],[-.044,.194],[.005,.183],[.09,.166],[.29,.194],[.43,.224],[.498,.215],[.539,.112],[.547,.062]],.69)
 stick(body,s,.071,.061)(v(0,.51,0),v(0,.64,0))
 const collar=item(body,new T.TorusGeometry(.098,.019,10,36),dark,0,.531,0);collar.rotation.x=pi*.5
 // Banda de la mânecă și brățara de festival leagă planurile apropiate.
 const arms=[],legs=[]
 for(const side of [-1,1]){
   const h=v(.102*side,0,0)
   const thigh=stick(base,dark,.097,.077),leg=stick(base,dark,.079,.059)
   const knee=ball(base,dark,0,0,0,.078)
   const shoe=round(base,mat(0xd6d0bc),0,0,0,.134,.12,.258,.047)
   legs.push((k,f)=>{thigh(h,k);leg(k,f);knee.position.copy(k);shoe.position.copy(f);shoe.position.z+=.044})
   const a=v(side*.202,shoulder,0)
   ball(body,top,...a.toArray(),.081,.078,.092)
   const upper=stick(body,top,.09,.078),band=stick(body,dark,.079,.078)
   const bicep=stick(body,s,.057,.048),fore=stick(body,s,.053,.033),watch=stick(body,acid,.042,.041),trim=stick(body,dark,.042,.042)
   const elbow=ball(body,s,0,0,0,.051)
   const hand=palm(body,s,side)
   arms.push((e,w,dir)=>{
     upper(a,a.clone().lerp(e,.57));band(a.clone().lerp(e,.56),a.clone().lerp(e,.62));bicep(a.clone().lerp(e,.58),e)
     elbow.position.copy(e);fore(e,w);watch(e.clone().lerp(w,.81),e.clone().lerp(w,.91));trim(e.clone().lerp(w,.91),e.clone().lerp(w,.95))
     hand.position.copy(w);hand.quaternion.setFromUnitVectors(up,(dir||w.clone().sub(e)).normalize())
   })
 }
 return {base,body,head,arms,legs}
}
function story(root){
 const a=human(root),b=human(root,true)
 b.base.position.set(.13,.185,.23);b.base.rotation.y=-.83
 b.body.rotation.x=-.83
 b.head.rotation.x=.52;b.head.rotation.z=.21
 b.legs[0](v(-.12,.025,.429),v(-.14,-.07,.86));b.legs[1](v(.126,.219,.352),v(.16,-.075,.705))
 for(const i of [-1,1])b.arms[(i+1)/2](v(i*.26,.215,.105),v(i*.267,-.048,.227),v(0,-.82,.35))
 return (t,start,second)=>{
   const kneel=start===24.5||start===72.5||start===20||window.mesh&&(start===32.5||start===37)
   b.body.scale.y=1+.009*Math.sin(t*5)
   a.base.position.set(kneel?-.08:0,kneel?.462:.947,kneel?-.36:0)
   a.base.rotation.y=kneel?.42:0
   const breath=Math.sin(t*4.2)
   a.body.rotation.x=kneel?.41+.033*breath:0
   a.head.rotation.x=kneel?.155+.056*breath:-.19+.04*breath
   a.head.rotation.y=kneel?.365:.06*Math.sin(t*2.7)
   a.legs[0](kneel?v(-.28,.012,.39):v(-.15,-.412,.029),kneel?v(-.28,-.352,.24):v(-.18,-.823,.01))
   a.legs[1](kneel?v(.19,-.337,.189):v(.143,-.412,.059),kneel?v(.22,-.344,-.231):v(.171,-.823,.102))
   if(window.jury){
     const nod=ease(second,51.68,52.64)-ease(second,52.64,53.42)
     const blink=twinkle(second,[12.6,35.65,38.9,52.25,54.86])
     const spoken=window.mesh&&second<17.5?
       [[14.66,14.89],[14.93,15.11],[15.11,15.37],[15.5,15.73],[15.73,15.99],[16.29,16.56],[16.56,16.83],[16.84,17.1]]:
       [[54.04,54.29],[54.34,54.61],[54.85,55.08],[55.08,55.31],[55.31,55.55]]
     const voice=syllables(second,spoken)
     a.head.userData.expression(blink,voice)
     a.head.rotation.x+=.12*nod
     a.head.rotation.z=kneel?-.12+.041*breath:.018*breath
     a.head.rotation.y+=kneel?.055*breath:0
     if(kneel){
       b.head.rotation.y=-.24-.15*ease(second,51.95,53.5)
       b.head.rotation.z=.162+.027*breath
     }
   }
   if(kneel){
      a.arms[0](v(-.335,.194,.111),v(-.32,.031,.325),v(.38,-.3,1))
      a.arms[1](v(.334,.263,.156),v(.33,.171,.395),v(.35,-.3,.65))
   }else{
     // Rotire în jurul umerilor și flexie independentă a antebrațelor.
     const lift=ease(t,52.25,54.1),cross=ease(t,53.42,54.82)
     for(const i of [-1,1]){
       let alpha=.16+2.94*lift+.04*breath
       const e=v(i*(.202+.308*Math.sin(alpha)),.49-.308*Math.cos(alpha),.076+lift*(.073+i*.054))
       const angle=.13+2.88*ease(t,52.06,53.68)+1.045*cross
       const w=e.clone().add(v(i*.299*Math.sin(angle),-.299*Math.cos(angle),.057))
       a.arms[(i+1)/2](e,w)
     }
   }
 }
}
function mobile(root){
 const g=group(root),screen=document.createElement('canvas')
 screen.width=720;screen.height=1500
 const ctx=screen.getContext('2d'),texture=new T.CanvasTexture(screen);texture.colorSpace=T.SRGBColorSpace
 const metal=mat(0x657389,.2),black=mat(0x0b0c1a)
 round(g,metal,0,0,0,.081,.164,.009,.004)
 round(g,black,0,0,.0036,.080,.163,.004,.002)
 for(let i=0;i<2;i++)round(g,metal,-.0405,.039-i*.019,0,.0013,.013,.002,.0005)
 item(g,new T.PlaneGeometry(.075,.15625),new T.MeshBasicMaterial({map:texture}),0,0,.00575)
 const grip=group(g)
 ball(grip,skin,.018,-.044,-.028,.051,.068,.024)
 stick(grip,skin,.038,.03)(v(.08,-.176,-.04),v(.04,-.07,-.03))
 stick(grip,acid,.036,.035)(v(.055,-.11,-.034),v(.052,-.102,-.034))
 for(let i=0;i<4;i++)ball(grip,skin,-.0405,-.057+i*.018,0,.0088,.0095,.013)
 const thumb=group(grip,.049,-.051,.004)
 ball(thumb,skin,-.007,.03,.008,.013,.043,.012)
 ball(thumb,light,-.009,.057,.019,.009,.013,.003)
 const text=(s,y,size,color='#fafafc')=>{ctx.fillStyle=color;ctx.font='700 '+size+'px Arial';ctx.textAlign='center';ctx.fillText(s,360,y)}
 const ring=(r,c,w,u=1)=>{ctx.beginPath();ctx.arc(360,723,r,-pi/2,-pi/2+u*2*pi);ctx.strokeStyle=c;ctx.lineWidth=w;ctx.stroke()}
 return (t,start,u)=>{
   const ack=start===44,press=ease(t,29.45,29.96)-ease(t,32,32.4)
   g.position.set(-102+.053,1.3+.002*Math.sin(t*2),83)
   g.rotation.set(-.07+.024*Math.sin(t*2),pi+.21-.18*u,.156-u*.14)
   thumb.rotation.z=.33+press*.44
   thumb.position.z=.006-press*.007
   const yes=t>=44.88
   let c=ack?(yes?'#bbff54':'#68d2ff'):'#ff4a38'
   const progress=ease(t,29.95,31.95)
   ctx.fillStyle='#070b1a';ctx.beginPath();ctx.roundRect(0,0,720,1500,54);ctx.fill()
   ctx.fillStyle='#000';ctx.beginPath();ctx.roundRect(269,17,182,45,24);ctx.fill()
   text('VOOST',188,49);text('EXERCIȚIU',247,26,'#a4b2c9')
   text(ack?'RESCUE MESH':'Fără semnal mobil',374,36,ack?'#a1aabe':'#ffb79a')
   for(let j=0;j<3;j++)ring(202+j*26,c+'46',3)
   ring(216,'#282e3a',13)
   ring(216,c,13,ack?1:progress)
   ctx.beginPath();ctx.arc(360,723,196,0,2*pi);ctx.fillStyle=c;ctx.fill()
   if(!ack)text('SOS',761,131,'#1b0e1c')
   else{
     ctx.beginPath();ctx.moveTo(266,725);ctx.lineTo(339,797);ctx.lineTo(469,651)
     ctx.lineWidth=28;ctx.lineCap='round';ctx.lineJoin='round';ctx.strokeStyle='#091527';ctx.stroke()
   }
   text(ack?(yes?'Alertă preluată':'Alertă primită'):(progress==1?'Alertă trimisă':'Ține apăsat'),1132,66)
   text(ack?(yes?'Un operator a preluat cazul.':'A ajuns la dispecerat.'):(progress==1?'Aștept confirmarea':'2 secunde'),1211,37,'#a6b0ca')
   ctx.fillStyle='white';ctx.fillRect(240,1453,240,9)
   texture.needsUpdate=true
 }
}
function drone(root){
 const body=mat(0xced2da,.23),ink=mat(0x252730,.12),led=glow(0x00ffca,3)
 round(root,body,0,0,0,.182,.087,.276,.038)
 round(root,ink,0,-.025,0,.185,.062,.27,.03)
 round(root,body,0,.045,-.02,.101,.022,.15,.01)
 round(root,ink,0,-.071,.124,.102,.077,.081,.019)
 for(const [r,z,c] of [[.034,.174,body],[.03,.181,ink],[.023,.183,mat(0x154670,.23)],[.016,.185,dark]]){
    item(root,new T.CylinderGeometry(r,r,.012,32),c,0,-.072,z).rotation.x=pi/2
 }
 ball(root,white,.008,-.064,.193,.003)
 const rotors=[]
 for(const i of [-1,1])for(const j of [-1,1]){
   const x=.25*i,z=.2*j
   stick(root,ink,.028,.017)(v(.049*i,.005,.052*j),v(x,.027,z))
   stick(root,body,.012,.008)(v(.074*i,-.023,.077*j),v(i*.144,-.142,.1*j))
   item(root,new T.CylinderGeometry(.026,.021,.05,20),ink,x,.033,z)
   ball(root,j>0?led:glow(0xff0030,3),x,.008,z,.017,.006,.017)
   const hub=group(root,x,.066,z)
   ball(hub,body,0,0,0,.016,.009,.016)
   ball(hub,ink,0,0,0,.151,.002,.012)
   item(hub,new T.CylinderGeometry(.148,.148,.002,40),new T.MeshBasicMaterial({transparent:true,opacity:.16,color:0xbbccdd}))
   rotors.push(hub)
 }
 return(t,u)=>{
   root.position.copy(v(-113+3*u,22+u+.14+.033*Math.sin(t*4),83.81+u-.19*Math.sin(u*pi)))
   root.rotation.set(.16+.064*Math.cos(t*2),pi-.64+u*1.1,.07*Math.cos(t*3))
   rotors.forEach((g,i)=>g.rotation.y=t*167*(i%2?1:-1))
 }
}
const twinkle=(t,list)=>Math.max(0,...list.map(at=>1-ease(Math.abs(t-at),0,.12)))
const syllables=(t,list)=>Math.max(0,...list.map(([a,b])=>t>a&&t<b?Math.sin((t-a)/(b-a)*pi):0))
export function actors(scene,camera){
 const cast=group(scene,-102,0,83),phone=group(scene),air=group(scene)
 const desk=dispatch(scene),perform=story(cast),device=mobile(phone),fly=drone(air)
 const key=new T.PointLight(0xffcc98,0,5),edge=new T.PointLight(0x34ccff,0,6)
 scene.add(key,edge)
 const fill=new T.PointLight(0xffdbc2,0,3.8)
 scene.add(fill);fill.position.set(-101.2,1.66,84.43)
 const path=[[-102,2,83],[-82,2,73],[-64,2,58],[-48,2,44],[-30,4.2,47]]
 const relays=path.slice(1,4).map(([x,y,z],i)=>{
    const a=human(scene,true)
    a.base.position.set(x,.96,z)
    a.base.rotation.y=-.74+i*.91
    a.legs[0](v(-.12,-.41,.03),v(-.14,-.83,0));a.legs[1](v(.121,-.41,0),v(.16,-.83,.08))
    a.arms[0](v(-.277,.194,.073),v(-.04,.284,.297),v(.26,.26,1))
    a.arms[1](v(.242,.231,.131),v(.045,.296,.298),v(-.22,.93,.12))
    a.head.rotation.x=.4
    round(a.body,acid,0,.409,.326,.085,.16,.013,.008)
    const lamp=new T.PointLight(0xcdff65,4,4);lamp.position.set(0,1.3,-.17);a.base.add(lamp)
    return a
 })
 return (t,start,u,cut,second)=>{
   for(const a of relays)a.base.visible=t>=32.5&&t<40
   fill.intensity=start===72.5||start===24.5?1.32:0
   desk(t,second,cut);cast.visible=[20,24.5,32.5,37,52,56,64,72.5].includes(start)
   phone.visible=start===28||start===44;air.visible=start===60
   key.intensity=0;edge.intensity=0
   if(cast.visible){
     perform(t,start,second)
     key.position.set(-103.3,2.7,84.25);key.intensity=6+.6*Math.sin(t*4)
     edge.position.set(-100.6,2.8,81.4);edge.intensity=9
     if([24.5,52,56,72.5].includes(start))window.focal=camera.position.distanceTo(v(-102, start>=52&&start<70?1.8: .74,83.08))
   }
   if(phone.visible){
     device(t,start,u)
     window.focal=camera.position.distanceTo(v(-102,1.3,83))
     key.position.set(-102.2,1.45,82.77);key.intensity=.103
     edge.position.set(-101.82,1.28,82.88);edge.intensity=.06
   }
   if(air.visible){
     fly(t,u);window.focal=camera.position.distanceTo(air.position)
     key.position.copy(air.position).add(v(.64,.45,-.66));key.intensity=1.55
     edge.position.copy(air.position).add(v(-.3,.16,.51));edge.intensity=2.2
   }
   return [...path,[-102,1,83],[-102,2.1,83],[-102,.32,83],[-30,2,47]]
 }
}
function dispatch(root){
 const floor=group(root,-30,.05,47)
 floor.rotation.y=3.45
 const p=human(floor,true)
 p.base.position.set(.875,1.144,.464)
 p.legs[0](v(-.12,-.41,.03),v(-.14,-.83,0));p.legs[1](v(.121,-.41,0),v(.16,-.83,.08))
 p.arms[0](v(-.27,.194,.073),v(-.18,.094,.36),v(.3,-.13,1))
 p.arms[1](v(.274,.289,.199),v(.174,.547,.124),v(-.5,.9,-.15))
 for(const s of [-1,1]){
    ball(p.head,dark,.119*s,0,0,.03,.063,.058)
    ball(p.head,acid,.142*s,0,0,.011,.035,.032)
 }
 item(p.head,new T.TorusGeometry(.137,.011,10,30,pi),dark,0,.019,0)
 stick(p.head,dark,.005)(v(.128,0,.04),v(.037,-.058,.145))
 ball(p.head,dark,.037,-.058,.145,.021,.01,.011)
 round(floor,dark,.863,1.168,1,.43,.013,.282,.008)
 const display=round(floor,mat(0x465269),.863,1.316,1.135,.425,.303,.017,.007)
 display.rotation.x=.12
 round(floor,white,.863,1.316,1.151,.064,.017,.006,.003)
 const replay=window.jury?operatorDisplay(display):null
 if(window.jury){
   for(let j=0;j<5;j++)for(let i=0;i<14;i++){
     round(floor,mat(0x394358,.08),.687+.027*i,1.177,.929+.038*j,.025,.004,.03,.001)
   }
 }
 const lamp=new T.PointLight(0x98f5ff,1.04,2.4)
 floor.add(lamp);lamp.position.set(.76,1.62,1.16)
 const lightTwo=new T.PointLight(0xffc7a6,1.45,3)
 floor.add(lightTwo);lightTwo.position.set(1.46,2.42,.84)
 return (t,second,cut)=>{
  floor.visible=t>=20&&t<49
  p.head.rotation.x=.21+.08*Math.sin(t*5)
  p.head.rotation.y=-.12+Math.sin(t*2.7)*.09
  if(replay){
    replay(second)
    const speech=window.mesh?second-8.6:second
    p.head.userData.expression(twinkle(speech,[26.25,27.28,47.73]),syllables(speech,[[26.23,26.49],[26.5,26.74],[26.76,26.93],[26.95,27.18],[27.18,27.47]]))
    p.head.rotation.x=.25+.048*Math.sin(second*6)+.14*(ease(second,47.42,47.8)-ease(second,47.8,48.36))
    p.head.rotation.y=-.084+.044*Math.cos(second*5)
    const shift=ease(speech,25.9,26.86)-ease(speech,27.23,27.65)
    p.arms[0](v(-.257,.22,.111),v(-.169+.061*shift,.097,.385+.03*shift),v(.27,-.11,1))
  }
 }
}
