import {createRequire} from 'node:module';
import {readFileSync as read, writeFileSync as write, readdirSync, renameSync} from 'node:fs';
import {resolve} from 'node:path';
import {stills} from './camera.mjs';
const dir=resolve('build/orbita'),req=createRequire(dir+'/festival/package.json');
const {chromium}=req('playwright-core'),{build}=req('esbuild');
const result=await build({entryPoints:['orbita/cut.js'],bundle:true,format:'iife',target:'es2022',
  charset:'utf8',minify:false,legalComments:'inline',write:false,nodePaths:[dir+'/festival/node_modules']});
const b=await chromium.launch({executablePath:resolve('orbita/chrome'),args:['--enable-gpu','--ignore-gpu-blocklist',
  '--disable-background-networking','--enable-unsafe-swiftshader','--disable-sync']});
try {
  const page=await b.newPage({offline:true,viewport:{width:1920,height:1080}});
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
  page.on('request',r=>{if(/^https?:/.test(r.url()))errors.push('Rețea')});
  await page.addScriptTag({content:result.outputFiles[0].text});
  const files={};
  for(const f of readdirSync(dir+'/ui').filter(f=>f.endsWith('.png'))){
    files[f.slice(0,-4)]='data:image/png;base64,'+read(dir+'/ui/'+f).toString('base64');
  }
  await page.evaluate(data=>window.init(data),{files,events:JSON.parse(read(dir+'/events.json'))});
  const frames=process.argv.includes('--stills')?stills:Array.from({length:1056},(_,i)=>i);
  await page.evaluate(()=>document.body.innerHTML='<input id="plates" type="file" multiple>');
  await page.setInputFiles('#plates',frames.map(i=>dir+'/plates/'+i+'.jpg'));
  await page.evaluate(()=>{
    const input=document.querySelector('#plates');
    window.plates=Object.fromEntries(Array.from(input.files,file=>[parseInt(file.name),file]));
  });
  const start=Date.now();
  let n=0;
  for(const i of frames){
    const data=await page.evaluate(async i=>{
      const jpeg=URL.createObjectURL(window.plates[i]);
      try{return await window.frame({i,jpeg})}
      finally{URL.revokeObjectURL(jpeg)}
    },i);
    if(errors.length||!data)throw Error(JSON.stringify(errors));
    const dest=dir+'/frames/'+i+'.jpg';
    write(dest+'.tmp',Buffer.from(data,'base64'));
    renameSync(dest+'.tmp',dest);
    n++;
    if(n===1||n%96===0||n===frames.length)console.log(n,'/',frames.length,(Date.now()-start)/1000,'s');
  }
}finally{await b.close()}
