import {chromium} from "playwright-core";
import {pathToFileURL,fileURLToPath} from 'node:url';
process.chdir(fileURLToPath(new URL('../build/publicare/site/',import.meta.url)));
import {readFileSync} from "node:fs";
import assert from "node:assert/strict";
const root='https://voost-rescue-studio.ioan-cristian427.workers.dev';
const browser=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--enable-webgl','--disable-background-networking','--disable-extensions','--disable-sync','--no-first-run']});
try {
 const c=await browser.newContext({viewport:{width:830,height:520}});
 const p=await c.newPage(),errors=[];
 p.on('pageerror',e=>errors.push(e.message));
 p.on('console',e=>{if(e.type()==='error')errors.push(e.text().slice(0,200))});
 p.on('request',req=>{if(/^https?:/.test(req.url())&&new URL(req.url()).origin!==root)errors.push('cerere externă')});
 async function check(url,mode,seconds,frames){
   await p.goto(url,{waitUntil:'domcontentloaded',timeout:45000});
   await p.waitForFunction(()=>document.querySelector('#loading')?.hidden,undefined,{timeout:30000});
   let actual=await p.evaluate(()=>[document.querySelector('#edition').value,document.querySelector('#end').innerText,document.querySelector('#shots').children.length,document.querySelector('#altitude').innerText]);
   assert.deepEqual(actual.slice(0,3),[mode,seconds+' s',frames]);
   console.log(url.split('/').pop(),actual);
 }
 await check(root+'/','park',12,6);
 await check(root+'/festival','festival',16,6);
 await check(root+'/promenada','festival',9,4);
 const download=p.waitForEvent('download',{timeout:12000});
 await p.evaluate(()=>{const a=document.createElement('a');a.href='/descarca';document.body.appendChild(a);a.click()});
 const d=await download;
 assert.equal(d.suggestedFilename(),'Voost-Studio-3D.html');
 await d.saveAs('mac-offline.html');
 assert.deepEqual(readFileSync('mac-offline.html'),readFileSync('public/index.html'));
 await c.setOffline(true);
 await check(pathToFileURL('mac-offline.html').href,'park',12,6);
 await p.keyboard.press('Space');await p.waitForFunction(()=>+document.querySelector('#scrub').value>0);
 await p.keyboard.press('Space');await p.keyboard.press('f');await p.waitForFunction(()=>document.body.classList.contains('clean'));
 assert(await p.locator('#brand').isVisible());assert.deepEqual(errors,[]);
 console.log('OK · descărcare, deschidere offline, redare și filmare cu marcaj');
}finally{await browser.close()}
