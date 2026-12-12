import assert from "node:assert/strict";
import { test } from "node:test";
import { setTimeout as pause } from "node:timers/promises";
import { openSimulator } from "./chrome.mjs";
import "../../web/mesh.js";

const codes = ["1000000000000001", "2000000000000002"];
const sample = {lat:44.43565, lon:26.10255, accuracy:15.2, ageMs:2120};
const key = "voost.local.1";

function bootstrap(code, point) {
  if (performance.getEntriesByType("navigation")[0].type === "navigate") {
    localStorage.setItem("voost.local.1", JSON.stringify({role:"phone", code}));
  }
  window.log = {prepare:[], take:[], cancel:0, send:[], enabled:[], route:[], point};
  window.Voost = {
    configure(slot) { log.role = slot; }, setRelay() {}, setTrialDepth() {},
    setRoute(route) { log.route.push(route); },
    setActive(slot, enabled) { if (enabled) log.enabled.push(slot); },
    prepareFix(slot) { log.prepare.push([slot,navigator.userActivation.isActive]); },
    takeFix(slot) {
      log.take.push(slot);
      if (log.fail) throw new Error("GPS indisponibil");
      return JSON.stringify(log.point);
    },
    cancelFix() { log.cancel++; },
    send(port,slot,packet) { log.send.push({port,slot,packet}); }
  };
}

async function open(t, slot=0) {
  const page = await openSimulator(t,{width:360,height:720,mobile:true},
    new URL("../../web/index.html",import.meta.url).href,
    "(" + bootstrap + ")(" + JSON.stringify(codes[slot]) + "," + JSON.stringify(sample) + ")",true);
  assert.equal(await page.evaluate(()=>document.querySelector("#fixToggle").innerText), "Include locația");
  assert.equal(await page.evaluate(()=>document.body.innerText.includes("fictiv")),false);
  assert.equal(await page.evaluate(()=>document.querySelector("#fixStatus").dataset.status),"idle");
  return page;
}

async function until(page, condition) {
  for (let i=0;i<120;i++) {
    if (await page.evaluate(condition)) return;
    await pause(40);
  }
  assert.fail("Nu s-a îndeplinit condiția " + condition);
}

async function prepare(page) {
  await page.click("#fixToggle");
  await until(page,()=>log.prepare.length>0);
  await page.evaluate(()=>meshFix(log.role,"ready"));
  assert.equal(await page.evaluate(()=>document.querySelector("#fixStatus").dataset.status),"ready");
}

async function dispatch(page,hold=false) {
  if (hold) {
    await page.touch("touchStart",await page.center("#sos"));
    await until(page,()=>!!log.enabled.length);
    await page.touch("touchEnd");
  } else {
    await page.click("#alternative");
    await until(page,()=>document.querySelector("#orbitSheet").open);
    await page.click("#orbitSubmit");
    await until(page,()=>!!log.enabled.length);
  }
  await page.evaluate(()=>meshLink(1<<log.role,0,"ready"));
  await until(page,()=>!!log.send.length);
  const frames = await page.evaluate(()=>log.send);
  assert.ok(frames.every(f=>f.slot===f.port && f.packet===frames[0].packet));
  return frames[0].packet;
}

const deliver = (page, reply)=>page.evaluate(data=>meshFrame(log.role,log.role,data,"ble"),reply);
const disk = page=>page.evaluate(id=>JSON.parse(localStorage.getItem(id)),key);
const status = page=>page.evaluate(()=>document.querySelector("#orbitTitle").innerText);

for (const chosen of [0,1]) test("Poziție unică în Orbită și confirmare doar pe " + "AB"[chosen], async t=>{
  const desk = new Mesh.Desk(codes);
  const pages = [await open(t), await open(t,1)];
  const packets = [];
  for(const [slot,page] of pages.entries()){
    if (!slot) await prepare(page);
    const packet=await dispatch(page, !slot && !chosen);
    packets.push(packet);
    const calls=await page.evaluate(()=>[log.prepare,log.take]);
    assert.deepEqual(calls,slot ? [[],[]] : [[[0,true]],[0]]);
    const reply=await desk.receive(slot,packet);
    assert.ok(reply);
    await deliver(page,reply);
    assert.equal(await status(page),"Alertă primită");
    const c=desk.state[slot];
    assert.equal(c.place,null);
    assert.equal(c.point,null);
    if(slot) assert.equal(c.geo,null);
    else {
      assert.equal(c.geo.lat,sample.lat);
      assert.equal(c.geo.lon,sample.lon);
      assert.equal(c.geo.ageMs,sample.ageMs);
      assert.ok(c.geo.accuracy>=sample.accuracy);
    }
    const saved=await disk(page);
    assert.equal(saved["phone"+slot].geo,null);
    if(!slot) assert.equal(saved.phone0.hadFix,true);
    const stored=await page.evaluate(()=>JSON.stringify([localStorage,sessionStorage,document.body.innerText]));
    assert.ok(!stored.includes("44.43565")&&!stored.includes("26.10255"));
  }
  assert.ok(desk.take(desk.state[chosen].id, chosen));
  for (const [slot,page] of pages.entries()) {
    await deliver(page,await desk.receive(slot,packets[slot]));
    assert.equal(await status(page),slot===chosen ? "Alertă preluată":"Alertă primită");
  }
  assert.equal(desk.state.length,2);
  await pages[chosen].click("#nextTrial");
  await until(pages[chosen],()=>!!document.querySelector("#sos"));
  assert.equal(await pages[chosen].evaluate(()=>document.querySelector("#fixStatus").dataset.status),"idle");
});

test("Alerta oprită se poate relua fără alt punct sau trecere la IP",async t=>{
  const page=await open(t);
  await prepare(page);
  const packet=await dispatch(page);
  await page.click("[data-stop='0']");
  await until(page,()=>!document.querySelector("#backSOS").hidden);
  await page.click("#backSOS");
  await until(page,()=>!!document.querySelector("#sos"));
  assert.equal((await disk(page)).previousReceipt.packet,packet);
  await page.reload();
  await page.evaluate(()=>{
    document.querySelector("#origin").value="https://statie.invalid";
    document.querySelector("#saveRoute").click();
  });
  assert.ok((await page.evaluate(()=>document.querySelector("#error").textContent)).includes("doar prin Bluetooth"));
  assert.ok(await page.evaluate(()=>log.route.every(x=>x==="")));
  await page.click("#previousReceipt");
  await until(page,()=>!!document.querySelector("[data-resume]"));
  assert.ok(await page.evaluate(()=>document.body.innerText.includes("Locație inclusă la SOS")));
  await page.click("[data-resume='0']");
  await until(page,()=>!!log.enabled.length);
  await page.evaluate(()=>meshLink(1,0,"ready"));
  await until(page,()=>!!log.send.length);
  assert.deepEqual(await page.evaluate(()=>[log.send[0].packet,log.take,log.prepare]),[packet,[],[]]);
  const desk=new Mesh.Desk(codes);
  await desk.receive(0,packet);
  assert.equal(desk.state[0].geo.lat,sample.lat);
});

for (const state of ["denied","expired","cancel","stale","error","pending"]) {
  test("SOS pleacă fără poziție în cazul " + state, async t=>{
    const page=await open(t);
    await page.click("#fixToggle");
    await until(page,()=>log.prepare.length===1);
    if (state==="cancel") await page.click("#fixToggle");
    await page.evaluate(state=>{
      if (state==="stale") log.point.ageMs=30001;
      if (state==="error") log.fail=true;
      if (state==="pending") log.point=null;
      meshFix(log.role,["denied","expired"].includes(state)?state:state==="pending"?"preparing":"ready");
      meshFix(1,"ready");
    },state);
    const packet=await dispatch(page);
    const desk=new Mesh.Desk(codes);
    assert.ok(await desk.receive(0,packet));
    assert.equal(desk.state[0].place,null);
    assert.equal(desk.state[0].geo,null);
    assert.equal(await page.evaluate(()=>log.take.length),["stale","error","pending"].includes(state)?1:0);
    if(state==="cancel") assert.equal(await page.evaluate(()=>log.cancel),1);
  });
}

test("O salvare eșuată nu păstrează o poziție consumată sau un buton blocat",async t=>{
  const page=await open(t);
  await prepare(page);
  await page.evaluate(()=>{
    const save=Storage.prototype.setItem;
    Storage.prototype.setItem=function(k,v){
      if(k==="voost.local.1"){Storage.prototype.setItem=save;throw Error("Stocare indisponibilă");}
      return save.call(this,k,v);
    };
  });
  await page.click("#alternative");
  await page.click("#orbitSubmit");
  await until(page,()=>!!document.querySelector("#error").textContent);
  assert.deepEqual(await page.evaluate(()=>[log.take.length,log.enabled.length,document.querySelector("#fixToggle").disabled,
    document.querySelector("#fixStatus").dataset.status]),[1,0,false,"idle"]);
  const packet=await dispatch(page);
  const desk=new Mesh.Desk(codes);
  assert.ok(await desk.receive(0,packet));
  assert.equal(desk.state[0].geo,null);
});
