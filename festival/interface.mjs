import {openSet} from './browser.mjs';
import assert from 'node:assert/strict';
import {mkdirSync} from 'node:fs';
mkdirSync('build',{recursive:true});
for(const [width,height,file] of [[1440,900,'studio'],[390,844,'mobil']]){
  const {browser,page,errors}=await openSet(width,height,'index.html',false);
  try{
    console.log(browser.version(),width,height);
    const click=id=>page.locator('#'+id).click();
    const marker=()=>page.locator('#brand').evaluate(b=>{
      const r=b.getBoundingClientRect(),side=document.querySelector('aside').getBoundingClientRect();
      return b.textContent.includes('Exercițiu · Reconstrucție 3D') && r.height>0 && r.left>=0 && r.top>=0 &&
             r.right<=innerWidth && r.bottom<=innerHeight && (side.width===0||r.right<=side.left||r.bottom<=side.top);
    });
    const still=async name=>{
      await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))));
      assert.ok(await marker());
      await page.screenshot({path:'build/'+name+'.jpg',quality:94});
    };
    await page.waitForFunction(()=>document.querySelector('#loading').hidden);
    assert.ok(await page.evaluate(()=>!window.film));
    await still(file);
    await page.selectOption('#places','plan');
    await page.waitForFunction(()=>!document.getElementById('ruler').hidden);
    assert.ok(await page.locator('#ruler').innerText().then(s=>/^[0-9]+ m$/.test(s)));
    await page.selectOption('#places','ansamblu');
    await page.waitForFunction(()=>document.querySelectorAll('#markers button:not([hidden])').length>0);
    await still(file+'-ansamblu');
    await page.locator('#markers button:visible').first().click();
    assert.equal(await page.locator('#markers').isVisible(),false);
    await page.selectOption('#places','planete');
    assert.equal(await page.locator('#edition').inputValue(),'park');
    await page.selectOption('#places','main');
    assert.equal(await page.locator('#edition').inputValue(),'festival');
    await click('play');
    await page.waitForFunction(()=>Number(document.querySelector('#scrub').value)>.015);
    await click('play');
    if(width<760)await click('panel');
    await page.selectOption('#edition','park');
    await page.locator('[data-n="1"]').click();
    await still(file+'-panou');
    await page.locator('#skyParams input').first().fill('0.78');
    await page.keyboard.press('f');
    assert.equal(await page.locator('header').isVisible(),false);
    assert.ok(await marker());
    await page.keyboard.press('Escape');
    assert.ok(await page.locator('header').isVisible());
    await page.locator('[data-tab=camera]').click();
    await click('eye');
    await page.waitForFunction(()=>document.querySelector('#altitude').textContent.includes('1,7 m'));
    await click('fly');
    await page.waitForFunction(()=>document.querySelector('#altitude').textContent.includes('90,0 m'));
    await click('clean');
    assert.ok(await marker());
    await page.locator('#view').dblclick();
    assert.ok(await page.locator('header').isVisible());
    await click('guide');await click('close');
    assert.deepEqual(errors,[]);
  }finally{await browser.close()}
}
console.log('OK · interfața obișnuită, două dimensiuni de ecran, marcaj, transport, mod curat și cameră');
