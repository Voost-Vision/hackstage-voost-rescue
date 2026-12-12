import {openSet} from '../browser.mjs';
import {writeFileSync,mkdirSync} from 'node:fs';
import {cameras} from '../perspectiva.js';
import assert from 'node:assert/strict';

const prefix=process.argv.includes('--initial')?'baza':'reglat';
const out='build/optica/'+prefix;
mkdirSync(out,{recursive:true});
const {browser,page,errors}=await openSet(1080,1080,process.argv.includes('--draft')?'build/work.html':'index.html');
try{
  const params={grade:prefix!=='baza',edition:'park',quality:'high',crowd:0,night:.45,azimuth:0,haze:.42,exposure:1};
  for(const {frame,shot} of cameras){
    if(frame===372)continue;
    const jpeg=await page.evaluate(opts=>film.frame(opts),{t:4,shot,params});
    assert.deepEqual(errors,[]);
    writeFileSync(out+'/'+frame+'.jpg',Buffer.from(jpeg,'base64'));
  }
  console.log(out,cameras.length-1,'perspective');
}finally{await browser.close()}
