const cv=document.querySelector('canvas'),ctx=cv.getContext('2d',{alpha:false}),W=1920,H=1080
const paper='#fff8e9',lime='#ccff52',sea='#72d9ff',orange='#ff694d',ink='#080b19'
const img=new Image(),pi=Math.PI,clamp=x=>Math.max(0,Math.min(1,x))
const ramp=(t,a,b)=>clamp((t-a)/(b-a)),smooth=x=>x*x*(3-2*x),ease=x=>1-Math.pow(1-x,4)
function text(str,x,y,px,style='sans',color=paper,align='left',spacing=0){
 ctx.save()
 const family=style==='huge'?'italic 900 '+px+'px "Barlow Condensed"':style==='serif'?'italic 500 '+px+'px Newsreader':(style==='light'?500:700)+' '+px+'px "Inter Tight"'
 ctx.font=family;ctx.textAlign=align;ctx.fillStyle=color;ctx.letterSpacing=spacing+'px';ctx.fillText(str,x,y)
 ctx.restore()
}
const mask=(a,b,c,d,fn)=>{const alpha=smooth(ramp(clock,a,b))*smooth(ramp(clock,d,c));if(!alpha)return;ctx.save();ctx.globalAlpha*=alpha;fn(ease(ramp(clock,a,b+.2)));ctx.restore()}
function rectangle(x,y,w,h,color){ctx.fillStyle=color;ctx.fillRect(x,y,w,h)}
function black(value){if(value>0)rectangle(0,0,W,H,'rgba(4,6,17,'+clamp(value)+')')}
function shade(x,y,tx,ty,amt){
 const g=ctx.createLinearGradient(x,y,tx,ty)
 g.addColorStop(0,'rgba(4,7,18,'+amt+')');g.addColorStop(1,'rgba(4,7,18,0)');rectangle(0,0,W,H,g)
}
function logo(x,y,z,col=orange){
 ctx.save();ctx.translate(x,y);ctx.scale(z,z);ctx.lineJoin='round';ctx.lineCap='round';ctx.strokeStyle=col;ctx.lineWidth=5.2
 ctx.stroke(new Path2D('M4 10l8 14M12 6l12 21L36 6M22 6l3 5'));ctx.restore()
}
function glint(x,y,r,col,a){
 const gradient=ctx.createRadialGradient(x,y,0,x,y,r)
 gradient.addColorStop(0,col);gradient.addColorStop(1,col+'00');ctx.save();ctx.globalAlpha*=a;ctx.globalCompositeOperation='lighter'
 rectangle(x-r,y-r,2*r,2*r,gradient);ctx.restore()
}
function dot(x,y,r,col,stroke=0){
 ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);if(!stroke){ctx.fillStyle=col;ctx.fill()}else{ctx.strokeStyle=col;ctx.lineWidth=stroke;ctx.stroke()}
}
function line(points,c,w=3){ctx.strokeStyle=c;ctx.lineWidth=w;ctx.beginPath();for(const [x,y] of points)ctx.lineTo(x,y);ctx.stroke()}
function brackets(x,y,w,h,c,thick=4){
 for(const i of [-1,1])for(const j of [-1,1]){
  const a=x+i*w/2,b=y+j*h/2,l=Math.min(w,h)*.155
  line([[a-l*i,b],[a,b],[a,b-l*j]],c,thick)
 }
}
function mark(x,y,color,label){
 ctx.save()
 ctx.fillStyle=ink
 ctx.font='700 28px "Inter Tight"'
 const width=ctx.measureText(label).width+44
 ctx.beginPath();ctx.roundRect(x-width/2,y-35,width,53,8);ctx.fill()
 text(label,x,y+1,28,'sans',color,'center')
 ctx.restore()
}
function wave(x,y,r,u,c){
 ctx.save();ctx.globalAlpha*=1-u;dot(x,y,r*(.35+u),c,3);ctx.restore()
}
function route(t,m,times=[32.69,33.94,35.65,37.78,39.46]){
 const c=lime
 ctx.save();ctx.lineJoin='round';ctx.lineCap='round'
 for(let i=0;i<4;i++){
   const k=ramp(t,times[i],times[i+1])
   if(!k)continue
   const [x,y]=m[i],[tx,ty]=m[i+1]
   const point=u=>[x+(tx-x)*u,y+(ty-y)*u-4*u*(1-u)*Math.hypot(tx-x,ty-y)*.16]
   const list=Array.from({length:42},(_,j)=>point(k*j/41))
   line(list,ink+'af',12)
   ctx.shadowBlur=22;ctx.shadowColor=c;line(list,c,5);ctx.shadowBlur=0
   const pos=point(k)
   if(k<1){
    glint(...pos,80,c,.6);dot(...pos,12,paper)
   }
 }
 for(let i=0;i<5;i++){
   if(t<times[i])continue
   const [x,y]=m[i],color=i===0?orange:i===4?sea:c
   wave(x,y,63,(t-times[i])%.94/.94,color)
   glint(x,y,64,color,.38);dot(x,y,20,ink);dot(x,y,16,color,4);dot(x,y,7,color)
   if(i===4||i===0&&t<times[1]+.42)mark(x,y-58,color,i?'Dispecerat':'SOS')
 }
 ctx.restore()
}
function episode(x,y,number,txt,color,sub,k){
 ctx.save();ctx.translate(x+36*(1-k),y)
 if(window.mesh){
   rectangle(0,-25,7,30,color)
   text(sub,26,0,28,'sans',color,'left',3.3)
 }else{
   rectangle(0,-29,66,39,color)
   text(number,33,1,29,'sans',ink,'center')
   text(sub,88,0,28,'sans',color,'left',3.3)
 }
 text('VOOST',-4,145,151,'huge',paper,'left',-1)
 text(txt,-4,273,151,'huge',color,'left',-1)
 ctx.restore()
}
let clock
const vignette=ctx.createRadialGradient(960,505,310,960,505,1150)
vignette.addColorStop(0,'rgba(4,6,17,0)');vignette.addColorStop(1,'rgba(4,6,17,.4)')
async function frame(t,id,m){
 clock=t;img.src='data:image/jpeg;base64,'+id;await img.decode()
 ctx.globalAlpha=1
 ctx.drawImage(img,0,0)
 rectangle(0,0,W,H,vignette)
 shade(0,0,0,183,.41)
 if(t<5)shade(0,1080,1203,190,.59)
 mask(.39,1.08,4.43,5,k=>{
   ctx.translate(124,716+(1-k)*39)
   text('COSTINEȘTI',0,45,158,'huge',paper,'left',-2)
   text('Beach, Please!    /    iulie 2025',10,136,59,'serif')
 })
 mask(5,5.48,14.95,15.46,k=>{
   shade(0,1080,0,689,.78)
   rectangle(118,895,5,85,orange)
   text('POVESTE REALĂ',149,921,29,'sans',paper,'left',4.2)
   text('Mărturie publicată de Turnul Sfatului în iulie 2025',149,975,37,'light')
 })
 mask(7.84,8.0,8.02,8.34,k=>glint(890,450,1258,'#ffb886',.31))
 mask(15.15,15.95,19.5,20.07,k=>{
   black(.7)
   text('Dar dacă',960,450+36*(1-k),93,'serif',paper,'center',-2)
   mask(16.87,17.33,19.61,20,kk=>{
    text('nu se putea ridica?',960,602+37*(1-kk),154,'serif',paper,'center',-4)
   })
 })
 mask(20,20.48,24.04,24.5,k=>{
  const [x,y]=m[5]
  wave(x,y,124,((t-20)*.87)%1,orange);wave(x,y,96,((t-20)*.87+.34)%1,orange)
  brackets(x,y,142,142,paper,3)
  shade(0,1080,0,713,.72)
  text('SCENARIU FICTIV',117,970,32,'sans',paper,'left',4)
 })
 mask(28.08,28.59,32.12,32.5,k=>{
  shade(W,0,940,0,.92)
  episode(1101,396,'01','RESCUE MESH',lime,'FĂRĂ SEMNAL MOBIL',k)
 })
 mask(32.5,32.81,39.75,40.02,k=>{
  black(.2)
  route(t,m)
  shade(0,0,0,253,.47)
  text('VOOST RESCUE MESH',103,132,44,'huge',paper)
  text('Prin telefoanele voluntarilor',104,185,34,'light')
 })
 mask(40.0,40.33,41.68,42.11,k=>{
  shade(0,H,0,649,.7);text('Alertă primită',125,939+(1-k)*25,107,'serif',sea)
 })
 mask(42.08,42.41,43.72,44.04,k=>{
  shade(0,H,0,699,.7)
  const a=132,b=937
  for(let i=0;i<21;i++){const h=6+(.55+.45*Math.sin(i*.68+t*18))*Math.sin(i/20*pi)*60;rectangle(a+8*i,b-h/2,4,h,sea)}
  text('OPERATOR',335,950,32,'sans',paper,'left',4.2)
 })
 mask(44.83,45.23,48.47,49,k=>{
   shade(W,0,975,0,.93)
   text('Alertă',1120,511+40*(1-k),118,'serif')
   text('preluată.',1110,636+40*(1-k),144,'serif',lime)
 })
 mask(49,49.5,51.58,52,k=>{
   black(.58);text('Și fără telefon?',960,594+26*(1-k),154,'serif',paper,'center',-3)
 })
 mask(56,56.38,59.64,60,k=>{
   shade(0,0,845,0,.91)
   episode(104,392,'02','X',lime,'FĂRĂ TELEFON',k)
   const [x,y]=m[6]
   brackets(x,y+132,504+(1-k)*135,392+(1-k)*135,lime,4)
   mask(56.82,57.22,59.72,59.96,q=>{
    const yy=y+96
    line([[x+250,yy],[x+335,yy],[x+375,yy-40],[x+406,yy-40]],lime,3)
    mark(x+509,yy-29,lime,'Posibil semnal')
    text('CAMERA SCENEI',x+510,yy+40,23,'sans',paper,'center',2.4)
   })
 })
 mask(60,60.44,63.72,64,k=>{
   shade(0,H,0,602,.84)
   text('Vedere din dronă',109,890+(1-k)*20,86,'serif')
   text('SCENARIU SIMULAT',116,966,29,'sans',paper,'left',3.7)
 })
 mask(64.07,64.68,68.12,68.5,k=>{
   const [x,y]=m[5],size=194+clamp((t-64)/4)*115
   black(.14)
   brackets(x,y,size+160*(1-k),size+135*(1-k),lime,4)
   wave(x,y,size*.68,(t-64)%1,lime)
   shade(0,H,0,734,.83)
   text('Operatorul verifică semnalul.',112,960+27*(1-k),71,'serif')
   text('SCENA PRINCIPALĂ',115,864,28,'sans',lime,'left',4.6)
 })
 mask(68.51,69.22,72.02,72.5,k=>{
   shade(0,H,0,636,.78);text('O mare de oameni.',107,960+(1-k)*30,104,'serif',paper)
 })
 mask(77,77.82,83.5,84,k=>{
   black(.66)
   ctx.save();ctx.translate(960,497+32*(1-k));ctx.scale(.93+.07*k,.93+.07*k)
   logo(-377,-115,4.5)
   text('VOOST',-162,13,212,'huge',paper,'left',-3.1)
   ctx.restore()
   mask(78.55,79.18,83.5,84,kk=>text('Viața, pe primul loc.',960,675+34*(1-kk),102,'serif',paper,'center',-2.2))
   text(window.mesh?'VOOST RESCUE MESH':'VOOST RESCUE MESH     +     VOOST X',960,852,33,'sans',lime,'center',4.7)
 })
 mask(.08,.38,83.49,83.92,k=>{
   ctx.save()
   ctx.shadowColor='rgba(0,0,0,.9)';ctx.shadowBlur=9
   text('EXERCIȚIU   /   SIMULARE 3D',1826,85,24,'sans',paper,'right',2.45)
   ctx.restore()
 })
 if(t<.6)black(1-smooth(ramp(t,0,.6)))
 if(t>=83.33)black(smooth(ramp(t,83.33,83.91)))
 return cv.toDataURL('image/jpeg',.962).split(',')[1]
}
