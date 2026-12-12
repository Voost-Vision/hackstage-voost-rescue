import {chromium} from '../../festival/node_modules/playwright-core/index.mjs'
import {readFileSync as read,writeFileSync as write,mkdirSync,existsSync} from 'node:fs'
import {spawn} from 'node:child_process'
import {once} from 'node:events'
import {pathToFileURL} from 'node:url'
import {resolve} from 'node:path'

import {jury,mesh,out,count,original,clockFrame} from './editie.mjs'
const args=process.argv.slice(2),test=args.length>0,folder=out+'/grafica'
mkdirSync(folder,{recursive:true})
const browser=await chromium.launch({executablePath:'/usr/bin/google-chrome',headless:true,args:['--disable-gpu','--disable-background-networking']})
const page=await browser.newPage({offline:true,viewport:{width:1920,height:1080}})
const err=[]
page.on('pageerror',e=>err.push(e.message))
page.on('console',m=>{if(m.type()==='error')err.push(m.text())})
const fonts=[['barlow-condensed','900-italic'],['inter-tight','700'],['inter-tight','500'],['newsreader','500-italic']]
const css=fonts.map(([family,weight])=>{
 const root='node_modules/@fontsource/'+family+'/'
 return read(root+weight+'.css','utf8').match(/@font-face\s*\{[^}]+\}/g).filter(s=>s.includes('-latin-')).map(s=>s.replace(/url\(\.\/(.*?)\)/g,(_,src)=>'url(data:font/woff2;base64,'+read(root+src).toString('base64')+')')).join('\n')
}).join('\n')
const html=out+'/montaj.html'
write(html,`<!doctype html><meta charset="utf-8"><style>${css}</style><canvas width="1920" height="1080"></canvas><script>window.mesh=${mesh||original};
${read('grafica.js','utf8')}
${jury?read('grafica_juriu.js','utf8'):''}
${mesh?read('grafica_mesh.js','utf8'):''}</script>`)
try{
 await page.goto(pathToFileURL(resolve(html)).href)
 await page.evaluate(async()=>{for(const t of ['italic 900 60px "Barlow Condensed"','italic 500 60px Newsreader','700 40px "Inter Tight"','500 40px "Inter Tight"'])if(!(await document.fonts.load(t,'AȘȚăîșâ')).length)throw Error('Lipsește fontul '+t)})
 const Q=test?args.map(n=>Math.round(Number(n)*24)):Array.from({length:count},(_,i)=>i)
 let ff,done
 if(!test){
  ff=spawn('ffmpeg',['-hide_banner','-loglevel','error','-y','-threads','2','-f','image2pipe','-framerate','24','-c:v','mjpeg','-i','pipe:0','-an','-vf','scale=in_range=full:out_range=tv:out_color_matrix=bt709,format=yuv420p','-colorspace','bt709','-color_primaries','bt709','-color_trc','bt709','-c:v','libx264','-preset','veryfast','-crf','15','-threads','5','-movflags','+faststart',out+'/imagine.mp4'],{stdio:['pipe','ignore','inherit']})
  done=once(ff,'close')
 }
 const now=Date.now()
 try{
  for(const i of Q){
   const id=String(i).padStart(4,'0'),index=clockFrame(i)
   const source=original?'build':out
   const f=source+'/scene/'+String(index).padStart(4,'0')
   if(!existsSync(f+'.jpg'))throw Error('Lipsește '+f)
   const jpeg=await page.evaluate(([i,id,p,j,m])=>(m?meshFrame:j?juryFrame:frame)(i/24,id,p),[index,read(f+'.jpg').toString('base64'),JSON.parse(read(f+'.json')),jury,mesh])
   if(err.length)throw Error(err.join(', '))
   const data=Buffer.from(jpeg,'base64')
   if(test)write(folder+'/'+id+'.jpg',data)
   else if(!ff.stdin.write(data))await once(ff.stdin,'drain')
   if(i%120===0)console.log(i+' / '+count,Math.round((Date.now()-now)/100)/10)
  }
 }finally{if(ff)ff.stdin.end()}
 if(done&&(await done)[0]!==0)throw Error('FFmpeg')
}finally{await browser.close()}
