// Interfața din produs rulează în patru contexte izolate. Puntea de transport
// livrează numai pachetele produse de aplicație, pe un ceas fictiv de montaj.
import {createRequire} from 'node:module';
import {writeFileSync as write} from 'node:fs';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';
const work=resolve('build/orbita');
const {chromium}=createRequire(work+'/festival/package.json')('playwright-core');
const b=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--disable-background-networking','--disable-sync']});
const errors=[], report=[], boxes={};
const time=t=>new Date(Date.UTC(2026,0,1,22,16,0,Math.round(t*1000)));
async function role(name,width=378,height=792){
  const page=await b.newPage({viewport:{width,height},deviceScaleFactor:2,offline:true,timezoneId:'UTC',locale:'ro-RO'});
  page.setDefaultTimeout(7500);
  page.on('pageerror',e=>errors.push(e.message));
  page.on('request',r=>{if(/^https?:/.test(r.url()))errors.push('Cerere de rețea')});
  await page.clock.setFixedTime(time(0));
  await page.addInitScript(()=>{
    window.queue=[];
    window.Voost={
      configure(port){window.port=port},
      setActive(){},confirmed(){},
      setRelay(enabled){window.meshRelay(enabled,0,0,enabled?'listen':'disabled')},
      send(port,slot,packet){queue.push({port,slot,packet})}
    };
  });
  await page.goto(pathToFileURL(work+'/web/index.html').href);
  await page.click('[data-role="'+name+'"]');
  return page;
}
const snap=async(p,id,clip)=>{
  await p.evaluate(()=>window.scrollTo(0,0));
  await p.screenshot({path:work+'/ui/'+id+'.png',clip,caret:'hide'});
};
const box=async(p,selector)=>{
  const {x,y,width,height}=await p.locator(selector).boundingBox();
  return {x:x+width/2,y:y+height/2,w:width,h:height};
};
async function desktop(p,id){
  const rect=await p.locator('.desk').boundingBox();
  const bottom=await p.locator('#cases').boundingBox();
  const crop={x:Math.floor(rect.x),y:Math.floor(rect.y),width:Math.floor(rect.width),height:Math.ceil(bottom.y+bottom.height+15-rect.y)};
  assert.ok(crop.y+crop.height < (await p.locator('#codes summary').boundingBox()).y);
  if(id==='desk'){
    boxes.take=await box(p,'[data-take="0"]');
    boxes.take.x-=crop.x;boxes.take.y-=crop.y;
  }
  await snap(p,id,crop);
}
try {
  const d=await role('desk',570,960);
  await d.click('#codes summary');
  const [a,b,r]=await Promise.all([role('phone'),role('phone'),role('relay')]);
  const phones=[a,b];
  async function later(t,items){
    await Promise.all(items.map(async([p,id])=>{
      await p.clock.setFixedTime(time(t));
      const slot=p===a?0:1, left=120+(slot?12:10)-t;
      await p.waitForFunction(([slot,left])=>document.getElementById('timer'+slot)?.innerText.includes(' '+left+'\u00a0s'),[slot,left]);
      await snap(p,id+t);
    }));
  }
  for(const [i,p] of phones.entries()){
    const fake=await d.evaluate(i=>JSON.parse(localStorage['voost.local.1']).codes[i],i);
    await p.fill('#code',fake);await p.click('#join');await p.waitForSelector('#sos');
    assert.equal(await p.evaluate(()=>window.port),i);
  }
  async function check(t,phases,summary){
    const states=await Promise.all(phones.map(p=>p.evaluate(()=>[document.querySelector('.orbit-view').dataset.phase,
      document.querySelectorAll('#orbitRoute .confirmed').length])));
    const total=await d.innerText('#total');
    assert.deepEqual(states,phases.map(s=>[s,{ready:0,waiting:0,received:1,taken:2}[s]]));
    assert.equal(total,summary);
    for(const p of [a,b,d,r])assert.equal(await p.isVisible('#error'),false);
    report.push({t,states,total});
  }
  await b.click('.orbit-editor summary');
  await b.selectOption('#reason1','1');await b.selectOption('#place1','1');await b.click('#position1');await b.selectOption('#fix1','0');
  await b.click('.orbit-editor summary');
  await a.bringToFront();
  await snap(a,'ready');
  boxes.dial=await box(a,'.dial');
  const {x,y}=await box(a,'#sos');
  await a.clock.setFixedTime(time(10));
  await a.mouse.move(x,y);await a.mouse.down();
  await a.waitForTimeout(240);
  await a.evaluate(()=>{for(const t of document.querySelector('.progress').getAnimations()){t.pause();t.currentTime=0}});
  await snap(a,'hold');
  await a.waitForTimeout(500);
  assert.equal(await a.getAttribute('.orbit-view','data-phase'),'ready');
  await a.waitForSelector('[data-phase=waiting]');await a.mouse.up();
  await snap(a,'waitA');
  await later(11,[[a,'waitA']]);
  await b.bringToFront();await b.clock.setFixedTime(time(12));
  await b.click('#alternative');await b.waitForTimeout(200);
  boxes.submit=await box(b,'#orbitSubmit');await snap(b,'submit');
  await b.click('#orbitSubmit');
  await b.waitForSelector('[data-phase=waiting]');await snap(b,'waitB');
  await later(12,[[a,'waitA']]);
  await later(13,[[a,'waitA'],[b,'waitB']]);
  await check(12,['waiting','waiting'],'0 cazuri · 0 preluate');
  for(const p of phones)assert.equal(await p.evaluate(()=>queue.length),0);
  await snap(r,'relayOff');boxes.relay=await box(r,'#switch');
  await r.click('#switch');
  await r.evaluate(()=>meshRelay(true,7,0,'ready'));
  assert.equal(await r.innerText('#relay h2'),'Releu pornit');
  await snap(r,'relayOn');
  const connect=async active=>{
    for(const [i,p] of [...phones,d].entries())await p.evaluate(([i,on])=>{
      queue.length=0;meshLink(on?1<<i:0,0,on?'ready':'retry');
    },[i,active]);
  };
  async function exchange(t){
    await connect(true);
    await d.clock.setFixedTime(time(t));
    const acks=[];
    for(const [i,p] of phones.entries()){
      const msg=await p.evaluate(()=>queue[0]);
      assert.deepEqual([msg.port,msg.slot],[i,i]);
      await d.evaluate(({slot,packet})=>meshFrame(2,slot,packet,'ble'),msg);
      const ack=await d.evaluate(()=>queue.shift());
      assert.deepEqual([ack.port,ack.slot],[2,i]);
      acks.push(ack.packet);
    }
    return acks;
  }
  const receive=(p,packet,t)=>p.clock.setFixedTime(time(t)).then(()=>p.evaluate(packet=>meshFrame(port,port,packet,'ble'),packet));
  const first=await exchange(23);
  await check(23,['waiting','waiting'],'2 cazuri · 0 preluate');
  await desktop(d,'desk');
  await receive(a,first[1],27);
  await check(27,['waiting','waiting'],'2 cazuri · 0 preluate');
  for(const [i,p] of phones.entries())await receive(p,first[i],28);
  await check(28,['received','received'],'2 cazuri · 0 preluate');
  await snap(a,'gotA');await snap(b,'gotB');
  await later(29,[[a,'gotA'],[b,'gotB']]);
  await r.click('#switch');await connect(false);
  for(const t of [30,31])await later(t,[[a,'gotA'],[b,'gotB']]);
  await d.clock.setFixedTime(time(34));
  const bText=await d.locator('#cases article').nth(1).innerText();
  await d.click('[data-take="0"]');
  await desktop(d,'chosen');
  await check(34,['received','received'],'2 cazuri · 1 preluat');
  assert.equal(await d.locator('[data-take="1"]').count(),1);
  assert.equal(await d.locator('#cases article').nth(1).innerText(),bText);
  await r.click('#switch');await r.evaluate(()=>meshRelay(true,7,0,'ready'));
  const latest=await exchange(35.3);
  await receive(b,latest[0],35.9);
  await check(35.9,['received','received'],'2 cazuri · 1 preluat');
  for(const [i,p] of phones.entries())await receive(p,latest[i],36);
  await receive(a,first[0],36);
  await check(36,['taken','received'],'2 cazuri · 1 preluat');
  assert.equal(await d.locator('#cases article').count(),2);
  assert.equal(await d.locator('#cases article').nth(1).innerText(),bText);
  await snap(a,'taken');
  for(const t of [36,37,38,39])await later(t,[[b,'gotB']]);
  assert.deepEqual(errors,[]);
  console.log(report,boxes);
  write(work+'/events.json',JSON.stringify({report,boxes},null,2)+'\n');
}finally{await b.close()}
