import {chromium} from '../../festival/node_modules/playwright-core/index.mjs'
import {readFileSync as read,writeFileSync as write} from 'node:fs'
import {pathToFileURL} from 'node:url'
import {resolve} from 'node:path'
const browser=await chromium.launch({executablePath:'/usr/bin/google-chrome',headless:true,args:['--disable-gpu']})
try{
 const page=await browser.newPage({offline:true,viewport:{width:1920,height:1080}})
 await page.goto(pathToFileURL(resolve('build/montaj.html')).href)
 const result=await page.evaluate(async([src])=>{
   for(const t of ['italic 900 60px "Barlow Condensed"','italic 500 60px Newsreader','700 40px "Inter Tight"'])await document.fonts.load(t,'AȘȚăîșâ')
   img.src='data:image/jpeg;base64,'+src
   await img.decode();ctx.drawImage(img,0,0)
   rectangle(0,0,W,H,vignette);shade(0,0,1190,0,.96);shade(0,H,0,650,.74)
   logo(110,91,2.4);text('VOOST',229,159,86,'huge',paper,'left',-1)
   text('RĂMÂN',94,509,252,'huge',paper,'left',-4)
   text('CU TINE.',96,718,252,'huge',lime,'left',-4)
   text('Viața, pe primul loc.',110,839,79,'serif',paper)
   text('VOOST RESCUE MESH    +    VOOST X',117,976,32,'sans',paper,'left',3)
   text('EXERCIȚIU   /   SIMULARE 3D',1812,976,26,'sans',paper,'right',2)
   return cv.toDataURL('image/png').split(',')[1]
 },[read('build/scene/0208.jpg').toString('base64')])
 write(process.argv[2]||'build/Coperta.png',Buffer.from(result,'base64'))
}finally{await browser.close()}
