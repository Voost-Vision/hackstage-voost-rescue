import {openSet} from './browser.mjs';
import {places} from './paths.js';
import {writeFileSync,mkdirSync} from 'node:fs';
import assert from 'node:assert/strict';

const ids=process.argv.slice(2);
const locations=places.flatMap(([,group])=>group);
for(const id of ids)assert.ok(locations.some(([key])=>key===id),'Cadru necunoscut '+id);
const twilight=new Set(['arcada','tren','fantana','cinema','eclipse','comedie','arena','bus','cupola','mitroi','piateta','berarie','moda']);
const output='build/extins';
mkdirSync(output,{recursive:true});
const {page,browser,errors}=await openSet(768,432);
try{
  for(const [id,,shot,edition='festival'] of locations){
    if(ids.length&&!ids.includes(id))continue;
    const night=twilight.has(id)?.72:.32;
    const {image,failures,calls,triangles}=await page.evaluate(options=>{
      const image=film.frame(options);
      return {image,...film.inspect()};
    },{shot,t:5,params:{quality:'low',night,haze:.51,crowd:.65,edition}});
    assert.deepEqual(errors,[]);
    assert.deepEqual(failures,[],id);
    assert.ok(triangles>1000&&image.length>2000,id);
    console.log(id,edition,calls,triangles);
    writeFileSync(output+'/'+id+'.jpg',Buffer.from(image,'base64'));
  }
}finally{await browser.close()}
