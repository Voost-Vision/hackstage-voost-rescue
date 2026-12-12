import assert from 'node:assert/strict';
import {mkdirSync,readFileSync,statSync,writeFileSync} from 'node:fs';
import {openSet} from './browser.mjs';
import {bearing,coordinates,referenceLength} from './geo.js';
import {flight,stations} from './perspectiva.js';
import {tour,walk,circuit,coast,places,pathAt,detailsTour} from './paths.js';

const draft=process.argv.includes('--draft');
const html=draft?'build/work.html':'index.html';
mkdirSync('build',{recursive:true});
assert.ok(Math.abs(referenceLength-412)<.1);
assert.ok(Math.abs(bearing-22.81)<.1);
assert.ok(Math.abs(coordinates(0,0).lat-43.96454)<.00001);
const all=places.flatMap(([,list])=>list);
assert.equal(new Set(all.map(a=>a[0])).size,all.length);
for(const [id,label,shot] of all)assert.ok(shot.length===(['martor','fileu','nocturna','apus'].includes(id)?8:7) && shot.every(Number.isFinite),label);
for(const route of [tour,walk,circuit,coast,detailsTour,flight]){
  const steps=route===flight?768:route===coast?1872:route===circuit?1344:384;
  let last=pathAt(route,0);
  for(let i=1;i<=steps;i++){
    const p=pathAt(route,i/steps);
    assert.ok(p.every(Number.isFinite)&&p[1]>=1.6);
    assert.ok(Math.hypot(...p.slice(0,3).map((v,j)=>v-last[j]))<6);
    last=p;
  }
}
const {page,browser,errors}=await openSet(1024,576,html);
try{
  const result=[];
  const snap=async opts=>page.evaluate(opts=>{film.frame(opts);return film.inspect()},opts);
  for(const [view,edition,night,crowd,quality] of [
    ['Survol','festival',.41,.7,'high'],['Nord','park',0,0,'low'],
    ['Arenă','park',1,1,'high'],['Scenă','festival',.82,1,'high'],
    ['Alee','festival',.45,.65,'high']]){
    const s=await snap({view,params:{edition,night,crowd,quality}});
    console.log(view,s.calls,s.triangles,s.objects);
    assert.deepEqual(s.failures,[]);
    if(!draft){
      assert.equal(s.objects,99);assert.ok(s.triangles>1000);
      assert.equal(s.sectors.main.meshes===0,edition!=='festival');
      assert.equal(s.sectors.crowd.meshes===0,crowd===0);
    }
    result.push({view,edition,night,crowd,quality,...s});
  }
  writeFileSync('build/geometry.json',JSON.stringify(result,null,2));
  const get=()=>page.evaluate(()=>film.serialize());
  if(!draft){
    const initial=await get();
    assert.equal(initial.sequence,'tour');
    const optic=readFileSync('regie-survol.json','utf8');
    await page.evaluate(json=>film.restore(json),optic);
    const plan=JSON.parse(optic),restored=await get();
    assert.equal(plan.objects.length,99);
    assert.deepEqual(restored.objects,plan.objects);
    assert.deepEqual(restored.settings,plan.settings);
    assert.equal(restored.sequence,'flight');
    assert.deepEqual(restored.shots,flight);
    assert.equal(restored.duration,32);
    for(const i of [0,24,47]){
      const sample=await snap({at:stations[i],t:stations[i]*32});
      assert.deepEqual(sample.failures,[]);
      assert.equal(sample.sectors.main.meshes,0);
      assert.ok(sample.camera.every((x,j)=>Math.abs(x-flight[i][j])<.001));
    }
    const vintage=readFileSync('regie-detalii.json','utf8');
    await page.evaluate(json=>film.restore(json),vintage);
    const saved=JSON.parse(vintage);
    assert.deepEqual((await get()).objects,initial.objects.map(o=>saved.objects.find(p=>p.key===o.key)||o));
    assert.equal((await get()).settings.lamps,1);
    const before={...initial,objects:initial.objects.filter(o=>!['crowd-10','crowd-11','crowd-12','commons-19','commons-20','commons-21','commons-22','commons-23'].includes(o.key))};
    assert.equal(before.objects.length,91);
    await page.evaluate(data=>film.restore(data),JSON.stringify(before));
    assert.deepEqual((await get()).objects,initial.objects);
    for(const key of ['festival','parc','promenada']){
      const data=readFileSync('regie-'+key+'.json','utf8');
      await page.evaluate(json=>film.restore(json),data);
      const project=JSON.parse(data);
      const migrated=await get();
      assert.equal(migrated.objects.length,initial.objects.length);
      const old=new Map(project.objects.map(o=>[o.key,o]));
      assert.deepEqual(migrated.objects,initial.objects.map(o=>old.get(o.key)||o));
      for(const at of [0,.5,1]){
        const sample=await snap({at,t:at*project.duration});
        assert.deepEqual(sample.failures,[]);
        assert.equal(sample.sectors.main.meshes===0,key==='parc');
        if(at===0||at===1){
          const expected=project.shots[at===0?0:project.shots.length-1];
          assert.ok(sample.camera.every((x,i)=>Math.abs(x-expected[i])<.001));
        }
      }
    }
    await page.evaluate(data=>film.restore(data),JSON.stringify(initial));
  }
  await page.keyboard.press('Escape');
  const click=id=>page.locator('#'+id).click();
  const tab=id=>page.locator('[data-tab='+id+']').click();
  if(!draft){
    assert.equal(await page.locator('#places option').count(),all.length+1);
    const old=JSON.parse(readFileSync('regie-festival.json','utf8'));
    old.objects[4].key='terrain-3';
    await assert.rejects(page.evaluate(text=>film.restore(text),JSON.stringify(old)));
    for(const [key,mode] of [['planete','park'],['essence','festival'],['central','park'],['main','festival'],['comedie','festival']]){
      await page.selectOption('#places',key);
      const now=await get(),shot=all.find(p=>p[0]===key)[2];
      assert.equal(now.settings.edition,mode);
      assert.ok(now.camera.every((x,j)=>Math.abs(x-shot[j])<.001));
    }
    await tab('camera');await page.selectOption('#sequence','circuit');
    assert.equal((await get()).duration,56);
    for(const at of [0,.28,.54,.78,1])assert.deepEqual((await snap({at})).failures,[]);
    await page.selectOption('#sequence','coast');
    assert.equal((await get()).duration,78);
    for(const at of [0,.38,.7,1])assert.deepEqual((await snap({at})).failures,[]);
    await tab('light');
  }
  await click('empty');assert.equal((await get()).settings.crowd,0);
  await click('full');assert.equal((await get()).settings.crowd,1);
  await tab('set');
  const key=await page.locator('#object').evaluate(el=>[...el.options].find(o=>o.value.startsWith('street-'))?.value||el.value);
  await page.selectOption('#object',key);
  await page.locator('#transform input').first().fill('6');
  await click('hide');
  const changed=await get(),item=changed.objects.find(o=>o.key===key);
  assert.ok(Math.abs(item.position[0]-6)<1e-4);
  await click('undo');assert.notEqual((await get()).objects.find(o=>o.key===key).visible,item.visible);
  await page.evaluate(text=>film.restore(text),JSON.stringify(changed));
  assert.deepEqual((await get()).objects,changed.objects);
  await click('undo');
  await tab('camera');await click('eye');await click('saveShot');await click('fly');await click('saveShot');
  assert.equal((await get()).shots.length,2);
  await page.locator('#scrub').fill('0.5');
  const height=(await get()).camera[1];
  assert.ok(height>1.7&&height<90);
  const corrupt={...changed,settings:{...changed.settings,night:5}};
  await assert.rejects(page.evaluate(text=>film.restore(text),JSON.stringify(corrupt)));
  assert.equal((await get()).shots.length,2);
  async function save(id,path){
    const download=page.waitForEvent('download',{timeout:90000});await click(id);
    await (await download).saveAs(path);assert.ok(statSync(path).size>500);
  }
  await save('save','build/test-regie.json');
  await page.setInputFiles('#file','build/test-regie.json');
  await page.waitForFunction(()=>document.querySelector('#note').textContent.includes('încărcată'));
  await save('photo','build/test-cadru.png');
  assert.equal(readFileSync('build/test-cadru.png').toString('ascii',1,4),'PNG');
  await page.selectOption('#sequence','tour');
  await snap({view:'Survol',params:{night:.4,crowd:.65,edition:'festival'}});
  await save('model','build/decor.glb');
  const glb=readFileSync('build/decor.glb');
  assert.equal(glb.toString('ascii',0,4),'glTF');assert.equal(glb.readUInt32LE(4),2);
  assert.equal(glb.readUInt32LE(8),glb.length);
  const model=JSON.parse(glb.toString('utf8',20,20+glb.readUInt32LE(12)));
  assert.ok(model.nodes.length>10&&model.meshes.length>5);
  for(const a of model.accessors)assert.ok(a.count>0);
  console.log('GLB',glb.length,model.nodes.length,'noduri,',model.meshes.length,'geometrii');
  await snap({view:'Nord',params:{night:.34,crowd:0,edition:'park'}});
  await save('model','build/parc.glb');
  await snap({view:'Survol',params:{night:.4,crowd:.65,edition:'festival'}});
  await click('movie');
  for(let i=0;i<8;i++){
    await page.evaluate(t=>film.frame({at:t,t}),i/7);await page.waitForTimeout(70);
  }
  await save('movie','build/test.webm');
  assert.equal(readFileSync('build/test.webm').readUInt32BE(),0x1a45dfa3);
  assert.deepEqual(errors,[]);
  console.log('OK · pagină offline, geometrie, variante, editare, traseu, JSON, PNG, WebM, GLB');
}finally{await browser.close()}
