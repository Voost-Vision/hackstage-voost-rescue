// Montajul de sală. Coordonate pentru 1920 × 1080, 24 cadre pe secundă.
function titleBand(x,y,label,col){
 rectangle(x,y-30,7,37,col)
 text(label,x+26,y,29,'sans',col,'left',3.3)
}
function audioBadge(t,x,y){
 ctx.save()
 for(let n=0;n<19;n++){
   const h=7+(Math.sin(1.69*n+t*27)*.35+.65)*48*Math.sin(n/18*pi)
   rectangle(x+n*8,y-h*.5,4,h,sea)
 }
 text('OPERATOR',x+184,y+11,31,'sans',paper,'left',3.5)
 ctx.restore()
}
function gesture(t,m){
 const [x,y]=m[6],p=ramp(t,35.42,36.62)
 const ready=p===1
 const col=ready?lime:paper
 const k=ease(ramp(t,35.25,35.72))
 brackets(x,y+100,526+127*(1-k),380+118*(1-k),col)
 shade(0,0,796,0,.91);shade(W,0,1280,0,.79)
 episode(100,393,'02','X',lime,'FĂRĂ TELEFON',k)
 const X=1499,Y=510
 text('CAMERA SCENEI',X,Y-91,27,'sans',paper,'center',3.1)
 rectangle(X-173,Y-53,346,6,'#ffffff49')
 rectangle(X-173,Y-53,346*p,6,col)
 if(ready){
   mask(36.62,36.93,40.46,40.51,()=>text('Posibil semn X',X,Y+30,52,'serif',lime,'center',-1))
 }else{
   text('Menține gestul',X,Y+30,52,'serif',paper,'center',-1)
 }
 text(ready?'Gest ținut cel puțin 1,2 s':'cel puțin 1,2 s',X,Y+91,34,'light',paper,'center')
}
async function juryFrame(t,id,m){
 clock=t;img.src='data:image/jpeg;base64,'+id;await img.decode()
 ctx.globalAlpha=1
 ctx.drawImage(img,0,0)
 rectangle(0,0,W,H,vignette);shade(0,0,0,170,.45)
 mask(.14,.6,3,3.25,k=>{
   shade(0,H,1160,275,.89)
   ctx.translate(111,725+29*(1-k))
   text('BEACH, PLEASE!',0,65,161,'huge',paper,'left',-1.6)
   text('Costinești, iulie 2025',9,161,70,'serif',paper)
 })
 mask(3.24,3.57,6.42,6.75,k=>{
   shade(0,H,0,643,.87)
   titleBand(111,877,'POVESTE REALĂ',paper)
   text('Mărturie publicată de Turnul Sfatului',110,955+28*(1-k),55,'serif')
 })
 mask(3.07,3.25,3.28,3.66,()=>glint(840,584,1158,'#ffc586',.32))
 mask(6.65,7,8.94,9.25,k=>{
   black(.65)
   text('Dar dacă',960,450+36*(1-k),93,'serif',paper,'center',-2)
   mask(7.37,7.72,8.99,9.25,kk=>{
    text('nu se putea ridica?',960,602+37*(1-kk),154,'serif',paper,'center',-4)
   })
 })
 mask(9.25,9.51,11.38,11.75,k=>{
   const [x,y]=m[5]
   const elapsed=t-9.25
   wave(x,y,142,(elapsed*.81)%1,orange);wave(x,y,109,(elapsed*.81+.42)%1,orange)
   brackets(x,y,154,154,paper,3)
   shade(0,H,0,714,.78)
   titleBand(108,949,'SCENARIU FICTIV',paper)
 })
 mask(14.5,14.93,18.64,19,k=>{
  shade(W,0,942,0,.91)
  episode(1102,391,'01','RESCUE MESH',lime,'FĂRĂ SEMNAL MOBIL',k)
 })
 mask(19,19.24,24.33,24.5,k=>{
  black(.19)
  route(t,m,[19.14,20.06,21.28,22.94,24.07])
  shade(0,0,0,274,.52)
  text('VOOST RESCUE MESH',103,132,48,'huge',paper)
  text('Prin telefoanele voluntarilor',104,187,36,'light')
 })
 mask(24.5,24.74,25.86,26.01,k=>{
  shade(0,H,0,560,.81);text('Alertă primită',111,937+(1-k)*25,108,'serif',sea)
 })
 mask(26,26.18,27.28,27.5,k=>{
  shade(0,H,0,692,.78);audioBadge(t,107,924)
 })
 mask(27.5,27.76,29.67,30,k=>{
   shade(W,0,933,0,.93)
   text('Alertă',1112,484+35*(1-k),113,'serif')
   mask(27.96,28.28,29.74,30,q=>{
     text('preluată.',1103,625+35*(1-q),150,'serif',lime)
   })
 })
 mask(30,30.23,31.72,32,k=>{
   black(.61);text('Și fără telefon?',960,599+26*(1-k),151,'serif',paper,'center',-3)
 })
 mask(35.25,35.52,40.21,40.5,()=>gesture(t,m))
 mask(40.5,40.82,44.22,44.5,k=>{
   shade(0,H,0,606,.84)
   text('Vedere din dronă',109,891+(1-k)*20,85,'serif')
   titleBand(114,963,'SCENARIU SIMULAT',paper)
   if(t>=42.75){
    const [x,y]=m[5],size=221+clamp((t-42.75)/1.75)*124
    brackets(x,y,size,size,lime,4)
    wave(x,y,size*.58,(t-42.75)%1,lime)
   }
 })
 mask(47.25,47.41,48.32,48.5,k=>{
   shade(0,H,0,690,.74)
   text('Operatorul verifică.',104,942+17*(1-k),88,'serif')
 })
 mask(48.5,48.91,51.25,51.5,k=>{
   shade(0,H,0,625,.82)
   text('O mare de oameni.',107,946+31*(1-k),105,'serif',paper)
 })
 mask(56,56.43,59.58,60,k=>{
   black(.68)
   ctx.save();ctx.translate(960,478+32*(1-k));ctx.scale(.93+.07*k,.93+.07*k)
   logo(-377,-115,4.5)
   text('VOOST',-162,13,212,'huge',paper,'left',-3.1)
   ctx.restore()
   mask(56.82,57.22,59.53,60,kk=>text('Viața, pe primul loc.',960,654+28*(1-kk),107,'serif',paper,'center',-2.2))
   text(window.mesh?'VOOST RESCUE MESH':'VOOST RESCUE MESH     +     VOOST X',960,836,34,'sans',lime,'center',4.4)
 })
 mask(.03,.24,59.43,59.84,k=>{
   ctx.shadowColor='rgba(0,0,0,.93)';ctx.shadowBlur=9
   text('EXERCIȚIU   /   SIMULARE 3D',1826,76,25,'sans',paper,'right',2.45)
 })
 if(t<.35)black(1-smooth(ramp(t,0,.35)))
 if(t>=59.5)black(smooth(ramp(t,59.5,59.95)))
 return cv.toDataURL('image/jpeg',.962).split(',')[1]
}
