import assert from "node:assert/strict";
import { test } from "node:test";
import { setTimeout as pause } from "node:timers/promises";
import { pathToFileURL } from "node:url";
import { openSimulator } from "./chrome.mjs";
import "../../web/mesh.js";

const codes = ["1000000000000001", "2000000000000002"];
const sample = {lat: 44.43565, lon: 26.10255, accuracy: 8, ageMs: 1290};
const index = process.env.SOS_WEB_INDEX ? pathToFileURL(process.env.SOS_WEB_INDEX).href :
  new URL("../../web/index.html", import.meta.url).href;

// No automatic timer or link callbacks. A send expected immediately cannot
// silently be rescued by the next 1.5 s tick or a second meshLink.
function bootstrap(session, point) {
  if (performance.getEntriesByType("navigation")[0].type === "navigate")
    localStorage.setItem("voost.local.1", JSON.stringify(session));
  const trace = window.trace = {events: [], frames: [], activity: [], routes: [], point};
  window.setInterval = fn => { window.tick = fn; };
  window.Voost = {
    configure(slot) { trace.role = slot; }, setRelay() {}, setTrialDepth() {},
    setRoute(route) { trace.routes.push(route); },
    setActive(slot, enabled, until) {
      trace.activity.push([slot, enabled, until]);
      trace.events.push(enabled ? "on" : "off");
    },
    prepareFix(slot) { trace.events.push("prepare"); },
    takeFix() { throw Error("Punte veche"); },
    cancelFix() { trace.active = false; trace.events.push("cancel"); },
    beginSosFix(slot, token) {
      trace.events.push("begin");
      trace.gesture = [slot, token, window.event.type, window.event.isTrusted,
        window.event.currentTarget.id, window.event.currentTarget.dataset.sosFix,
        document.querySelector("#orbitSheet").open, navigator.userActivation.isActive];
      trace.token = token;
      if (trace.fail === "begin") throw Error();
    },
    cancelSosFix(token) { trace.events.push("abandon"); trace.abandoned = token; },
    takeSosFix(slot, token) {
      trace.events.push("take");
      if (token !== trace.token || slot !== trace.role || trace.fail === "take") throw Error();
      return trace.raw ?? "";
    },
    followSosFix(slot, token) {
      trace.events.push("follow");
      if (token !== trace.token || slot !== trace.role || trace.fail === "follow") throw Error();
      trace.active = true;
      if (trace.immediate) window.notify(trace.immediate);
    },
    isSosFixActive(slot, token) {
      trace.checks = (trace.checks || 0) + 1;
      return slot === trace.role && token === trace.token && trace.active === true;
    },
    takeLateFix(slot, token) {
      trace.events.push("late");
      if (token !== trace.token || slot !== trace.role || trace.fail === "late") throw Error();
      return trace.late ?? JSON.stringify(point);
    },
    send(port, slot, packet) { trace.frames.push([port, slot, packet]); }
  };
  window.notify = state => meshSosFix(trace.role, trace.token, state);
  window.snapshot = () => JSON.parse(localStorage.getItem("voost.local.1"))["phone" + trace.role];
}

function open(t, slot = 0, width = 360, height = 720, mobile = true) {
  const session = typeof slot === "number" ? {role: "phone", code: codes[slot]} : slot;
  return openSimulator(t, {width, height, mobile}, index,
    `(${bootstrap})(${JSON.stringify(session)},${JSON.stringify(sample)})`, true);
}

async function until(page, condition) {
  const limit = performance.now() + 5000;
  while (!await page.evaluate(condition)) {
    if (performance.now() > limit) assert.fail("Nu s-a îndeplinit condiția " + condition);
    await pause(25);
  }
}

const read = page => page.evaluate(() => trace);
const state = page => page.evaluate(() => snapshot());
const phase = page => page.evaluate(() => document.getElementById("orbitTitle").innerText);
const status = page => page.evaluate(() => document.getElementById("lateStatus").innerText);
const receipt = page => page.evaluate(() => document.getElementById("fixReceipt").innerText);
const connect = page => page.evaluate(() => meshLink(1 << trace.role, 0, "ready"));
const deliver = (page, reply) => page.evaluate(data => meshFrame(trace.role, trace.role, data, "ble"), reply);
const ready = page => page.evaluate(() => { notify("ready"); notify("ready"); });

async function send(page) {
  await page.click("#alternative");
  await page.click("#orbitSubmit");
  await until(page, () => !!trace.activity.length);
  await connect(page);
  return (await read(page)).frames[0][2];
}

async function forward(desk, slot, packet) {
  const sent = await desk.evaluate(async (slot, packet) => {
    await meshFrame(2, slot, packet, "ble");
    return trace.frames.splice(0);
  }, slot, packet);
  assert.equal(sent.length, 1);
  assert.deepEqual(sent[0].slice(0, 2), [2, slot]);
  return sent[0][2];
}

for (const chosen of [0, 1]) test("Un singur meshLink, prima confirmare este preluarea pe " +
  "AB"[chosen] + (chosen ? ", poziție deja pregătită" : ", poziție obținută ulterior"), async t => {
  const [a, b, desk] = await Promise.all([open(t), open(t, 1, 1366, 768, false),
    open(t, {role: "desk", codes}, 320, 568)]);
  const phones = [a, b], selected = phones[chosen], other = phones[1 - chosen];
  await connect(desk);
  const base = await Promise.all(phones.map(send));
  const replies = [];
  for (const [slot, phone] of phones.entries()) {
    const {events, gesture} = await read(phone);
    assert.deepEqual(events, ["begin", "take", "on", "follow"]);
    assert.ok(Number.isInteger(gesture[1]) && gesture[1] > 0);
    assert.deepEqual(gesture.slice(0, 7), [slot, gesture[1], "click", true, "orbitSubmit", "1", true]);
    assert.match(await status(phone), /Caut locația.*30 s/);
    assert.equal(await receipt(phone), "Locație neconfirmată");
    replies.push(await forward(desk, slot, base[slot]));
  }
  assert.deepEqual(await desk.evaluate(() => Array.from(document.querySelectorAll(".location-text"), el => el.innerText)), ["", ""]);
  await deliver(other, replies[1 - chosen]);
  await other.evaluate(() => notify("denied"));
  assert.match(await status(other), /Acces refuzat/);
  if (chosen) {
    await ready(selected);
    await until(selected, () => snapshot().lateGeoReady != null);
    assert.ok((await read(selected)).frames.every(([, , p]) => p === base[chosen]));
  }
  await desk.click('[data-take="' + chosen + '"]');
  const taken = await forward(desk, chosen, base[chosen]);
  await deliver(other, taken);
  await deliver(selected, taken);
  assert.equal(await phase(selected), "Alertă preluată");
  assert.equal(await phase(other), "Alertă primită");
  const sent = (await state(selected)).sent;
  assert.deepEqual((await read(selected)).activity, [[chosen, true, sent + 120000], [chosen, true, sent + 30000]]);
  if (!chosen) {
    await selected.evaluate(() => tick());
    assert.equal((await read(selected)).activity.length, 2);
    await ready(selected);
    await until(selected, () => trace.frames.some(([, , p]) => p !== snapshot().packet));
  }
  const supplements = async () => (await read(selected)).frames.map(f => f[2]).filter(p => p !== base[chosen]);
  const frames = await supplements();
  assert.equal(frames.length, 1);
  assert.equal(await receipt(selected), "Locație neconfirmată");
  assert.match(await status(selected), /Poziție după SOS pregătită/);
  await deliver(selected, taken);
  await deliver(selected, replies[chosen]);
  assert.deepEqual(await supplements(), frames);
  const proof = await forward(desk, chosen, frames[0]);
  const cards = await desk.evaluate(() => Array.from(document.querySelectorAll(".case"), el => el.innerText));
  assert.equal(cards.length, 2);
  assert.match(cards[chosen], /Poziție după SOS · întârziere .*44\.435650, 26\.102550/);
  assert.match(cards[chosen], /Preluat la/);
  assert.doesNotMatch(cards[1 - chosen], /Poziție|locație|Preluat la/);
  await deliver(other, proof);
  assert.equal(await phase(other), "Alertă primită");
  assert.match(await status(other), /Acces refuzat/);
  await deliver(selected, proof);
  assert.equal(await phase(selected), "Alertă preluată");
  assert.equal(await receipt(selected), "Locație confirmată");
  assert.equal(await status(selected), "Dispeceratul a primit punctul după SOS.");
  assert.deepEqual((await read(selected)).activity.at(-1), [chosen, false, 0]);
  await selected.evaluate(() => { notify("ready"); tick(); });
  assert.equal((await read(selected)).events.filter(x => x === "late").length, 1);
  assert.deepEqual(await supplements(), frames);
  const contents = await selected.evaluate(() => JSON.stringify([localStorage, sessionStorage, document.body.innerHTML]));
  for (const value of [sample.lat, sample.lon, frames[0]]) assert.ok(!contents.includes(value));
  await selected.reload();
  assert.equal(await phase(selected), "Alertă preluată");
  assert.equal(await receipt(selected), "Locație confirmată");
  assert.equal(await status(selected), "Dispeceratul a primit punctul după SOS.");
  assert.equal(await selected.evaluate(() => document.querySelector(".fix-receipt").dataset.confirmed), "true");
  assert.deepEqual((await read(selected)).events, []);
  await selected.click("#nextTrial");
  assert.deepEqual(await selected.evaluate(() => {
    notify("ready");
    return [document.querySelector("#sos").dataset.sosFix, document.querySelector("#fixMode").innerText,
      SosFix.lastOutcome(), trace.events.filter(x => x === "late").length];
  }), ["1", "cu locație", null, 0]);
});

test("Gest de 2 s fără pregătire prealabilă, punct inițial și nicio completare", async t => {
  const page = await open(t, 1, 320, 480);
  const at = await page.center("#sos");
  await page.touch("touchStart", at);
  const first = await read(page);
  assert.deepEqual(first.gesture, [1, first.token, "pointerdown", true, "sos", "1", false, false]);
  assert.deepEqual(first.events, ["begin"]);
  await page.evaluate(() => { trace.raw = JSON.stringify(trace.point); notify("ready"); });
  await until(page, () => !!trace.activity.length);
  await page.touch("touchEnd");
  await connect(page);
  await ready(page);
  const {events, frames} = await read(page);
  assert.deepEqual(events, ["begin", "take", "cancel", "on"]);
  assert.deepEqual(await page.evaluate(() => [document.querySelector("#fixReceipt").innerText,
    document.querySelector("#fixStop").hidden, SosFix.lastOutcome()]), ["Locație inclusă la SOS", true, "included"]);
  const desk = new Mesh.Desk(codes);
  assert.ok(await desk.receive(1, frames[0][2]));
  assert.equal(desk.state[0].geo.lat, sample.lat);
  assert.equal((await state(page)).geo, null);
});

test("Fără locație și fără cereri, inclusiv la confirmarea în doi pași", async t => {
  const page = await open(t);
  await page.click("#fixChoice");
  await page.click("#alternative");
  assert.deepEqual(await page.evaluate(() => {
    document.querySelector("#orbitSubmit").click();
    return [document.querySelector("#fixMode").innerText, document.querySelector("#orbitSubmit").innerText,
      document.querySelectorAll("[data-sos-fix]").length, document.querySelector("#orbitSheet").open, trace.events];
  }), ["fără locație", "Trimite SOS fără locație", 0, true, []]);
  await page.click("#orbitSubmit");
  await until(page, () => !!trace.activity.length);
  await connect(page);
  assert.deepEqual((await read(page)).events, ["on"]);
  assert.equal(await page.evaluate(() => SosFix.lastOutcome()), "off");
  assert.equal((await state(page)).geo, null);
});

test("În așteptarea permisiunii SOS circulă. Oprirea localizării păstrează alerta.", async t => {
  const page = await open(t);
  const packet = await send(page);
  const desk = new Mesh.Desk(codes);
  await page.evaluate(() => {
    trace.active = false;
    window.dispatchEvent(new Event("blur"));
    notify("preparing");
    tick();
  });
  await deliver(page, await desk.receive(0, packet));
  assert.equal((await read(page)).checks, undefined);
  assert.match(await status(page), /Caut locația/);
  await page.evaluate(() => { trace.active = true; });
  await ready(page);
  await until(page, () => trace.frames.some(([, , p]) => p !== snapshot().packet));
  await page.click("#fixStop");
  await page.evaluate(() => { notify("ready"); tick(); tick(); });
  const {events, frames, activity} = await read(page);
  assert.deepEqual(events, ["begin", "take", "on", "follow", "late", "cancel"]);
  assert.equal(frames.filter(([, , p]) => p !== packet).length, 1);
  assert.equal(frames.at(-1)[2], packet);
  assert.equal(activity.length, 1);
  assert.match(await status(page), /încheiată.*neconfirmată/);
  assert.equal(await phase(page), "Alertă primită");
});

test("Alunecarea și anularea păstrează pregătirea manuală. Doar gestul nou consumă punctul.", async t => {
  const page = await open(t);
  await page.evaluate(() => {
    const button = document.querySelector("#sos");
    button.dispatchEvent(new PointerEvent("pointerdown", {button: 0, pointerId: 1, isPrimary: true}));
    document.querySelector("#fixToggle").click();
  });
  assert.deepEqual((await read(page)).events, []);
  await page.click("#fixToggle");
  await page.evaluate(() => { meshFix(0, "ready"); document.querySelector("#reason0").value = "2"; });
  const point = await page.center("#sos");
  const tokens = [];
  for (const slide of [true, false]) {
    await page.touch("touchStart", point);
    const {token} = await read(page);
    tokens.push(token);
    if (slide) await page.touch("touchMove", {...point, x: 5});
    await page.touch(slide ? "touchEnd" : "touchCancel");
    await until(page, () => trace.abandoned === trace.token);
    await ready(page);
    assert.equal(await page.evaluate(() => document.querySelector("#fixStatus").dataset.status), "ready");
  }
  await page.click("#alternative");
  await page.click("#orbitCancel");
  assert.deepEqual((await read(page)).events, ["prepare", "begin", "abandon", "begin", "abandon"]);
  await page.evaluate(() => { trace.raw = JSON.stringify(trace.point); });
  await send(page);
  assert.equal(new Set([...tokens, (await read(page)).token]).size, 3);
  assert.deepEqual(await page.evaluate(() => [snapshot().reason, snapshot().hadFix, SosFix.lastOutcome()]),
    [2, true, "included"]);
});

test("Pregătirea expirată în timpul apăsării nu anulează noul gest", async t => {
  const page = await open(t);
  await page.click("#fixToggle");
  await page.touch("touchStart", await page.center("#sos"));
  await page.evaluate(() => {
    const now = performance.now.bind(performance);
    performance.now = () => now() + 120000;
    meshFix(0, "expired");
  });
  await until(page, () => !!trace.activity.length);
  await page.touch("touchEnd");
  assert.deepEqual((await read(page)).events, ["prepare", "begin", "take", "on", "follow"]);
  assert.match(await status(page), /Caut locația/);
});

test("Salvarea nereușită a SOS-ului eliberează butoanele și închide mandatul", async t => {
  const page = await open(t);
  await page.evaluate(() => {
    const write = Storage.prototype.setItem;
    Storage.prototype.setItem = function(key, value) {
      if (key === "voost.local.1") {
        Storage.prototype.setItem = write;
        throw Error();
      }
      return write.call(this, key, value);
    };
  });
  await page.click("#alternative");
  await page.click("#orbitSubmit");
  await until(page, () => !!document.querySelector("#error").innerText);
  await ready(page);
  const old = await read(page);
  assert.deepEqual(old.events, ["begin", "take", "cancel"]);
  assert.deepEqual(await page.evaluate(() => [SosFix.lastOutcome(), document.querySelector("#fixToggle").disabled,
    document.querySelector("#sos").disabled]), [null, false, false]);
  await send(page);
  await page.evaluate(token => {
    meshSosFix(0, token, "ready");
    meshSosFix(1, trace.token, "ready");
    meshSosFix(0, String(trace.token), "ready");
    meshSosFix(0, trace.token, ["ready"]);
  }, old.token);
  assert.notEqual((await read(page)).token, old.token);
  assert.equal((await read(page)).events.includes("late"), false);
});

for (const stage of ["begin", "take", "follow", "late"]) test("Excepție nativă la " + stage + " fără blocarea SOS", async t => {
  const page = await open(t);
  await page.evaluate(stage => { trace.fail = stage; }, stage);
  const base = await send(page);
  await ready(page);
  const desk = new Mesh.Desk(codes);
  assert.ok(await desk.receive(0, base));
  assert.equal(desk.state[0].geo, null);
  assert.match(await status(page), /indisponibilă/);
  assert.equal(await phase(page), "Aștept confirmarea");
  assert.equal(await page.evaluate(() => document.querySelector("#fixStop").hidden), true);
});

async function received(t) {
  const page = await open(t);
  const base = await send(page);
  const desk = new Mesh.Desk(codes);
  await deliver(page, await desk.receive(0, base));
  return {page, base, desk};
}

test("O completare poate fi repetată după pierderea răspunsului, până la termenul monoton", async t => {
  const {page, base, desk} = await received(t);
  await ready(page);
  await until(page, () => trace.frames.length > 1);
  const supplement = (await read(page)).frames.at(-1)[2];
  assert.notEqual(supplement, base);
  const lost = await desk.receive(0, supplement);
  await page.evaluate(() => { tick(); tick(); });
  const {frames} = await read(page);
  assert.deepEqual(frames.map(f => f[2]), [base, supplement, base, supplement]);
  assert.ok(await desk.receive(0, frames.at(-1)[2]));
  assert.equal(desk.state.length, 1);
  assert.equal(desk.state[0].lateGeo.lat, sample.lat);
  await page.evaluate(() => {
    const now = performance.now();
    performance.now = () => now + 30000;
    tick(); tick(); notify("ready");
  });
  assert.deepEqual((await read(page)).frames.slice(-2).map(f => f[2]), [base, base]);
  assert.match(await status(page), /Timp expirat.*neconfirmată/);
  assert.equal(await phase(page), "Alertă primită");
  await deliver(page, lost);
  assert.equal(await receipt(page), "Locație confirmată");
  assert.equal(await status(page), "Dispeceratul a primit punctul după SOS.");
  assert.equal(await phase(page), "Alertă primită");
});

test("La expirarea nativă după preluare se închide BLE chiar fără următorul tick", async t => {
  const {page, base, desk} = await received(t);
  desk.take(desk.state[0].id, 0);
  await deliver(page, await desk.receive(0, base));
  await page.evaluate(() => { notify("expired"); notify("ready"); });
  assert.deepEqual((await read(page)).activity.at(-1), [0, false, 0]);
  assert.match(await status(page), /Timp expirat.*Nicio poziție confirmată/);
  assert.equal(await phase(page), "Alertă preluată");
});

test("Redeschiderea și reluarea folosesc doar SOS-ul inițial", async t => {
  const {page, base} = await received(t);
  await ready(page);
  await until(page, () => snapshot().lateGeoReady != null);
  await page.reload();
  await connect(page);
  await page.evaluate(() => { tick(); tick(); });
  assert.match(await status(page), /încheiată.*neconfirmată/);
  await page.click("[data-stop]");
  await page.click("[data-resume]");
  await connect(page);
  await page.evaluate(() => {
    notify("ready");
    tick(); tick();
    document.querySelector("#origin").value = "https://statie.invalid";
    document.querySelector("#saveRoute").click();
  });
  const {events, frames, routes} = await read(page);
  assert.deepEqual(events, ["on", "off", "on"]);
  assert.ok(frames.length >= 5 && frames.every(f => f[2] === base));
  assert.deepEqual(routes, [""]);
});

test("La comutare se închide pregătirea și gestul nu traversează schimbarea de traseu", async t => {
  const page = await open(t);
  await page.click("#fixToggle");
  await page.touch("touchStart", await page.center("#sos"));
  await page.evaluate(() => {
    document.querySelector("#origin").value = "https://statie.invalid";
    document.querySelector("#saveRoute").click();
    meshFix(0, "ready");
    notify("ready");
  });
  await page.touch("touchEnd");
  assert.deepEqual((await read(page)).events, ["prepare", "begin", "abandon", "cancel"]);
  assert.equal(await page.evaluate(() => document.querySelector("#sos").disabled), true);
  await page.evaluate(() => meshNetwork("configured"));
  assert.equal(await page.evaluate(() => document.querySelectorAll("#fixToggle,[data-sos-fix]").length), 0);
  await send(page);
  const {events} = await read(page);
  assert.deepEqual(events, ["prepare", "begin", "abandon", "cancel", "on"]);
  assert.equal((await state(page)).place, 0);
});

for (const role of ["sim", "combined"]) test("Puntea completă rămâne inactivă în " + role, async t => {
  const page = await open(t, {role, codes});
  await page.click("[data-orbit='1']");
  await page.click("#alternative");
  await page.click("#orbitSubmit");
  await until(page, () => !!document.querySelector("#orbitRoute"));
  assert.equal(await page.evaluate(() => document.querySelectorAll("#fixToggle,[data-sos-fix]").length), 0);
  assert.deepEqual((await read(page)).events, []);
});

// Pause one real Web Crypto operation after Mesh has opened its window.
// Resume the same Promise after an independent UI or bridge notification.
function pauseEncryption(method) {
  const encrypt = crypto.subtle.encrypt.bind(crypto.subtle);
  crypto.subtle.encrypt = async (...args) => {
    crypto.subtle.encrypt = encrypt;
    await new Promise(resolve => { window.release = resolve; });
    return encrypt(...args);
  };
  const original = Mesh.Phone.prototype[method];
  Mesh.Phone.prototype[method] = async function(...args) {
    try { return await original.apply(this, args); }
    finally { trace.settled = true; }
  };
}

test("În timpul salvării inițiale, schimbarea rutei e blocată și ieșirea din prim-plan lasă numai SOS", async t => {
  const page = await open(t);
  await page.evaluate(pauseEncryption, "sendGeo");
  await page.click("#alternative");
  await page.click("#orbitSubmit");
  await until(page, () => !!window.release);
  await page.evaluate(() => {
    document.getElementById("origin").value = "https://statie.invalid";
    document.getElementById("saveRoute").click();
    window.dispatchEvent(new Event("pagehide"));
    notify("ready");
    release();
  });
  await until(page, () => !!trace.activity.length);
  await connect(page);
  const {events, frames, routes} = await read(page);
  assert.deepEqual(events, ["begin", "take", "cancel", "on"]);
  assert.deepEqual(routes, [""]);
  assert.equal(frames[0][2], (await state(page)).packet);
  assert.match(await status(page), /oprită/);
});

for (const interruption of ["idle", "expired", "hidden", "pagehide", "native", "stop", "resume", "new", "reset"]) {
  test("Întrerupere în timpul criptării punctului ulterior · " + interruption, async t => {
    const {page, base, desk} = await received(t);
    if (interruption === "new") {
      desk.take(desk.state[0].id, 0);
      await deliver(page, await desk.receive(0, base));
    }
    await page.evaluate(pauseEncryption, "addLateGeo");
    await ready(page);
    await until(page, () => !!window.release);
    if (interruption === "reset") await page.reset(true);
    else if (interruption === "new") await page.click("#nextTrial");
    else if (interruption === "stop") await page.click("#fixStop");
    else if (interruption === "resume") {
      await page.click("[data-stop]");
      await page.click("[data-resume]");
      await connect(page);
    } else await page.evaluate(mode => {
      if (mode === "native") trace.active = false;
      else if (mode === "pagehide") window.dispatchEvent(new Event("pagehide"));
      else if (mode === "hidden") {
        Object.defineProperty(document, "hidden", {value: true, configurable: true});
        document.dispatchEvent(new Event("visibilitychange"));
        delete document.hidden;
        document.dispatchEvent(new Event("visibilitychange"));
      } else notify(mode);
    }, interruption);
    await page.evaluate(() => release());
    await until(page, () => trace.settled);
    await page.evaluate(() => { trace.active = true; meshSosFix(0, trace.token, "ready"); tick(); tick(); });
    const {frames, events} = await read(page);
    assert.ok(frames.every(f => f[2] === base));
    assert.equal(events.filter(x => x === "late").length, 1);
    assert.ok(events.includes("cancel"));
    if (interruption === "reset") assert.equal(await page.evaluate(() => !!document.querySelector("[data-role=phone]")), true);
    else if (interruption === "new") assert.equal(await phase(page), "Ai nevoie de ajutor?");
    else {
      assert.equal(await phase(page), "Alertă primită");
      assert.equal(await page.evaluate(() => document.getElementById("fixStop").hidden), true);
      assert.equal((await state(page)).lateGeoConfirmed, undefined);
      if (interruption !== "native") assert.equal((await state(page)).lateGeoReady, undefined);
    }
  });
}

test("Un refuz nativ oprește repetarea chiar înainte de o nouă emisie", async t => {
  const {page, base} = await received(t);
  await ready(page);
  await until(page, () => trace.frames.length > 1);
  await page.evaluate(() => {
    tick();
    trace.active = false;
    tick();
    trace.active = true;
    tick(); tick();
  });
  const {frames} = await read(page);
  assert.equal(frames.filter(f => f[2] !== base).length, 1);
  assert.equal(frames.at(-1)[2], base);
  assert.match(await status(page), /încheiată.*neconfirmată/);
});

test("Date ulterioare invalide sau stocare plină, fără a doua citire", async t => {
  for (const fail of ["invalid", "save"]) {
    const {page, base} = await received(t);
    await page.evaluate(fail => {
      if (fail === "invalid") trace.late = JSON.stringify({...trace.point, extra: true});
      else {
        const save = Storage.prototype.setItem;
        Storage.prototype.setItem = function(k, v) {
          if (k === "voost.local.1") throw Error();
          save.call(this, k, v);
        };
      }
      notify("ready"); notify("ready");
    }, fail);
    await until(page, () => trace.events.includes("cancel"));
    await page.evaluate(() => { notify("ready"); tick(); });
    assert.match(await status(page), /indisponibilă/);
    const {events, frames} = await read(page);
    assert.ok(frames.every(f => f[2] === base));
    assert.equal(events.filter(x => x === "late").length, 1);
    assert.equal((await state(page)).lateGeoReady, undefined);
  }
});

for (const [width, height] of [[320, 480], [320, 568], [360, 640], [412, 892], [568, 320]]) {
  test("Ținte stabile și acord lizibil la " + width + " × " + height, async t => {
    const page = await open(t, 0, width, height);
    const targets = () => page.evaluate(() => {
      if (document.documentElement.scrollWidth > innerWidth) throw Error("Derulare laterală");
      return ["sos", "fixPrivacy", "fixToggle", "fixChoice", "alternative"].map(id => {
        const element = document.getElementById(id);
        const box = element.getBoundingClientRect();
        if (box.left < 0 || box.top < 0 || box.right > innerWidth || box.bottom > innerHeight ||
            box.height < 44 || element.scrollWidth > element.clientWidth + 1 ||
            !element.contains(document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2)))
          throw Error("Țintă inaccesibilă " + id + " " + JSON.stringify(box));
        return [box.x, box.y, box.width, box.height];
      });
    });
    const start = await targets();
    assert.match(await page.evaluate(() => document.querySelector("#fixPrivacy").innerText), /un punct real.*30 s.*fundal.*dispecerat/);
    await page.touch("touchStart", {x: start[2][0] + 20, y: start[2][1] + 20});
    await page.touch("touchEnd");
    await until(page, () => trace.events.includes("prepare"));
    for (const state of ["preparing", "ready", "denied"]) {
      await page.evaluate(state => meshFix(0, state), state);
      assert.deepEqual(await targets(), start);
    }
    assert.equal(await page.evaluate(() => document.querySelectorAll("[data-sos-fix]").length), 0);
    await page.click("#fixChoice");
    await page.click("#fixToggle");
    await page.click("#alternative");
    const buttons = () => page.evaluate(() => ["orbitSubmit", "orbitCancel"].map(id => {
      const box = document.getElementById(id).getBoundingClientRect();
      if (box.top < 0 || box.bottom > innerHeight) throw Error("Dialog în afara ecranului");
      return [box.x, box.y, box.width, box.height];
    }));
    const first = await buttons();
    for (const state of ["ready", "preparing", "expired"]) {
      await page.evaluate(state => meshFix(0, state), state);
      assert.deepEqual(await buttons(), first);
    }
    assert.equal(await page.evaluate(() => document.activeElement.id), "orbitCancel");
  });
}

test("Un răspuns sincron la follow și confirmarea primirii declanșează o singură completare", async t => {
  const page = await open(t);
  await page.evaluate(() => { trace.immediate = "ready"; });
  const base = await send(page);
  await until(page, () => snapshot().lateGeoReady != null);
  const desk = new Mesh.Desk(codes);
  const answer = await desk.receive(0, base);
  assert.ok((await read(page)).frames.every(f => f[2] === base));
  await page.evaluate(async data => Promise.all([0, 1, 2].map(() => meshFrame(0, 0, data, "ble"))), answer);
  assert.equal(await phase(page), "Alertă primită");
  const frames = (await read(page)).frames.filter(f => f[2] !== base);
  assert.equal(frames.length, 1);
  await deliver(page, await desk.receive(0, frames[0][2]));
  assert.equal(await receipt(page), "Locație confirmată");
  assert.equal(await phase(page), "Alertă primită");
  assert.equal(await page.evaluate(() => document.querySelectorAll("#orbitRoute .confirmed").length), 1);
});

test("Ieșirea din prim-plan abandonează apăsarea. Gesturile simulate nu deschid dialogul de acord.", async t => {
  const page = await open(t);
  await page.evaluate(() => {
    document.getElementById("sos").click();
    document.getElementById("alternative").click();
  });
  assert.equal(await page.evaluate(() => document.querySelector("#orbitSheet").open), false);
  await page.touch("touchStart", await page.center("#sos"));
  await page.evaluate(() => {
    Object.defineProperty(document, "hidden", {value: true, configurable: true});
    document.dispatchEvent(new Event("visibilitychange"));
    delete document.hidden;
    document.dispatchEvent(new Event("visibilitychange"));
    notify("ready");
  });
  await page.touch("touchEnd");
  await pause(2100);
  assert.deepEqual((await read(page)).events, ["begin", "cancel"]);
  assert.equal(await phase(page), "Ai nevoie de ajutor?");
  await page.click("#alternative");
  await page.evaluate(() => document.querySelector("#orbitSubmit").click());
  assert.equal(await page.evaluate(() => document.querySelector("#orbitSheet").open), true);
  assert.deepEqual((await read(page)).events, ["begin", "cancel"]);
});
