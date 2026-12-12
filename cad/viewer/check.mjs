import assert from 'node:assert/strict'
import {readFile,writeFile,mkdir} from 'node:fs/promises'
import {join,resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {chromium} from '../../festival/node_modules/playwright-core/index.mjs'

const dir=resolve(process.argv[2]||'cad/build/Atlas'), qa=resolve(process.argv[3]||'cad/build/probe')
const model=JSON.parse(await readFile(join(dir,'model.json'),'utf8'))
const reports=[]
await mkdir(qa,{recursive:true})
const browser=await chromium.launch({executablePath:process.env.CHROME||'/usr/bin/google-chrome',
  args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-background-networking','--disable-sync']})
try{
  for(const [name,width,height,flat] of [['desktop',1440,900,false],['telefon',390,844,false],['plan-2d',1180,780,true]]){
    const mobile=width<820
    const page=await browser.newPage({viewport:{width,height},offline:true,hasTouch:mobile})
    const errors=[]
    page.setDefaultTimeout(45000)
    page.on('pageerror',e=>{errors.push(e.message);console.error(e.message)})
    page.on('console',m=>{if(m.type()==='error'){errors.push(m.text());console.error(m.text())}})
    page.on('request',req=>{if(/^https?:/.test(req.url())) errors.push(req.url())})
    if(flat)await page.addInitScript(()=>{
      const old=HTMLCanvasElement.prototype.getContext
      HTMLCanvasElement.prototype.getContext=function(t,...args){return t==='webgl2'?null:old.call(this,t,...args)}
    })
    await page.goto(pathToFileURL(join(dir,'Atlas.html')).href)
    if(errors.length)throw Error(errors.join(', '))
    await page.waitForSelector('body[data-ready]')
    assert.equal(await page.getAttribute('body','data-ready'),flat?'plan':'webgl')
    const screenshot=async suffix=>{
      await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r()))))
      await page.screenshot({path:join(qa,name+'-'+suffix+'.png')})
    }
    const click=async selector=>page.locator(selector).click()
    const counts=async edition=>{
      const g=model.groups.filter(g=>g.edition===edition||g.edition==='both')
      const expected=g.reduce((n,x)=>n+x.parts.length,0)
      const text=(await page.locator('#counts').textContent()).replaceAll('.','')
      assert.equal(text,g.length+' grupuri · '+expected+' solide')
      return {groups:g.length,solids:expected}
    }
    const july=await counts('festival')
    await screenshot('festival')
    if(!mobile){
      await click('#views button:first-child')
      await screenshot('scena')
      await click('#fit')
    }
    await click('#park')
    await screenshot('parc')
    const summer=await counts('park')
    if(mobile)await click('#show')
    await page.locator('#query').fill('padel')
    await click('[data-id="sport-padel-e"]')
    assert((await page.locator('#dims').textContent()).includes('10,23'))
    await click('#isolate')
    assert.equal(await page.getAttribute('#isolate','aria-pressed'),'true')
    await screenshot('obiect')
    await click('#isolate')
    await click('#close')
    await click('#fit')
    await click('#top')
    if(mobile)await click('#show')
    await click('#parcel')
    await click('#dtac')
    await click('#context')
    await click('#confidence')
    if(mobile)await click('#hide')
    await screenshot('surse')
    if(mobile)await click('#show')
    await click('#outside')
    if(mobile)await click('#hide')
    await screenshot('comparatie')
    if(mobile)await click('#show')
    await click('#outside')
    await page.locator('#query').fill('podium')
    await click('[data-id="arena-podium"]')
    assert((await page.locator('#coverage').textContent()).includes('67,6'))
    await click('#close')
    await click('#fit')
    await click('#ruler')
    const b=await page.locator('#canvas').boundingBox()
    for(const f of [.35,.58]) await page.mouse.click(b.x+b.width*f,b.y+b.height*.53)
    const length=await page.locator('#measurement b').textContent()
    assert(parseFloat(length.replace(',','.'))>5)
    await page.keyboard.press('Escape')
    await click('#about')
    await click('#dismiss')
    if(mobile)await click('#show')
    for(const id of ['#parcel','#context','#confidence'])await click(id)
    if(mobile)await click('#hide')
    await click('#docs')
    for(const key of ['site','bpmap','nbmap','zoning','catalog','retail','garden','plaza']){
      await click('#'+key)
      const want=model.studies[key]
      const text=(await page.locator('#counts').textContent()).replaceAll('.','')
      assert.equal(text,want.length+' grupuri · '+want.reduce((n,g)=>n+g.parts.length,0)+' solide')
      assert.equal(await page.getAttribute('#'+key,'aria-pressed'),'true')
      await screenshot(key)
      if(key==='site'){
        if(mobile)await click('#show')
        await click('#sat')
        await page.locator('#mix').fill('85')
        if(mobile)await click('#hide')
        await screenshot('satelit')
        if(mobile)await click('#show')
        await click('#sat')
        await page.locator('#query').fill('Pavaj pietonal')
        await click('[data-id="osm-pavaj"]')
        assert((await page.locator('#source').textContent()).includes('21157604'))
        await click('#isolate')
        await screenshot('pavaj')
        await click('#isolate')
        await click('#close')
      }
      if(key==='nbmap'||key==='bpmap'){
        if(mobile)await click('#show')
        await click('#outside')
        await page.locator('#query').fill('Arena')
        await click('[data-id="'+key+'-arena"]')
        assert((await page.locator('#source').textContent()).includes('simbol'))
        assert((await page.locator('#coverage').textContent()).includes('DTAC'))
        await click('#close')
        if(!flat)await click('#iso')
        await screenshot(key+'-3d')
      }
      if(key==='catalog'){
        if(mobile)await click('#show')
        await page.locator('#query').fill('C47')
        await click('[data-id="echivalent-c47"]')
        assert((await page.locator('#source').textContent()).includes('515.70'))
        await click('#close')
      }
    }
    await click('#more')
    assert.equal(await page.locator('#sources a').count(),Object.keys(model.project.sources).length+2)
    await click('#dismiss')
    await click('#festival')
    await counts('festival')
    assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
    assert.deepEqual(errors,[])
    reports.push({name,width,height,flat,july,summer,length,errors})
    console.log(name, 'OK')
    await page.close()
  }
  await writeFile(join(qa,'offline.json'),JSON.stringify(reports,null,2))
}finally{await browser.close()}
