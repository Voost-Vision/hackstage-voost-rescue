import assert from "node:assert/strict";
import { test } from "node:test";
import { setTimeout as pause } from "node:timers/promises";
import { mkdir, writeFile } from "node:fs/promises";
import { openSimulator } from "./chrome.mjs";
import "../../web/mesh.js";

// Only the native radio bridge is substituted. Each browser has an independent
// profile. The operator and the two participants all run the production crypto.
const bridge = `
  window.framesOut = [];
  window.activations = [];
  window.observations = [];
  window.depths = [];
  window.Voost = {
    configure(role) { window.port = role; },
    setTrialDepth(depth) { depths.push(depth); },
    setRoute(origin) { window.meshNetwork(origin ? "configured" : "off"); },
    setRelay() {},
    setActive(slot, enabled) { activations.push([slot, enabled]); },
    confirmed(slot, packet) { observations.push([slot, packet]); },
    send(port, slot, packet) { framesOut.push([port, slot, packet]); }
  };
`;
async function until(page, condition) {
  const end = performance.now() + 5000;
  while (!await page.evaluate(condition)) {
    if (performance.now() > end) throw new Error("Condiție neîndeplinită " + condition.toString());
    await pause(40);
  }
}
async function capture(page, label) {
  if (!process.env.ORBIT_SHOTS) return;
  await page.evaluate(() => window.scrollTo(0,0));
  await pause(150);
  await mkdir(process.env.ORBIT_SHOTS, {recursive:true});
  await writeFile(process.env.ORBIT_SHOTS + "/" + label + ".png", await page.capture());
}
async function check(page, phase, confirmed) {
  const ui = await page.evaluate(() => {
    const view = document.querySelector(".orbit-view");
    return [view?.dataset.phase, document.querySelectorAll("#orbitRoute .confirmed").length,
      document.querySelector("#error").hidden,
      document.documentElement.scrollWidth <= innerWidth,
      /EXERCIȚIU/.test(document.querySelector("header").innerText),
      !document.querySelector("[data-take], [data-action=receive], [data-action=take], [data-send]")];
  });
  assert.deepEqual(ui, [phase, confirmed, true, true, true, true]);
}
async function phone(t, code, width) {
  const page = await openSimulator(t, {width, height:width===320 ? 640 : 852, mobile:true}, undefined, bridge, true);
  await page.click('[data-role="phone"]');
  await page.evaluate(value => {document.getElementById("code").value = value;}, code);
  await page.click("#join");
  await until(page, () => !!document.getElementById("sos"));
  await check(page, "ready", 0);
  return page;
}
const sendReply = (page, reply, via="ble") => page.evaluate((packet, transport) =>
  window.meshFrame(port, port, packet, transport), reply, via);
const seen = page => page.evaluate(() => window.observations.length);
const activity = page => page.evaluate(() => window.activations);

test("Orbită · proba cu trei POS-uri e opțională, iar revenirea la auto păstrează alerta", async t => {
  const codes = [Mesh.newCode(0),Mesh.newCode(1)];
  const desk = new Mesh.Desk(codes);
  const p = await phone(t, codes[0], 320);
  const mode = () => p.evaluate(() => {
    const b = document.querySelector("#trialPath");
    return [b.hidden, b.getAttribute("aria-pressed"), depths.at(-1)];
  });
  assert.deepEqual(await mode(), [false, "false", 0]);
  assert.equal(await p.evaluate(() => document.getElementById("trialOptions").open), false);
  await p.click("#trialSummary");
  await p.click("#trialPath");
  assert.deepEqual(await mode(), [false, "true", 3]);
  await p.reload();
  await check(p, "ready", 0);
  assert.deepEqual(await mode(), [false, "true", 3]);
  assert.deepEqual(await activity(p), []);
  await p.click("#alternative");
  await p.click("#orbitSubmit");
  await until(p, () => document.querySelector(".orbit-view").dataset.phase === "waiting");
  assert.deepEqual(await mode(), [true, "true", 3]);
  await p.evaluate(() => {document.querySelector("#trialPath").click();meshLink(1,0,"ready");});
  const packet = await p.evaluate(() => framesOut[0][2]);
  await sendReply(p, await desk.receive(0, packet));
  await check(p, "received", 1);
  assert.deepEqual(await mode(), [true, "true", 3]);
  await p.click("[data-stop]");
  assert.deepEqual(await mode(), [false, "true", 3]);
  await p.click("#trialPath");
  assert.deepEqual(await mode(), [false, "false", 0]);
  await p.click("[data-resume]");
  await p.evaluate(() => meshLink(1,0,"ready"));
  const again = await p.evaluate(() => framesOut.at(-1)[2]);
  assert.equal(again, packet);
  assert.equal(desk.take(desk.state[0].id,0),true);
  await sendReply(p, await desk.receive(0,again));
  await check(p,"taken",2);
  assert.deepEqual(await mode(), [true, "false", 0]);
  assert.equal(desk.state.length, 1);
  await p.click("#nextTrial");
  await p.click("#trialSummary");
  await p.click("#trialPath");
  await p.click("#routes > summary");
  await p.evaluate(() => {document.querySelector("#origin").value="http://192.168.10.8:8787";});
  await p.click("#saveRoute");
  assert.deepEqual(await mode(), [true, "false", 0]);
  await p.click("#removeRoute");
  assert.deepEqual(await mode(), [false, "false", 0]);
});

test("Orbită · două telefoane, releu controlat, un singur caz preluat", async t => {
  const codes = [Mesh.newCode(0),Mesh.newCode(1)];
  const desk = new Mesh.Desk(codes);
  const [a,b] = await Promise.all([phone(t,codes[0],390),phone(t,codes[1],320)]);
  await capture(a,"start");
  assert.deepEqual(await activity(a), []);
  await capture(b,"narrow");
  await a.click("#sos"); // short press
  const p = await a.center("#sos");
  await a.touch("touchStart",p);
  await pause(200);
  await a.touch("touchMove",{...p,x:8});
  await pause(2050);
  await a.touch("touchEnd");
  await check(a,"ready",0);
  await a.click("#alternative");
  await a.click("#orbitCancel");
  await check(a,"ready",0);
  await a.touch("touchStart",await a.center("#sos"));
  await pause(1650);
  await check(a,"ready",0);
  await until(a, () => document.querySelector(".orbit-view").dataset.phase === "waiting");
  await a.touch("touchEnd");
  await capture(a,"waiting");
  await check(a,"waiting",0);
  assert.deepEqual(await a.evaluate(() => framesOut),[]);
  await a.click("[data-stop]");
  await check(a,"unconfirmed",0);
  await capture(a,"unconfirmed");
  await a.click("[data-resume]");
  await check(a,"waiting",0);
  assert.deepEqual(await activity(a), [[0,true],[0,false],[0,true]]);
  await b.click(".orbit-editor > summary");
  await b.evaluate(() => {
    for (const [id,value] of [["fix1","0"],["reason1","1"]]) {
      const field = document.getElementById(id);
      field.value = value;
      field.dispatchEvent(new Event("change",{bubbles:true}));
    }
  });
  assert.equal(await b.evaluate(() => document.getElementById("orbitFix").textContent), "Doar reperul");
  await b.click("#alternative");
  assert.match(await b.evaluate(() => document.getElementById("orbitDetail").textContent), /M-am rătăcit.*Doar reperul/);
  await b.click("#orbitSubmit");
  await until(b, () => document.querySelector(".orbit-view").dataset.phase === "waiting");
  await check(b,"waiting",0);
  const alerts = await Promise.all([a,b].map(async (page,slot) => {
    await page.evaluate(() => {meshLink(1<<port,0,"ready");meshNetwork("ready");});
    await check(page,"waiting",0);
    const [out,peer,packet] = await page.evaluate(() => framesOut[0]);
    assert.deepEqual([out,peer], [slot,slot]);
    return packet;
  }));
  const rA = await desk.receive(0,alerts[0]);
  const rB = await desk.receive(1,alerts[1]);
  assert.deepEqual(desk.state.map(item => [item.place, item.reason, item.point?.quality]), [[0,0,1],[0,1,undefined]]);
  await sendReply(a,rB);
  await check(a,"waiting",0);
  assert.equal(await seen(a),0);
  await sendReply(a,rA);
  await sendReply(b,rB,"ip");
  assert.equal(await seen(a),1);
  assert.equal(await seen(b),0);
  await check(a,"received",1);
  await check(b,"received",1);
  await capture(a,"received");
  for (const page of [a,b]) await page.evaluate(() => meshLink(0,0,"retry"));
  assert.equal(desk.take(desk.state[0].id,0),true);
  await check(a,"received",1);
  await check(b,"received",1);
  for (const page of [a,b]) await page.evaluate(() => meshLink(1<<port,0,"ready"));
  await sendReply(a,rA);
  assert.equal(await seen(a),2);
  const update = await desk.receive(0,alerts[0]);
  await sendReply(b,update);
  await sendReply(a,update);
  await sendReply(a,rA);
  assert.equal(await seen(a),3);
  assert.equal(await seen(b),0);
  assert.deepEqual((await activity(a)).at(-1), [0,false]);
  assert.deepEqual(await activity(b), [[1,true]]);
  await check(a,"taken",2);
  await check(b,"received",1);
  await capture(a,"taken");
  await capture(b,"onlyB");
  assert.equal(desk.state.length,2);
  assert.equal(desk.state[1].taken,null);
  await a.reload();
  await check(a,"taken",2);
  assert.deepEqual(await activity(a), []);
  await b.reload();
  await check(b,"received",1);
  assert.deepEqual(await activity(b), [[1,true]]);
  await a.reset(false);
  await check(a,"taken",2);
  await a.reset(true);
  await until(a, () => !!document.querySelector("[data-role=phone]"));
  await sendReply(a,update);
  assert.equal(await a.evaluate(() => !!document.querySelector(".orbit-view")),false);
});

test("Orbită · schimbarea ecranului păstrează formularul, cazul și separarea simulatorului", async t => {
  const page = await openSimulator(t,{width:360,height:740,mobile:true});
  await page.evaluate(() => {document.getElementById("place0").value = "2";});
  await page.click("[data-orbit='0']");
  assert.equal(await page.evaluate(() => document.getElementById("orbitPlace").textContent),"Podul Indigo");
  assert.match(await page.evaluate(() => document.querySelector("header").innerText), /SIMULARE/);
  await page.click("#alternative");
  await page.click("#orbitSubmit");
  await until(page, () => document.querySelector(".orbit-view").dataset.phase === "waiting");
  await page.click("#overview");
  await page.click("#switch");
  await until(page, () => document.querySelector("#phone0 [role=status] strong").innerText === "Primire confirmată");
  await page.click("[data-orbit='0']");
  assert.equal(await page.evaluate(() => document.querySelector(".orbit-view").dataset.phase),"received");
  await page.click("#overview");
  await page.click("[data-take='0']");
  await until(page, () => document.querySelector("#phone0 [role=status] strong").innerText === "Preluare confirmată");
  await page.click("[data-orbit='1']");
  assert.equal(await page.evaluate(() => document.querySelector(".orbit-view").dataset.phase),"ready");
  await page.click("#overview");
  assert.match(await page.evaluate(() => document.getElementById("total").textContent), /1 caz · 1 preluat/);
});

test("Orbită · butonul în doi pași și activarea SOS fără gest cer confirmare", async t => {
  const page = await openSimulator(t, {width: 360, height: 740, mobile: false});
  await page.click("[data-orbit='0']");
  const label = "Trimite în doi pași";
  assert.deepEqual(await page.evaluate(() => {
    const button = document.querySelector("#alternative");
    return [button instanceof HTMLButtonElement, button.type, button.innerText.trim(),
      button.getAttribute("aria-label"), button.hasAttribute("aria-haspopup")];
  }), [true, "button", label, label, false]);

  for (const id of ["sos", "alternative"]) {
    await page.evaluate(id => {
      const control = document.getElementById(id);
      control.focus();
      control.click(); // Activare fără evenimente de pointer.
    }, id);
    assert.deepEqual(await page.evaluate(() => [
      document.querySelector("#orbitSheet").open, document.activeElement.id,
      document.querySelector("#orbitSheet small").textContent,
    ]), [true, "orbitCancel", "Exercițiu · Simulare"]);
    await page.click("#orbitCancel");
    assert.deepEqual(await page.evaluate(() => [
      document.querySelector("#orbitSheet").open, document.activeElement.id,
      document.querySelector(".orbit-view").dataset.phase,
    ]), [false, id, "ready"]);
  }
});

test("Orbită · anulare, SOS lung pe A, întoarcere din prima atingere și preluare doar pe A", async t => {
  const page = await openSimulator(t, {width: 402, height: 874, mobile: true});
  async function back(slot) {
    await page.evaluate(() => { window.clicks = []; });
    await page.click("#overview");
    assert.deepEqual(await page.evaluate(() => [
      document.querySelector("#overview").hidden, document.activeElement.dataset.orbit,
      document.querySelector("#switch").checkVisibility(), window.clicks,
    ]), [true, String(slot), true, ["overview"]]);
  }
  async function checkOrbit(slot, title, receipt, taken) {
    assert.deepEqual(await page.evaluate(() => [
      document.querySelector("#title").textContent, document.querySelector("#orbitTitle").textContent,
      ...Array.from(document.querySelectorAll("#orbitRoute li div"), step => step.firstChild.textContent.trim()),
      document.querySelector(".labels b").textContent, document.querySelector("#mode").textContent,
    ]), [slot ? "Telefon B" : "Telefon A", title,
      receipt ? "Primire confirmată" : "Primire neconfirmată",
      taken ? "Preluare confirmată" : "Preluare neconfirmată", "Exercițiu", "Simulare"]);
  }

  await page.click("[data-orbit='0']");
  await page.touch("touchStart", await page.center("#sos"));
  await page.touch("touchCancel");
  await pause(2100);
  assert.deepEqual(await page.evaluate(() => [
    document.querySelector(".orbit-view").dataset.phase, document.querySelector("#orbitHold")?.textContent,
    document.querySelector("#orbitSheet")?.open,
  ]), ["ready", "Ține apăsat 2 s", false]);

  // Ridicarea degetului după schimbarea ecranului nu trebuie să apese noul conținut.
  await page.evaluate(() => {
    window.clicks = [];
    document.addEventListener("click", event => window.clicks.push(event.target.id || event.target.tagName), true);
  });
  await page.touch("touchStart", await page.center("#sos"));
  await until(page, () => document.querySelector(".orbit-view").dataset.phase === "waiting");
  await page.touch("touchEnd");
  await checkOrbit(0, "Aștept confirmarea", false, false);
  assert.deepEqual(await page.evaluate(() => window.clicks), []);
  // Simulăm o primă atingere livrată fără clicul de compatibilitate al browserului.
  await page.evaluate(() => document.querySelector("#overview").addEventListener("touchstart",
    event => event.preventDefault(), {once: true, passive: false}));
  await back(0);

  await page.click("[data-orbit='1']");
  await page.click("#alternative");
  await page.click("#orbitCancel");
  await page.click("#alternative");
  await page.click("#orbitSubmit");
  await until(page, () => document.querySelector(".orbit-view").dataset.phase === "waiting");
  await checkOrbit(1, "Aștept confirmarea", false, false);
  await page.touch("touchStart", await page.center("#overview"));
  await page.touch("touchCancel");
  await checkOrbit(1, "Aștept confirmarea", false, false);
  await back(1);
  assert.equal(await page.evaluate(() => document.querySelector("#total").textContent), "0 cazuri · 0 preluate");

  await page.click("#switch");
  await until(page, () => document.querySelectorAll(".timeline .done").length === 4);
  await page.click("#switch");
  const caseA = await page.evaluate(() => Array.from(document.querySelectorAll("[data-take]"))
    .find(button => button.textContent === "Preiau cazul A").dataset.take);
  await page.click(`[data-take='${caseA}']`);
  for (const slot of [0, 1]) {
    await page.click(`[data-orbit='${slot}']`);
    await checkOrbit(slot, "Alertă primită", true, false);
    await back(slot);
  }
  await page.click("#switch");
  await until(page, () => document.querySelector("#phone0 [role=status] strong").innerText === "Preluare confirmată");
  for (const slot of [0, 1]) {
    await page.click(`[data-orbit='${slot}']`);
    await checkOrbit(slot, slot ? "Alertă primită" : "Alertă preluată", true, slot === 0);
    await back(slot);
  }
  assert.equal(await page.evaluate(() => document.querySelector("#total").textContent), "2 cazuri · 1 preluat");
});

test("Probă pe masă · ambele sensuri BLE obligatorii și închiderea radioului", async t => {
  const page = await openSimulator(t,{width:390,height:820,mobile:true},undefined,bridge);
  await page.click("[data-role=range]");
  assert.equal(await page.evaluate(() => port),4);
  await page.evaluate(() => meshLink(7,0,"ready"));
  await page.click("#rp-table");
  await page.click("#rp-five");
  await until(page, () => framesOut.length === 1);
  await page.evaluate(() => meshFrame(2,0,framesOut[0][2],"ip"));
  assert.equal(await page.evaluate(() => framesOut.length),1);
  await page.evaluate(() => meshFrame(2,0,framesOut[0][2],"ble"));
  assert.equal(await page.evaluate(() => framesOut[1][0]),2);
  await page.evaluate(() => meshFrame(0,0,framesOut[1][2],"ip"));
  assert.equal(await page.evaluate(() => localStorage.getItem("voost.range.1")),null);
  await page.evaluate(() => meshFrame(0,0,framesOut[1][2],"ble"));
  await page.click("#rp-stop");
  await page.reset(true);
  assert.equal(await page.evaluate(() => port),-1);
  await page.click("[data-role=range]");
  const history=await page.evaluate(() => JSON.parse(localStorage.getItem("voost.range.1")));
  assert.equal(history[0].result,"ok");
  assert.equal(history[0].m,null);
  assert.match(await page.evaluate(() => document.getElementById("rp-history").innerText), /Pe masă/);
});
