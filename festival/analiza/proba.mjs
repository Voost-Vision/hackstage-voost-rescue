import assert from 'node:assert/strict';
import {writeFileSync,mkdirSync} from 'node:fs';
import {openSet} from '../browser.mjs';
import {peTeren,dinAer} from '../fotometrie.js';

mkdirSync('build/optica',{recursive:true});
const {browser,page,errors}=await openSet(1080,1080,process.argv.includes('--draft')?'build/work.html':'index.html');
try{
  for(const [frame,shot] of [[252,peTeren],[321,dinAer]])for(const lamps of [0,1]){
    const params={edition:'park',quality:'high',crowd:0,night:1,lamps,haze:.32,exposure:1};
    const jpg=await page.evaluate(opts=>film.frame(opts),{shot,t:4,params});
    const info=await page.evaluate(()=>film.inspect());
    assert.deepEqual(info.failures,[]);
    assert.deepEqual(errors,[]);
    writeFileSync('build/optica/studio-'+frame+'-'+lamps+'.jpg',Buffer.from(jpg,'base64'));
    console.log(frame,lamps,info.calls,info.triangles);
  }
}finally{await browser.close()}
