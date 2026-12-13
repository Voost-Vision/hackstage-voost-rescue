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
const journal = page => page.evaluate(() => JSON.parse(sessionStorage.getItem("voost.trial-log.1") ?? "[]"));
const phase = page => page.evaluate(() => document.getElementById("orbitTitle").innerText);
async function openJournal(page) {
  await page.click("#trialLog summary");
  await until(page, () => !!document.querySelector("#trialLog article"));
  return page.evaluate(() => document.querySelector("#trialLog article").innerText);
}

async function checkCard(page, stage = "none") {
  const view = await page.evaluate(() => {
    const card = document.querySelector(".orbit-view");
    const control = card.querySelector("#fixStop");
    const log = document.querySelector("#trialLog details");
    const info = card.querySelector("#lateStatus");
    return [control.hidden ? "" : control.innerText, info.hidden ? "" : info.innerText,
      !!card.querySelector("#fixReceipt,.fix-receipt"), log.open];
  });
  const expected = {
    none: ["", ""], search: ["Oprește localizarea", ""],
    prepared: ["Oprește trimiterea poziției", "Poziție pregătită. Încercăm să trimitem doar acest punct până la 2 minute de la SOS."],
    confirmed: ["", "Dispeceratul a confirmat primirea poziției."],
    stopped: ["", "Trimiterea poziției s-a oprit. Primirea ei rămâne neconfirmată."]
  };
  assert.deepEqual(view, [...expected[stage], false, false]);
}

const connect = page => page.evaluate(() => meshLink(1 << trace.role, 0, "ready"));
const deliver = (page, reply) => page.evaluate(data => meshFrame(trace.role, trace.role, data, "ble"), reply);
const ready = page => page.evaluate(() => { notify("ready"); notify("ready"); });

async function send(page) {
  await page.enter("#sos");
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
    await checkCard(phone, "search");
    replies.push(await forward(desk, slot, base[slot]));
  }
  assert.deepEqual(await desk.evaluate(() => Array.from(document.querySelectorAll(".location-text"), el => el.innerText)), ["", ""]);
  await deliver(other, replies[1 - chosen]);
  await other.evaluate(() => notify("denied"));
  await checkCard(other);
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
  const active = [[chosen, true, sent + 120000]];
  if (!chosen) active.push([chosen, true, sent + 30000]);
  assert.deepEqual((await read(selected)).activity, active);
  if (!chosen) {
    await selected.evaluate(() => tick());
    assert.equal((await read(selected)).activity.length, 2);
    await ready(selected);
    await until(selected, () => trace.frames.some(([, , p]) => p !== snapshot().packet));
    assert.deepEqual((await read(selected)).activity, [...active, [chosen, true, sent + 120000]]);
  }
  const supplements = async () => (await read(selected)).frames.map(f => f[2]).filter(p => p !== base[chosen]);
  const frames = await supplements();
  assert.equal(frames.length, 1);
  await checkCard(selected, "prepared");
  assert.equal((await state(selected)).lateGeoConfirmed, undefined);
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
  await checkCard(other);
  await deliver(selected, proof);
  assert.equal(await phase(selected), "Alertă preluată");
  assert.ok((await state(selected)).lateGeoConfirmed);
  await checkCard(selected, "confirmed");
  assert.deepEqual((await read(selected)).activity.at(-1), [chosen, false, 0]);
  await selected.evaluate(() => { notify("ready"); tick(); });
  assert.equal((await read(selected)).events.filter(x => x === "late").length, 1);
  assert.deepEqual(await supplements(), frames);
  const contents = await selected.evaluate(() => JSON.stringify([localStorage, sessionStorage, document.body.innerHTML]));
  for (const value of [sample.lat, sample.lon, frames[0]]) assert.ok(!contents.includes(value));
  await selected.reload();
  assert.equal(await phase(selected), "Alertă preluată");
  assert.ok((await state(selected)).lateGeoConfirmed);
  await checkCard(selected, "confirmed");
  assert.deepEqual((await read(selected)).events, []);
  const log = await openJournal(selected);
  assert.match(log, /La trimiterea inițială · telefonul căuta încă poziția/);
  assert.match(log, /Poziție după SOS · pregătită pe telefon/);
  assert.match(log, /Poziție după SOS · confirmată de dispecerat/);
  assert.doesNotMatch(log, /44\.43565|26\.10255|SOS fără locație|Localizare după SOS/);
  assert.match(await openJournal(other), /Localizare după SOS · permisiune refuzată/);
  await selected.click("#trialLog summary");
  await selected.click("#nextTrial");
  assert.deepEqual(await selected.evaluate(() => {
    notify("ready");
    return [document.querySelector("#sos").dataset.sosFix, document.querySelector("#sos strong").innerText,
      SosFix.lastOutcome(), trace.events.filter(x => x === "late").length];
  }), ["1", "SOS", null, 0]);
});

for (const chosen of [0, 1]) test("Rezultatul localizării după preluarea exclusivă pe " + "AB"[chosen], async t => {
  const phones = await Promise.all([open(t, 0, 320, 640), open(t, 1, 320, 640)]);
  const selected = phones[chosen], other = phones[1 - chosen];
  const desk = new Mesh.Desk(codes);
  const packets = await Promise.all(phones.map(send));
  for (const [slot, phone] of phones.entries()) {
    await deliver(phone, await desk.receive(slot, packets[slot]));
    await phone.evaluate(() => meshLink(0, 0, "dial"));
    await phone.evaluate(() => {
      meshSosFix(1 - trace.role, trace.token, "denied");
      meshSosFix(trace.role, trace.token + 1, "unavailable");
      notify("preparing");
    });
    assert.equal((await journal(phone))[0].searchEnd, undefined);
  }
  assert.ok(desk.take(desk.state[chosen].id, chosen));
  await Promise.all(phones.map(connect));
  const reply = await desk.receive(chosen, packets[chosen]);
  await deliver(other, reply);
  await deliver(selected, reply);
  const reported = chosen ? "unavailable" : "denied";
  await selected.evaluate(reason => { notify(reason); notify("expired"); notify("ready"); }, reported);
  if (chosen) await other.click("#fixStop");
  else await other.evaluate(() => {
    const now = performance.now();
    performance.now = () => now + 30000;
    Date.now = () => snapshot().sent + 30000;
    tick();
  });
  assert.deepEqual(desk.state.map(item => item.taken !== null), [chosen === 0, chosen === 1]);
  for (const [slot, phone] of phones.entries()) {
    const taken = slot === chosen;
    const reason = taken ? reported : chosen ? "cancelled" : "expired";
    const label = {denied: "permisiune refuzată", unavailable: "poziție indisponibilă",
      expired: "timpul de căutare a expirat", cancelled: "căutare oprită"}[reason];
    await checkCard(phone);
    const rows = await journal(phone);
    assert.equal(rows.length, 1);
    const [row] = rows;
    assert.equal(row.fixOutcome, "preparing");
    assert.equal(row.searchEnd[0], reason);
    assert.ok(row.searchEnd[1] >= (row.taken ?? row.received));
    assert.equal(row.taken !== null, taken);
    assert.equal(row.lateGeoReady, undefined);
    assert.deepEqual(Object.keys(row).sort(), ["events", "fixOutcome", "lateReceipt", "lateTake", "n", "received",
      "searchEnd", "sent", "stopCount", "taken", "trimmed", "until"]);
    assert.deepEqual(await phone.evaluate(() => [
      Object.keys(sessionStorage), Object.keys(localStorage), /searchEnd|fixOutcome/.test(JSON.stringify(localStorage))
    ]), [["voost.trial-log.1"], ["voost.local.1"], false]);
    await phone.reload();
    assert.deepEqual(await journal(phone), rows);
    assert.equal(await phase(phone), taken ? "Alertă preluată" : "Alertă primită");
    const text = await openJournal(phone);
    assert.match(text, /La trimiterea inițială · telefonul căuta încă poziția/);
    assert.ok(text.includes("Localizare după SOS · " + label + " · "));
    assert.equal(text.match(/Localizare după SOS/g).length, 1);
    assert.equal(text.includes("Preluare confirmată"), taken);
    if (taken) assert.ok(text.indexOf("Preluare confirmată") < text.indexOf("Localizare după SOS"));
    assert.doesNotMatch(text, /SOS fără locație|Poziție după SOS/);
    assert.equal(await phone.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
  }
});

test("O eroare a jurnalului la oprirea localizării permite oprirea, reluarea și preluarea SOS", async t => {
  const page = await open(t);
  await page.evaluate(() => {
    const subscribe = SosFix.onSearchEnd;
    SosFix.onSearchEnd = () => subscribe(() => {
      trace.events.push("journal-error");
      throw Error("Jurnal defect");
    });
  });
  const base = await send(page);
  const desk = new Mesh.Desk(codes);
  await deliver(page, await desk.receive(0, base));
  await page.click("[data-stop]");
  assert.deepEqual((await read(page)).events.slice(-3), ["cancel", "journal-error", "off"]);
  assert.equal((await state(page)).until, null);
  await page.click("[data-resume]");
  await connect(page);
  await ready(page);
  assert.ok((await read(page)).frames.every(([, , packet]) => packet === base));
  assert.ok(desk.take(desk.state[0].id, 0));
  await deliver(page, await desk.receive(0, base));
  assert.equal(await phase(page), "Alertă preluată");
  assert.equal(desk.state.length, 1);
  await checkCard(page);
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
  await checkCard(page);
  assert.equal(await page.evaluate(() => SosFix.lastOutcome()), "included");
  const desk = new Mesh.Desk(codes);
  assert.ok(await desk.receive(1, frames[0][2]));
  assert.equal(desk.state[0].geo.lat, sample.lat);
  assert.equal((await state(page)).geo, null);
  assert.equal((await journal(page))[0].searchEnd, undefined);
});

test("Un singur buton SOS. Enter deschide confirmarea, Renunță nu cere poziția.", async t => {
  const page = await open(t);
  assert.deepEqual(await page.evaluate(() => {
    const card = document.querySelector(".orbit-view");
    const button = card.querySelector("#sos");
    return [Array.from(card.querySelectorAll("button")).filter(b => b.offsetHeight).map(b => b.id),
      button.querySelector("strong").innerText, button.getAttribute("aria-haspopup"), button.getAttribute("aria-controls"),
      card.querySelectorAll("#alternative,#fixMode,#fixToggle,#fixChoice,#fixStatus,#fixPrivacy,.share-fix").length,
      /locați|localiz|poziți/i.test(card.textContent)];
  }), [["sos"], "SOS", "dialog", "orbitSheet", 0, false]);
  await page.enter("#sos");
  assert.deepEqual(await page.evaluate(() => {
    document.querySelector("#orbitSubmit").click();
    return [document.querySelector("#orbitSubmit").innerText, document.activeElement.id,
      document.querySelectorAll('[data-sos-fix="1"]').length, document.querySelector("#orbitSheet").open, trace.events];
  }), ["Trimite SOS", "orbitCancel", 2, true, []]);
  await page.enter("#orbitCancel");
  assert.equal(await page.evaluate(() => document.activeElement.id), "sos");
  assert.deepEqual((await read(page)).events, []);
  await page.enter("#sos");
  await page.enter("#orbitSubmit");
  await until(page, () => !!trace.activity.length);
  assert.deepEqual((await read(page)).events, ["begin", "take", "on", "follow"]);
  await page.evaluate(() => notify("denied"));
  await checkCard(page);
  assert.equal(await phase(page), "Aștept confirmarea");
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
  await checkCard(page, "search");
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
  await checkCard(page, "stopped");
  assert.equal(await phase(page), "Alertă primită");
  const [row] = await journal(page);
  assert.ok(row.lateGeoReady);
  assert.equal(row.lateGeoConfirmed, null);
  assert.equal(row.searchEnd, undefined);
});

test("Alunecarea și anularea opresc localizarea. Doar gestul nou consumă punctul.", async t => {
  const page = await open(t);
  await page.evaluate(() => {
    const button = document.querySelector("#sos");
    button.dispatchEvent(new PointerEvent("pointerdown", {button: 0, pointerId: 1, isPrimary: true}));
  });
  assert.deepEqual((await read(page)).events, []);
  await page.evaluate(() => { document.querySelector("#reason0").value = "2"; });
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
    assert.equal(await page.evaluate(() => document.querySelector("#orbitSheet").open), false);
  }
  await page.enter("#sos");
  await page.click("#orbitCancel");
  assert.deepEqual((await read(page)).events, ["begin", "abandon", "begin", "abandon"]);
  await page.evaluate(() => { trace.raw = JSON.stringify(trace.point); });
  await send(page);
  assert.equal(new Set([...tokens, (await read(page)).token]).size, 3);
  assert.deepEqual(await page.evaluate(() => [snapshot().reason, snapshot().hadFix, SosFix.lastOutcome()]),
    [2, true, "included"]);
});

test("O atingere scurtă abandonează gestul. Chiar la refuz din gest, SOS pornește după 2 s.", async t => {
  const page = await open(t);
  await page.click("#sos");
  await until(page, () => !!trace.abandoned);
  assert.equal(await page.evaluate(() => document.querySelector("#orbitSheet").open), false);
  await page.touch("touchStart", await page.center("#sos"));
  await page.evaluate(() => notify("denied"));
  await until(page, () => !!trace.activity.length);
  await page.touch("touchEnd");
  assert.deepEqual((await read(page)).events, ["begin", "abandon", "begin", "cancel", "on"]);
  assert.equal(await page.evaluate(() => SosFix.lastOutcome()), "denied");
  const [row] = await journal(page);
  assert.equal(row.fixOutcome, "denied");
  assert.equal(row.searchEnd, undefined);
  await checkCard(page);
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
  await page.enter("#sos");
  await page.click("#orbitSubmit");
  await until(page, () => !!document.querySelector("#error").innerText);
  await ready(page);
  const old = await read(page);
  assert.deepEqual(old.events, ["begin", "take", "cancel"]);
  assert.deepEqual(await journal(page), []);
  assert.deepEqual(await page.evaluate(() => [SosFix.lastOutcome(), document.querySelector("#orbitSubmit").disabled,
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
  await checkCard(page);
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
    performance.now = () => now + 120000;
    tick(); tick(); notify("ready");
  });
  assert.deepEqual((await read(page)).frames.slice(-2).map(f => f[2]), [base, base]);
  await checkCard(page, "stopped");
  assert.equal(await phase(page), "Alertă primită");
  await deliver(page, lost);
  assert.ok((await state(page)).lateGeoConfirmed);
  const [row] = await journal(page);
  assert.ok(row.lateGeoConfirmed);
  assert.equal(row.searchEnd, undefined);
  await checkCard(page, "confirmed");
  assert.equal(await phase(page), "Alertă primită");
});

test("La expirarea nativă după preluare se închide BLE chiar fără următorul tick", async t => {
  const {page, base, desk} = await received(t);
  desk.take(desk.state[0].id, 0);
  await deliver(page, await desk.receive(0, base));
  await page.evaluate(() => { notify("expired"); notify("ready"); });
  assert.deepEqual((await read(page)).activity.at(-1), [0, false, 0]);
  await checkCard(page);
  assert.equal(await phase(page), "Alertă preluată");
  assert.equal((await journal(page))[0].searchEnd[0], "expired");
});

test("Redeschiderea și reluarea folosesc doar SOS-ul inițial", async t => {
  const {page, base} = await received(t);
  await ready(page);
  await until(page, () => snapshot().lateGeoReady != null);
  await page.reload();
  await connect(page);
  await page.evaluate(() => { tick(); tick(); });
  await checkCard(page, "stopped");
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

test("La trecerea pe IP, gestul în curs se oprește definitiv", async t => {
  const page = await open(t);
  await page.touch("touchStart", await page.center("#sos"));
  await page.evaluate(() => {
    document.querySelector("#origin").value = "https://statie.invalid";
    document.querySelector("#saveRoute").click();
    meshFix(0, "ready");
    notify("ready");
  });
  await page.touch("touchEnd");
  assert.deepEqual((await read(page)).events, ["begin", "abandon"]);
  assert.equal(await page.evaluate(() => document.querySelector("#sos").disabled), true);
  await page.evaluate(() => meshNetwork("configured"));
  assert.equal(await page.evaluate(() => document.querySelectorAll("#fixToggle,[data-sos-fix]").length), 0);
  await send(page);
  const {events} = await read(page);
  assert.deepEqual(events, ["begin", "abandon", "on"]);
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
  await page.enter("#sos");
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
  const [row] = await journal(page);
  assert.equal(row.fixOutcome, "preparing");
  assert.equal(row.searchEnd[0], "cancelled");
  await checkCard(page);
});

test("La salvarea inițială, numai indisponibilitatea anunțată de Android este etichetată astfel", async t => {
  for (const reported of [false, true]) {
    const page = await open(t);
    await page.evaluate(pauseEncryption, "sendGeo");
    await page.enter("#sos");
    await page.enter("#orbitSubmit");
    await until(page, () => !!window.release);
    await page.evaluate(reported => {
      if (reported) notify("unavailable");
      else SosFix.stop("unavailable");
    }, reported);
    assert.deepEqual(await journal(page), []);
    await page.evaluate(() => release());
    await until(page, () => !!trace.activity.length);
    const [row] = await journal(page);
    assert.equal(row.fixOutcome, "preparing");
    assert.equal(row.searchEnd[0], reported ? "unavailable" : "cancelled");
    await checkCard(page);
  }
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
    if (interruption === "reset") {
      assert.equal(await page.evaluate(() => !!document.querySelector("[data-role=phone]")), true);
      assert.deepEqual(await journal(page), []);
    } else if (interruption === "new") {
      assert.equal(await phase(page), "Ai nevoie de ajutor?");
      const [row] = await journal(page);
      assert.ok(row.taken);
      assert.equal(row.searchEnd[0], "cancelled");
    } else {
      assert.equal(await phase(page), "Alertă primită");
      assert.equal(await page.evaluate(() => document.getElementById("fixStop").hidden), true);
      assert.equal((await state(page)).lateGeoConfirmed, undefined);
      if (interruption !== "native") {
        assert.equal((await state(page)).lateGeoReady, undefined);
        assert.equal((await journal(page))[0].searchEnd[0], interruption === "expired" ? "expired" : "cancelled");
      }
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
  await checkCard(page, "stopped");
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
    await checkCard(page);
    const {events, frames} = await read(page);
    assert.ok(frames.every(f => f[2] === base));
    assert.equal(events.filter(x => x === "late").length, 1);
    assert.equal((await state(page)).lateGeoReady, undefined);
    const text = await openJournal(page);
    assert.match(text, /Localizare după SOS · căutare oprită/);
    assert.doesNotMatch(text, /permisiune refuzată|poziție indisponibilă/);
  }
});

for (const [width, height] of [[320, 480], [320, 568], [360, 640], [412, 892], [480, 320], [568, 320]]) {
  test("SOS, motiv, dialog și oprirea localizării la " + width + " × " + height, async t => {
    const page = await open(t, 0, width, height);
    const targets = (...ids) => page.evaluate(ids => {
      if (document.documentElement.scrollWidth > innerWidth) throw Error("Derulare laterală");
      return ids.map(id => {
        const element = document.getElementById(id);
        const box = element.getBoundingClientRect();
        if (box.left < 0 || box.top < 0 || box.right > innerWidth || box.bottom > innerHeight ||
            box.height < (id === "sos" ? 120 : 44) || element.scrollWidth > element.clientWidth + 1 ||
            !element.contains(document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2)))
          throw Error("Țintă inaccesibilă " + id + " " + JSON.stringify(box));
        return [box.x, box.y, box.width, box.height];
      });
    }, ids);
    const initial = await targets("sos", "reason0");
    assert.equal(await page.evaluate(() => document.getElementById("orbitHold").innerText), "Ține apăsat 2 s");
    await page.enter("#sos");
    const buttons = await targets("orbitSubmit", "orbitCancel");
    assert.equal(await page.evaluate(() => document.activeElement.id), "orbitCancel");
    await page.enter("#orbitCancel");
    assert.deepEqual(await targets("sos", "reason0"), initial);
    await page.enter("#sos");
    assert.deepEqual(await targets("orbitSubmit", "orbitCancel"), buttons);
    await page.enter("#orbitSubmit");
    await until(page, () => !!trace.activity.length);
    await targets("fixStop");
    await ready(page);
    await until(page, () => snapshot().lateGeoReady != null);
    await checkCard(page, "prepared");
    await targets("fixStop");
    await page.click("#fixStop");
    await page.evaluate(() => { notify("ready"); tick(); });
    await checkCard(page, "stopped");
    assert.deepEqual((await read(page)).events, ["begin", "take", "on", "follow", "late", "cancel"]);
    assert.equal(await phase(page), "Aștept confirmarea");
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
  assert.ok((await state(page)).lateGeoConfirmed);
  assert.equal(await phase(page), "Alertă primită");
  assert.equal(await page.evaluate(() => document.querySelectorAll("#orbitRoute .confirmed").length), 1);
});

test("Ieșirea din prim-plan abandonează apăsarea. Gesturile simulate nu deschid dialogul de confirmare.", async t => {
  const page = await open(t);
  await page.evaluate(() => {
    document.getElementById("sos").click();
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
  await page.enter("#sos");
  await page.evaluate(() => document.querySelector("#orbitSubmit").click());
  assert.equal(await page.evaluate(() => document.querySelector("#orbitSheet").open), true);
  assert.deepEqual((await read(page)).events, ["begin", "cancel"]);
});
