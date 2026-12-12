import {chromium} from '../../festival/node_modules/playwright-core/index.mjs'
import {readFileSync as read,writeFileSync as write} from 'node:fs'
import {pathToFileURL} from 'node:url'
import {resolve} from 'node:path'
import {jury,mesh,original,out} from './editie.mjs'
const browser=await chromium.launch({executablePath:'/usr/bin/google-chrome',headless:true,args:['--disable-gpu']})
try{
 const page=await browser.newPage({offline:true,viewport:{width:1920,height:1080}})
 await page.goto(pathToFileURL(resolve(out+'/montaj.html')).href)
 const result=await page.evaluate(async([src,gesture,solo,long])=>{
   for(const t of ['italic 900 60px "Barlow Condensed"','italic 500 60px Newsreader','700 40px "Inter Tight"'])await document.fonts.load(t,'AȘȚăîșâ')
   img.src='data:image/jpeg;base64,'+src
   await img.decode();ctx.drawImage(img,0,0)
   if(gesture){
     const x=new Image();x.src='data:image/jpeg;base64,'+gesture
     await x.decode()
     const curtain=ctx.createLinearGradient(501,0,1158,0)
     curtain.addColorStop(0,'#0000');curtain.addColorStop(1,'#000')
     const layer=document.createElement('canvas');layer.width=W;layer.height=H
     const painter=layer.getContext('2d')
     if(solo)painter.drawImage(x,443,0,1920,1080)
     else painter.drawImage(x,361,-88,2170,1221)
     painter.globalCompositeOperation='destination-in'
     painter.fillStyle=curtain;painter.fillRect(0,0,W,H)
     ctx.drawImage(layer,0,0)
   }
   rectangle(0,0,W,H,vignette);shade(0,0,1190,0,.96);shade(0,H,0,650,.74)
   logo(110,91,2.4);text('VOOST',229,159,86,'huge',paper,'left',-1)
   text('RĂMÂN',94,509,252,'huge',paper,'left',-4)
   text('CU TINE.',96,718,252,'huge',lime,'left',-4)
   text('Viața, pe primul loc.',110,839,79,'serif',paper)
   text(solo?'VOOST RESCUE MESH':'VOOST RESCUE MESH    +    VOOST X',117,976,32,'sans',paper,'left',3)
   text(long?'64,5 S    /    SIMULARE 3D':gesture?'60 S    /    SIMULARE 3D':'EXERCIȚIU   /   SIMULARE 3D',1812,976,26,'sans',paper,'right',2)
   return cv.toDataURL('image/png').split(',')[1]
 },[read(jury?out+'/scene/0120.jpg':'build/scene/0208.jpg').toString('base64'),mesh||original?read(mesh?'build/mesh/scene/0304.jpg':'build/scene/0620.jpg').toString('base64'):
      jury?read(out+'/scene/0931.jpg').toString('base64'):null,mesh||original,original])
 write(process.argv[2]||out+'/Coperta.png',Buffer.from(result,'base64'))
}finally{await browser.close()}
