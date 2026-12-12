import {chromium} from '../../festival/node_modules/playwright-core/index.mjs'
import {mkdirSync,readFileSync,writeFileSync} from 'node:fs'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'

const live=process.argv.includes('--live'),maps=!process.argv.includes('--studio-only')
const root='https://voost-rescue-cad.ioan-cristian427.workers.dev'
const dir=resolve('cad/build/public-site/public')
const qa=resolve('cad/build',live?'qa-live':'qa-candidat')
mkdirSync(qa,{recursive:true})
const read=file=>readFileSync(resolve(dir,file))
const csp=read('_headers').toString().match(/Content-Security-Policy: (.+)/)[1]
const digest=b=>createHash('sha256').update(b).digest('hex')
const errors=[],checks=[]
const browser=await chromium.launch({executablePath:process.env.CHROME||'/usr/bin/google-chrome',
  args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-background-networking']})
async function makePage(width,height){
  const p=await browser.newPage({viewport:{width,height},hasTouch:width<600})
  p.setDefaultTimeout(45000)
  p.on('pageerror',e=>{errors.push(e.message);console.error(e.message)})
  p.on('console',m=>{if(m.type()==='error'){errors.push(m.text());console.error(m.text().slice(0,1000))}})
  if(!live)await p.route(root+'/**',async route=>{
    const f=new URL(route.request().url()).pathname.slice(1)||'index'
    await route.fulfill({contentType:'text/html; charset=utf-8',body:read(f+'.html'),
       headers:{'Content-Security-Policy':csp,'Referrer-Policy':'strict-origin-when-cross-origin'}})
  })
  return p
}
async function snap(p,id){
  await p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r()))))
  await p.screenshot({path:resolve(qa,id+'.jpg'),quality:90})
}
async function open(p,path){
  if(p.url().split('#')[0]===(root+path).split('#')[0])await p.goto('about:blank')
  const response=await p.goto(root+path)
  assert.equal(response.status(),200)
  const expected=read(path.startsWith('/atlas')?'atlas.html':'index.html')
  assert.equal(digest(await response.body()),digest(expected))
  await p.waitForSelector('body[data-ready]',{state:'attached'})
  const kind=await p.getAttribute('body','data-ready')
  assert.equal(kind,path.startsWith('/atlas')?'webgl':'cad')
  console.log(path,kind)
  checks.push({path,kind,sha256:digest(expected)})
}
async function scene(p,path,edition,seconds){
  await open(p,path)
  assert.equal(await p.inputValue('#edition'),edition)
  assert.equal(await p.textContent('#end'),seconds+' s')
  assert.equal(await p.locator('#station option').count(),48)
  assert((await p.textContent('#solidCount')).includes(edition==='festival'?'6.407':'5.858'))
  assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
}
try{
  const p=await makePage(1280,790)
  await scene(p,'/','festival',56)
  await snap(p,'start')
  await p.click('#play')
  await p.waitForFunction(()=>Number(document.getElementById('scrub').value)>0)
  await p.click('#play')
  await p.locator('#scrub').fill('0.56')
  await snap(p,'survol')
  await p.selectOption('#places','main')
  await p.click('[data-n="1"]')
  await snap(p,'concert')
  await p.selectOption('#places','roata')
  await snap(p,'roata')
  await p.selectOption('#places','martor')
  await p.waitForFunction(()=>document.querySelector('#deviation').textContent.includes('1,28'))
  await snap(p,'martor')
  await p.selectOption('#edition','festival')
  await p.click('#clean')
  assert(await p.locator('body.clean').count())
  await p.keyboard.press('Escape')
  const download=p.waitForEvent('download')
  await p.click('#photo')
  const file=await download
  assert.equal(file.suggestedFilename(),'cadru-voost.png')
  assert.equal(await file.failure(),null)
  await scene(p,'/festival#main','festival',16)
  await snap(p,'scena')
  await scene(p,'/parc','park',12)
  await scene(p,'/ansamblu#survol','park',32)
  await scene(p,'/ansamblu#detalii','park',36)
  await scene(p,'/statiune','festival',78)
  await scene(p,'/promenada','festival',9)
  await snap(p,'alee')
  if(live){
    const waiting=p.waitForEvent('download')
    await p.locator('#download').click()
    const out=await waiting
    assert.equal(out.suggestedFilename(),'Voost-Studio-CAD-3D.html')
    const fn=resolve(qa,'offline.html')
    await out.saveAs(fn)
    assert.equal(digest(readFileSync(fn)),digest(read('index.html')))
    await p.context().setOffline(true)
    await p.goto(pathToFileURL(fn).href)
    await p.waitForSelector('body[data-ready=cad]',{state:'attached'})
    await p.context().setOffline(false)
  }
  if(maps){
    await open(p,'/atlas?fundal='+(live?'osm':'satellite')+'#bpmap')
    await p.waitForSelector('#mapStamp[data-state=ready]')
    await snap(p,'harta')
    await p.click('#groundButton')
    await p.selectOption('#layout','complete')
    await p.locator('#fade').fill('55')
    assert.equal(await p.locator('#canvas').evaluate(el=>el.style.opacity),'0.55')
    await p.click('#dismissMap')
    await snap(p,'complet')
    await p.click('#groundButton')
    await p.selectOption('#groundSource','none')
    assert(await p.locator('#ground').isHidden())
    assert((await p.textContent('#counts')).includes('6.407'))
    await p.click('#dismissMap')
    await p.click('#top')
    await p.click('#ruler')
    assert(await p.locator('#measurement').isVisible())
    if(live){
      await open(p,'/atlas?fundal=official#bpmap')
      await p.waitForSelector('#mapStamp[data-state=ready]')
      await snap(p,'organizator')
      await p.click('#nbmap')
      await p.waitForSelector('#mapStamp[data-state=ready]')
      assert.match(await p.textContent('#attribution'),/NIBIRU/)
      await snap(p,'organizator-parc')
    }
  }
  await p.close()
  const phone=await makePage(390,844)
  await scene(phone,'/','festival',56)
  await snap(phone,'telefon')
  await phone.selectOption('#places','arena')
  await snap(phone,'telefon-arena')
  if(maps){
    await open(phone,'/atlas?fundal=satellite#bpmap')
    await phone.waitForSelector('#mapStamp[data-state=ready]')
    await phone.click('#groundButton')
    await snap(phone,'telefon-harta')
    await phone.locator('#fade').fill('30')
    await phone.click('#dismissMap')
    await phone.click('#iso')
    await snap(phone,'telefon-satelit')
    await phone.click('#studio')
    await phone.waitForSelector('body[data-ready=cad]',{state:'attached'})
  }
  await phone.close()
  assert.deepEqual(errors,[])
  writeFileSync(resolve(qa,'raport.json'),JSON.stringify({live,checks,errors},null,2))
  console.log('OK',checks.length,'încărcări verificate')
}finally{await browser.close()}
