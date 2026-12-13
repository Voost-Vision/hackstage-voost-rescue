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
    prepareFix(slot) {
      log.prepare.push([slot,navigator.userActivation.isActive]);
      if (log.cannotStart) throw new Error("Indisponibil");
    },
    takeFix(slot) {
      log.take.push(slot);
      if (log.fail) throw new Error("GPS indisponibil");
      if ("raw" in log) return log.raw;
      return log.point ? JSON.stringify(log.point) : "";
    },
    cancelFix() { log.cancel++; },
    send(port,slot,packet) { log.send.push({port,slot,packet}); }
  };
}

async function open(t, slot=0, width=360, height=720) {
  const page = await openSimulator(t,{width,height,mobile:true},
    new URL("../../web/index.html",import.meta.url).href,
    "(" + bootstrap + ")(" + JSON.stringify(codes[slot]) + "," + JSON.stringify(sample) + ")",true);
  assert.equal(await page.evaluate(()=>document.querySelector("#fixToggle").innerText), "Include locația");
  assert.equal(await page.evaluate(()=>document.body.innerText.includes("fictiv")),false);
  assert.equal(await page.evaluate(()=>document.querySelector("#fixStatus").dataset.status),"idle");
  assert.equal(await page.evaluate(()=>SosFix.lastOutcome()),null);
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
  await until(page,()=>document.querySelector("#fixStatus").dataset.status==="preparing");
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
  }
  return outgoing(page);
}

async function outgoing(page) {
  await until(page,()=>!!log.enabled.length);
  await page.evaluate(()=>meshLink(1<<log.role,0,"ready"));
  await until(page,()=>!!log.send.length);
  const frames = await page.evaluate(()=>log.send);
  assert.ok(frames.every(f=>f.slot===f.port && f.packet===frames[0].packet));
  return frames[0].packet;
}

const deliver = (page, reply)=>page.evaluate(data=>meshFrame(log.role,log.role,data,"ble"),reply);
const disk = page=>page.evaluate(id=>JSON.parse(localStorage.getItem(id)),key);
const status = page=>page.evaluate(()=>document.querySelector("#orbitTitle").innerText);
const fixStatus = page=>page.evaluate(()=>document.querySelector("#fixStatus").dataset.status);

async function localReceipt(page, outcome) {
  const included = outcome === "included";
  assert.deepEqual(await page.evaluate(()=>{
    const text = document.querySelector(".fix-receipt strong");
    const heading=document.querySelector("#orbitTitle");
    return [heading.innerText, document.getElementById(heading.getAttribute("aria-describedby"))===text, text.innerText,
      text.getBoundingClientRect().bottom <= innerHeight,
      document.querySelectorAll("#orbitRoute .confirmed").length, SosFix.lastOutcome()];
  }), ["Aștept confirmarea", true, included ? "Locație inclusă la SOS" : "SOS fără locație", true, 0, outcome]);
  return page.evaluate(()=>getComputedStyle(document.querySelector(".fix-receipt strong")).color);
}

for (const chosen of [0,1]) test("Poziție unică în Orbită și confirmare doar pe " + "AB"[chosen], async t=>{
  const desk = new Mesh.Desk(codes);
  const pages = [await open(t), await open(t,1)];
  const packets = [], colors = [];
  for(const [slot,page] of pages.entries()){
    if (!slot) await prepare(page);
    const packet=await dispatch(page, !slot && !chosen);
    packets.push(packet);
    colors.push(await localReceipt(page,slot ? "off" : "included"));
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
    const stored=await page.evaluate(()=>JSON.stringify([localStorage,sessionStorage,document.body.innerHTML]));
    assert.ok(!stored.includes("44.43565")&&!stored.includes("26.10255"));
  }
  assert.notEqual(colors[0],colors[1]);
  for (const page of pages) await page.evaluate(()=>meshLink(0,0,"retry"));
  assert.ok(desk.take(desk.state[chosen].id, chosen));
  const answer=await desk.receive(chosen,packets[chosen]);
  for (const page of pages) {
    assert.equal(await status(page),"Alertă primită");
    await page.evaluate(()=>meshLink(1<<log.role,0,"ready"));
  }
  await deliver(pages[1-chosen],answer);
  assert.equal(await status(pages[1-chosen]),"Alertă primită");
  for (const [slot,page] of pages.entries()) {
    await deliver(page,await desk.receive(slot,packets[slot]));
    assert.equal(await status(page),slot===chosen ? "Alertă preluată":"Alertă primită");
  }
  assert.equal(desk.state.length,2);
  await pages[chosen].click("#nextTrial");
  await until(pages[chosen],()=>!!document.querySelector("#sos"));
  const next=pages[chosen];
  await next.evaluate(()=>{
    log.enabled=[]; log.send=[];
    meshFix(log.role,"ready");
  });
  assert.equal(await fixStatus(next),"idle");
  assert.equal(await next.evaluate(()=>SosFix.lastOutcome()),null);
  const again=await dispatch(next);
  await localReceipt(next,"off");
  await deliver(next,answer);
  assert.equal(await status(next),"Aștept confirmarea");
  await deliver(next,await desk.receive(chosen,again));
  assert.equal(await status(next),"Alertă primită");
  assert.equal(desk.state[2].geo,null);
  assert.equal(await next.evaluate(()=>log.take.length),chosen ? 0 : 1);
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
  await prepare(page);
  await page.click("#previousReceipt");
  await until(page,()=>!!document.querySelector("[data-resume]"));
  await page.evaluate(()=>meshFix(0,"ready"));
  assert.deepEqual(await page.evaluate(()=>[log.cancel,log.take,SosFix.lastOutcome()]),[1,[0],null]);
  await page.click("#backSOS");
  await until(page,()=>!!document.querySelector("#sos"));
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

for (const [state, outcome] of Object.entries({
  denied:"denied", expired:"expired", cancel:"cancelled", stale:"expired", error:"unavailable",
  pending:"preparing", empty:"unavailable", invalid:"invalid", unavailable:"unavailable", idle:"cancelled"
})) {
  test("SOS pleacă fără poziție în cazul " + state, async t=>{
    const page=await open(t);
    await page.click("#fixToggle");
    await until(page,()=>log.prepare.length===1);
    if (state==="cancel") await page.click("#fixToggle");
    await page.evaluate(state=>{
      if (state==="stale") log.point.ageMs=30001;
      if (state==="error") log.fail=true;
      if (state==="pending" || state==="empty") log.point=null;
      if (state==="invalid") log.point.accuracy=1e12;
      meshFix(log.role,["denied","expired","unavailable","idle"].includes(state)?state:state==="pending"?"preparing":"ready");
      meshFix(1,"ready");
      if (["denied","expired","unavailable","idle"].includes(state)) meshFix(log.role,"ready");
    },state);
    const packet=await dispatch(page);
    await localReceipt(page,outcome);
    const desk=new Mesh.Desk(codes);
    assert.ok(await desk.receive(0,packet));
    assert.equal(desk.state[0].place,null);
    assert.equal(desk.state[0].geo,null);
    assert.equal(await page.evaluate(()=>log.take.length),["stale","error","pending","invalid","empty"].includes(state)?1:0);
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
  assert.equal(await page.evaluate(()=>SosFix.lastOutcome()),null);
  const packet=await dispatch(page);
  await localReceipt(page,"off");
  const desk=new Mesh.Desk(codes);
  assert.ok(await desk.receive(0,packet));
  assert.equal(desk.state[0].geo,null);
});

// Use actual screen coordinates. The usual page.click helper scrolls its
// target into view and would mask an off-screen control on a small phone.
const targets = page=>page.evaluate(()=>{
  const rect = id=>{
    const button=document.getElementById(id);
    const {x,y,width,height}=button.getBoundingClientRect();
    const center={x:x+width/2,y:y+height/2};
    if (x<0 || y<0 || x+width>innerWidth || y+height>innerHeight ||
        !button.contains(document.elementFromPoint(center.x,center.y))) throw Error("Buton ascuns " + id);
    return center;
  };
  if (document.documentElement.scrollWidth>innerWidth) throw Error("Derulare orizontală");
  return ["sos","fixToggle","alternative"].map(rect);
});
async function tap(page, at) {
  await page.touch("touchStart",at);
  await page.touch("touchEnd");
}

for (const [width,height] of [[320,480],[320,568],[360,640],[412,892],[568,320]]) {
  test("SOS și locația rămân vizibile și stabile la " + width + " × " + height, async t=>{
    const page=await open(t,0,width,height);
    const start=await targets(page);
    const state=()=>page.evaluate(()=>[
      document.querySelector("#fixStatus strong").innerText, document.querySelector("#fixToggle").innerText,
      getComputedStyle(document.querySelector("#fixStatus strong")).color
    ]);
    const idle=await state();
    assert.deepEqual(idle.slice(0,2),["Fără locație","Include locația"]);
    await tap(page,start[1]);
    await until(page,()=>log.prepare.length===1);
    const search=await state();
    assert.deepEqual(search.slice(0,2),["Caut locația…","Oprește căutarea"]);
    assert.deepEqual(await targets(page),start);
    await page.evaluate(()=>meshFix(0,"ready"));
    const ready=await state();
    assert.deepEqual(ready.slice(0,2),["Locație pregătită","Scoate locația"]);
    assert.equal(new Set([idle[2],search[2],ready[2]]).size,3);
    for(const next of ["preparing","ready","expired"]) {
      await page.evaluate(next=>meshFix(0,next),next);
      assert.deepEqual(await targets(page),start);
    }
    assert.equal(await page.evaluate(()=>log.enabled.length),0);
  });
}

test("În doi pași, locația se schimbă în dialog fără să miște confirmarea",async t=>{
  const page=await open(t,1,320,568);
  await page.evaluate(()=>{ document.querySelector("#reason1").value="2"; });
  await page.click("#fixToggle");
  await page.click("#alternative");
  await until(page,()=>document.querySelector("#orbitSheet").open);
  const position=()=>page.evaluate(()=>["orbitSubmit","orbitCancel"].map(id=>{
    const {x,y,width,height}=document.getElementById(id).getBoundingClientRect();
    return {x,y,width,height};
  }));
  const start=await position();
  assert.deepEqual(await page.evaluate(()=>["sos","alternative"].map(id=>
    document.getElementById(id).getAttribute("aria-describedby"))),["fixStatus","fixStatus"]);
  for (const [next,expected] of [
    ["preparing",/Caut locația.*poate pleca fără ea/],
    ["ready",/Locație pregătită.*dacă rămâne valabilă/],
    ["preparing",/Caut locația/],
    ["expired",/expirată.*fără locație/]
  ]) {
    await page.evaluate(next=>meshFix(1,next),next);
    assert.deepEqual(await position(),start);
    const detail=await page.evaluate(()=>document.querySelector("#orbitDetail").innerText);
    assert.match(detail,/Am nevoie de sprijin/);
    assert.match(detail,expected);
    assert.equal(await page.evaluate(()=>document.activeElement.id),"orbitCancel");
  }
  assert.deepEqual(await page.evaluate(()=>[log.take,log.enabled]),[[],[]]);
  await page.click("#orbitSubmit");
  const packet=await outgoing(page);
  await localReceipt(page,"expired");
  const desk=new Mesh.Desk(codes);
  assert.ok(await desk.receive(1,packet));
  assert.deepEqual([desk.state[0].reason,desk.state[0].geo],[2,null]);
});

test("Punct încă valabil la capătul gestului de 2 s, chiar dacă telefonul caută din nou",async t=>{
  const page=await open(t,1,320,568);
  const [sos,toggle]=await targets(page);
  await tap(page,toggle);
  await until(page,()=>log.prepare.length===1);
  await page.touch("touchStart",sos);
  await until(page,()=>!!document.querySelector(".holding"));
  await pause(250);
  const pressed=await targets(page);
  await page.evaluate(()=>meshFix(1,"ready"));
  assert.equal(await fixStatus(page),"ready");
  assert.deepEqual(await targets(page),pressed);
  await pause(900);
  await page.evaluate(()=>{ meshFix(1,"preparing"); log.point.ageMs=30000; });
  assert.equal(await fixStatus(page),"preparing");
  assert.deepEqual(await targets(page),pressed);
  assert.deepEqual(await page.evaluate(()=>[log.take,log.enabled]),[[],[]]);
  const packet=await outgoing(page);
  await page.touch("touchEnd");
  await page.evaluate(()=>{ meshFix(1,"expired"); meshFix(1,"ready"); });
  await localReceipt(page,"included");
  assert.deepEqual(await page.evaluate(()=>[log.take,log.enabled]),[[1],[1]]);
  const desk=new Mesh.Desk(codes);
  assert.ok(await desk.receive(1,packet));
  assert.equal(desk.state[0].geo.ageMs,30000);
});

test("Gest încheiat, apăsare întreruptă și răspunsuri întârziate nu pot porni un SOS",async t=>{
  const page=await open(t);
  const [sos,toggle]=await targets(page);
  await tap(page,toggle);
  await tap(page,sos);
  await page.evaluate(()=>meshFix(0,"ready"));
  await page.touch("touchStart",sos);
  await until(page,()=>!!document.querySelector(".holding"));
  await page.evaluate(()=>{
    Object.defineProperty(document,"hidden",{value:true,configurable:true});
    document.dispatchEvent(new Event("visibilitychange"));
    meshFix(0,"ready");
    delete document.hidden;
    document.dispatchEvent(new Event("visibilitychange"));
    meshFix(0,"ready");
  });
  await page.touch("touchEnd");
  await pause(2100);
  assert.equal(await fixStatus(page),"cancelled");
  assert.deepEqual(await page.evaluate(()=>[log.cancel,log.take,log.enabled,document.querySelector("#orbitSheet").open]),
    [1,[],[],false]);
  await dispatch(page);
  await localReceipt(page,"cancelled");
  assert.equal(await page.evaluate(()=>log.take.length),0);
});

test("Ridicarea degetului de pe Oprește după expirare nu dă un nou acord",async t=>{
  const page=await open(t);
  const [,toggle]=await targets(page);
  await tap(page,toggle);
  await until(page,()=>log.prepare.length===1);
  await page.touch("touchStart",toggle);
  await page.evaluate(()=>meshFix(0,"expired"));
  await page.touch("touchEnd");
  await page.evaluate(()=>{
    document.querySelector("#fixToggle").click();
    meshFix(0,"ready");
  });
  assert.equal(await fixStatus(page),"expired");
  assert.deepEqual(await page.evaluate(()=>[log.prepare,log.take,log.enabled]),[[[0,true]],[],[]]);
  await prepare(page);
  await page.evaluate(()=>window.dispatchEvent(new Event("pagehide")));
  assert.equal(await fixStatus(page),"cancelled");
  assert.deepEqual(await page.evaluate(()=>[log.prepare.length,log.cancel]),[2,1]);
});

test("Doar notificările valide ale telefonului activ pot schimba starea",async t=>{
  const page=await open(t);
  await page.evaluate(()=>{
    document.querySelector("#fixToggle").click();
    meshFix(0,"ready");
    log.cannotStart=true;
  });
  assert.equal(await fixStatus(page),"idle");
  await page.click("#fixToggle");
  await until(page,()=>log.prepare.length===1);
  assert.equal(await fixStatus(page),"unavailable");
  await page.evaluate(()=>{ log.cannotStart=false; });
  await page.click("#fixToggle");
  await until(page,()=>log.prepare.length===2);
  await page.evaluate(()=>{
    window.dispatchEvent(new Event("blur")); // Poate fi dialogul de permisiune.
    for(const bad of [null, {}, ["ready"], ["denied"], "other", "constructor"]) meshFix(0,bad);
    meshFix("0","ready");
    meshFix(1,"ready");
    SosFix.mount(0);
  });
  assert.equal(await fixStatus(page),"preparing");
  await page.evaluate(()=>meshFix(0,"ready"));
  await page.click("#fixToggle");
  await page.evaluate(()=>meshFix(0,"ready"));
  assert.equal(await fixStatus(page),"cancelled");
  assert.deepEqual(await page.evaluate(()=>[log.prepare.length,log.take,log.enabled]),[2,[],[]]);
});

test("Termen atins la confirmare, înainte să ruleze temporizatorul",async t=>{
  const page=await open(t);
  await prepare(page);
  await page.click("#alternative");
  await until(page,()=>document.querySelector("#orbitSheet").open);
  await page.evaluate(()=>{
    const now=performance.now();
    performance.now=()=>now+120000;
  });
  await page.click("#orbitSubmit");
  const packet=await outgoing(page);
  await localReceipt(page,"expired");
  assert.deepEqual(await page.evaluate(()=>[log.cancel,log.take]),[1,[]]);
  const desk=new Mesh.Desk(codes);
  assert.ok(await desk.receive(0,packet));
  assert.equal(desk.state[0].geo,null);
});

test("Citire unică, fără date auxiliare sau includere după un răspuns incorect",async t=>{
  const page=await open(t);
  const variants=[
    {}, "x".repeat(257), "{", "null", "[]", '{"lat":1e999,"lon":0,"accuracy":3,"ageMs":0}',
    ...[{lat:"1"},{lat:91},{lon:-181},{accuracy:0},{ageMs:-1},{extra:true}]
      .map(change=>JSON.stringify({...sample,...change}))
  ];
  for (const raw of variants) {
    await prepare(page);
    assert.deepEqual(await page.evaluate(raw=>{
      log.raw=raw;
      const fix=SosFix.take(0);
      meshFix(0,"ready");
      const outcome=SosFix.lastOutcome();
      SosFix.mount(0);
      return [fix,outcome,SosFix.lastOutcome()];
    },raw),[null,"invalid",null]);
  }
  assert.deepEqual(await page.evaluate(()=>[log.take.length,log.enabled]),[variants.length,[]]);
  await page.evaluate(()=>{ delete log.raw; });
  await prepare(page);
  await dispatch(page);
  await localReceipt(page,"included");
});
