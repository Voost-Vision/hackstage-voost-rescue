function returnPath(t,m){
 const times=[36.39,37.25,38.27,39.35,40.5]
 ctx.save()
 ctx.lineJoin='round';ctx.lineCap='round'
 black(.2)
 for(let i=0;i<4;i++){
   const k=ramp(t,times[i],times[i+1])
   if(!k)continue
   const [x,y]=m[4-i],[tx,ty]=m[3-i]
   const point=u=>[x+(tx-x)*u,y+(ty-y)*u-4*u*(1-u)*Math.hypot(tx-x,ty-y)*.16]
   const points=Array.from({length:42},(_,j)=>point(k*j/41))
   line(points,ink+'af',12)
   ctx.shadowBlur=18;ctx.shadowColor=lime;line(points,lime,5);ctx.shadowBlur=0
   if(k<1){
    const current=point(k)
    glint(...current,94,lime,.55);dot(...current,13,paper)
   }
 }
 for(let i=0;i<5;i++){
   if(t<times[i])continue
   const [x,y]=m[4-i]
   if(x< -100||x>2020||y< -100||y>1180)continue
   wave(x,y,i===4?115:65,(t-times[i])%.9/.9,lime)
   glint(x,y,62,lime,.38);dot(x,y,20,ink);dot(x,y,16,lime,4);dot(x,y,7,lime)
   if(i===0&&t<37.94)mark(x,y-58,lime,'Dispecerat')
 }
 shade(0,0,0,302,.63)
 text('VOOST RESCUE MESH',103,132,48,'huge',paper)
 text('Confirmarea se întoarce',104,187,36,'light')
 ctx.restore()
}
async function meshFrame(t,id,m){
 if(t<14.5||t>=48.5)return juryFrame(t,id,m)
 if(t>=17.5&&t<27.5)return juryFrame(t-3,id,m)
 clock=t;img.src='data:image/jpeg;base64,'+id;await img.decode()
 ctx.globalAlpha=1
 ctx.drawImage(img,0,0)
 rectangle(0,0,W,H,vignette);shade(0,0,0,170,.45)
 mask(27.5,27.75,28.76,29,k=>{
    shade(0,H,0,574,.77)
    text('Dispecerat',109,939+(1-k)*26,97,'serif',paper)
 })
 const status=(a,b,color,word)=>mask(a,a+.33,b-.31,b,k=>{
    shade(W,0,951,0,.92)
    text('Alertă',1112,484+35*(1-k),113,'serif')
    text(word,1103,625+45*(1-k),149,'serif',color)
 })
 status(30.75,33.5,sea,'primită.')
 mask(33.5,33.72,36.03,36.25,k=>{
   shade(0,H,0,685,.8);audioBadge(t,107,924)
 })
 mask(36.25,36.52,40.84,41,()=>returnPath(t,m))
 status(41,44.5,lime,'preluată.')
 ctx.save()
 ctx.shadowColor='rgba(0,0,0,.93)';ctx.shadowBlur=9
 text('EXERCIȚIU   /   SIMULARE 3D',1826,76,25,'sans',paper,'right',2.45)
 ctx.restore()
 return cv.toDataURL('image/jpeg',.962).split(',')[1]
}
