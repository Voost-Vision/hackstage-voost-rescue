import assert from 'node:assert/strict';
import {openSet} from '../browser.mjs';
import {readFileSync} from 'node:fs';

const expected=JSON.parse(readFileSync('analiza/proba.json'));
const {page,browser,errors}=await openSet(1024,728,'build/lumina.html',false);
try{
  for(const [width,height] of [[1024,728],[360,800]]) {
    await page.setViewportSize({width,height});
    for(const frame of ['252','321']){
      await page.locator('[data-view="'+frame+'"]').click();
      await page.waitForFunction(()=>[...document.images].every(i=>i.complete&&i.naturalWidth===668));
      const [dark,lit]=expected[frame];
      assert.equal(await page.locator('circle').count(),lit.cells);
      assert.equal(await page.locator('#a').innerText(),(dark.mae*100).toFixed(2).replace('.',',')+'%');
      assert.equal(await page.locator('#b').innerText(),(lit.mae*100).toFixed(2).replace('.',',')+'%');
      await page.locator('#toggle').check();
      assert(await page.locator('#dots').isVisible());
      await page.locator('#toggle').uncheck();
      assert(!await page.locator('#dots').isVisible());
      for(const x of ['0','100','35']){
        await page.locator('#move').fill(x);
        assert.equal(await page.locator('#edge').evaluate(e=>e.style.left),x+'%');
      }
      assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
      assert.match(await page.locator('header').innerText(),/Exercițiu · Reconstrucție 3D/);
    }
    console.log(width,'px · poziții, luminanță, glisor și grilă verificate');
  }
  assert.deepEqual(errors,[]);
}finally{await browser.close()}
