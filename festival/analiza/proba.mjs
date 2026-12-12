import assert from 'node:assert/strict';
import {writeFileSync,mkdirSync} from 'node:fs';
import {openSet} from '../browser.mjs';
import {cameras} from '../perspectiva.js';
import {peTeren,dinAer} from '../fotometrie.js';

mkdirSync('build/optica',{recursive:true});
const {browser,page,errors}=await openSet(1080,1080,process.argv.includes('--draft')?'build/work.html':'index.html');
try{
  const apus=[180,198].map(f=>[f,cameras.find(c=>c.frame===f).shot,.45]);
  for(const [frame,shot,night] of [[252,peTeren,1],[321,dinAer,1],...apus])for(const lamps of night===1?[0,1]:[1]){
    const params={edition:'park',quality:'high',crowd:0,night,lamps,haze:.32,exposure:1};
    const jpg=await page.evaluate(opts=>film.frame(opts),{shot,t:4,params});
    const info=await page.evaluate(()=>film.inspect());
    assert.deepEqual(info.failures,[]);
    assert.deepEqual(errors,[]);
    writeFileSync('build/optica/studio-'+frame+'-'+lamps+'.jpg',Buffer.from(jpg,'base64'));
    console.log(frame,lamps,info.calls,info.triangles);
  }
}finally{await browser.close()}
