import {createRequire} from 'node:module';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';
const {chromium}=createRequire(resolve('build/orbita/festival/package.json'))('playwright-core');
const b=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--disable-background-networking','--disable-sync']});
try {
  const page=await b.newPage({offline:true,viewport:{width:1366,height:768}});
  const failures=[];
  page.on('pageerror',e=>failures.push(e.message));
  page.on('request',r=>{if(/^https?:/.test(r.url()))failures.push('Rețea')});
  page.on('console',m=>{if(m.type()==='error')failures.push(m.text())});
  page.setDefaultTimeout(7500);
  await page.goto(pathToFileURL(resolve('orbita/index.html')).href);
  await page.waitForFunction(()=>document.querySelector('video').readyState>=1);
  assert.deepEqual(await page.locator('video').evaluate(v=>[v.duration,v.videoWidth,v.videoHeight]),[44,1920,1080]);
  for(const time of [0,6,14,23,28,32]){
    await page.locator('[data-start="'+time+'"]').click();
    await page.waitForFunction(t=>{
      const v=document.querySelector('video');
      return !v.paused&&!v.seeking&&v.readyState>=2&&v.currentTime>t+.1&&v.currentTime<t+2;
    },time);
    await page.locator('video').evaluate(v=>v.pause());
    assert.equal(await page.locator('button[aria-current=true]').getAttribute('data-start'),String(time));
  }
  await page.goto(pathToFileURL(resolve('build/voost-beach-please-cadre.html')).href);
  for(const width of [390,728]){
    await page.setViewportSize({width,height:855});
    assert.equal(await page.locator('button').count(),12);
    await page.locator('button').last().click();
    assert.equal(await page.locator('main').getAttribute('aria-label'),'Numai A vede preluarea');
    assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  }
  assert.deepEqual(failures,[]);
  console.log('Redare MP4 locală, 6 capitole și 12 cadre la două lățimi, fără rețea.');
}finally{await b.close()}
