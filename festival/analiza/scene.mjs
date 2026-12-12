import {openSet} from '../browser.mjs';
import {writeFileSync,mkdirSync} from 'node:fs';
import {places} from '../paths.js';
import assert from 'node:assert/strict';

mkdirSync('build/optica',{recursive:true});
const {browser,page,errors}=await openSet(960,540,process.argv.includes('--draft')?'build/work.html':'index.html');
const shots=places.flatMap(([,a])=>a);
try{
  for(const [id,times] of [['arena',[0,3,7,16]],['main',[9,14,19]],['berarie',[7]],['central',[6]]]){
    for(const t of times){
      const params={night:id==='main'?.82:.94,edition:id==='main'?'festival':'park',quality:'high',crowd:.95,haze:.48};
      const shot=id==='arena'?[54,6.6,88,54,13,157,53]:shots.find(x=>x[0]===id)[2];
      const data=await page.evaluate(opts=>film.frame(opts),{t,params,shot});
      assert.deepEqual(errors,[]);
      writeFileSync('build/optica/'+id+'-'+t+'.jpg',Buffer.from(data,'base64'));
      console.log(id,t);
    }
  }
}finally{await browser.close()}
