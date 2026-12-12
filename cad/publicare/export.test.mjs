import {chromium} from '../../festival/node_modules/playwright-core/index.mjs'
import validator from '../../festival/node_modules/gltf-validator/index.js'
import {readFileSync} from 'node:fs'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
import test from 'node:test'

const dir=process.env.CAD_RELEASE
test('Export GLB în Chrome · ediții, inventar vizibil și legături spre hartă',
  {skip:!dir&&'Necesită directorul CAD_RELEASE'},async()=>{
    const {groups}=JSON.parse(readFileSync(resolve(dir,'model.json'),'utf8'))
    const browser=await chromium.launch({executablePath:process.env.CHROME||'/usr/bin/google-chrome',
      args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-background-networking']})
    try{
      const p=await browser.newPage({viewport:{width:980,height:640},offline:true})
      p.setDefaultTimeout(75000)
      await p.goto(pathToFileURL(resolve(dir,'Studio.html')).href)
      for(const [edition,hash] of [['festival','#bpmap'],['park','#nbmap']]){
        if(edition!=='festival')await p.selectOption('#edition',edition)
        await p.waitForFunction(h=>document.querySelector('#map').hash===h,hash)
        for(const [id,mode] of [['map','osm'],['blueprint','official']]){
          const url=new URL(await p.locator('#'+id).getAttribute('href'))
          assert.equal(url.pathname+url.search+url.hash,'/atlas?fundal='+mode+hash)
        }
        const next=p.waitForEvent('download')
        await p.click('#model')
        const file=await next
        const data=readFileSync(await file.path())
        const glb=JSON.parse(data.subarray(20,20+data.readUInt32LE(12)).toString())
        const exported=glb.nodes.filter(n=>n.mesh!=null).map(n=>n.name)
        const expected=groups.filter(g=>g.edition==='both'||g.edition===edition)
        assert.deepEqual(new Set(exported),new Set(expected.map(g=>g.id)))
        assert.equal(exported.filter(id=>id==='rides-cabine').length,20)
        const {issues}=await validator.validateBytes(new Uint8Array(data))
        assert.equal(issues.numErrors,0)
        assert.equal(issues.numWarnings,0)
      }
    }finally{await browser.close()}
  })
