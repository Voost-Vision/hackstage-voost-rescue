import assert from "node:assert/strict";
import test from "node:test";
import { setTimeout as wait } from "node:timers/promises";
import { openSimulator } from "../../../tests/ui/chrome.mjs";
import "../../../web/mesh.js";

const origin = "http://127.0.0.1:" + Number(process.argv[2]);
const viewport = { width: 1280, height: 900, mobile: false };
const count = 1000;
const point = { lat: 44.123456, lon: 26.123456, accuracy: 9.9, ageMs: 3400 };

// Cod injectat numai în profilurile temporare. Simulăm puntea WebKit și
// câte o promisiune care ignoră anularea, inclusiv după primirea antetelor.
function simulate(codes, point, count) {
  const probe = window.probe = { count, frames: [], fault: "", blocked: 0, aborted: 0, takes: 0 };
  document.addEventListener("DOMContentLoaded", () => {
    document.querySelector(".labels b, .exercise").textContent = "Simulare";
  });
  if (codes) {
    window.webkit = { messageHandlers: { voostRadio: { postMessage: m => probe.frames.push(m) } } };
    const start = Date.now() - (count + 1) * 1000;
    const cases = Array.from({ length: count }, (_, i) => ({
      id: btoa(String(i).padStart(16, "0")), slot: i % 2, place: null, reason: i % 3,
      point: null, geo: i % 2 ? point : null, received: start + 1000 * i, taken: start + 1000 * i + 700
    }));
    probe.history = JSON.stringify(cases);
    localStorage.setItem("voost.network.1", JSON.stringify({ codes, cases }));
  }
  const real = window.fetch;
  window.fetch = async (url, options) => {
    if (typeof url === "string" && url.startsWith("/atlas/")) return real(url, options);
    if (url !== "/screen") throw Error("Rută neașteptată");
    const { take } = JSON.parse(options.body);
    if (take) probe.takes++;
    function block(value) {
      probe.fault = "";
      probe.blocked++;
      options.signal.addEventListener("abort", () => probe.aborted++, { once: true });
      return new Promise(resolve => { probe.release = () => resolve(value); });
    }
    if (probe.fault === "request" || (probe.fault === "take" && take)) return block();
    const response = await real(url, options);
    if (!response.ok || !probe.fault) return response;
    return { ok: true, async json() {
      const value = await response.json();
      if (probe.fault === "body" || (probe.fault === "reply" && value?.take)) return block(value);
      return value;
    } };
  };
}

async function until(page, condition) {
  const end = Date.now() + 7000;
  do {
    if (await page.evaluate(condition)) return;
    await wait(40);
  } while (Date.now() < end);
  assert.fail(String(condition));
}

for (const chosen of [0, 1]) test(count + " de cazuri salvate, apoi doar " + "AB"[chosen],
    { timeout: 24000 }, async t => {
  const codes = [Mesh.newCode(0), Mesh.newCode(1)];
  const phones = codes.map(code => new Mesh.Phone(code));
  const open = (path, seed) => openSimulator(t, viewport, origin + path + "#bluetooth",
    `(${simulate})(${JSON.stringify(seed)},${JSON.stringify(point)},${count})`);
  const app = await open("/mentor", codes);
  await until(app, () => !!window.voostRadio && document.querySelectorAll(".case.taken").length === probe.count);
  await app.click("#relay");
  assert.deepEqual(await app.evaluate(() => probe.frames.splice(0)), [{ action: "start" }]);
  const emit = data => app.evaluate(async data => {
    await voostRadio(data);
    return probe.frames.splice(0);
  }, data);
  assert.deepEqual(await emit({ generation: 1, state: "Conectat" }), []);
  const list = await open("/chrome", null);
  await until(list, () => document.querySelectorAll(".case.taken").length === probe.count);

  const fault = (page, name) => page.evaluate(name => { probe.fault = name; }, name);
  await fault(app, chosen ? "body" : "request");
  await fault(list, chosen ? "request" : "body");
  await Promise.all([app, list].map(p => until(p, () => probe.blocked === 1)));

  async function retry(slot, generation) {
    const frames = await emit({ slot, generation, packet: phones[slot].outgoing() });
    assert.equal(frames.length, 1);
    const [frame] = frames;
    assert.equal(frame.action, "send");
    assert.equal(frame.slot, slot);
    assert.equal(await phones[1 - slot].confirm(frame.packet), false);
    return phones[slot].confirm(frame.packet);
  }
  for (const slot of [1 - chosen, chosen]) {
    assert.ok(await phones[slot].sendGeo(0, slot ? null : point));
    assert.ok(await retry(slot, 1));
  }
  await Promise.all([app, list].map(p => until(p, () => probe.aborted === 1)));
  await until(list, () => document.querySelectorAll(".case").length === probe.count + 2);
  const latest = ".case[data-latest=true]";
  assert.equal(await list.evaluate(sel => document.querySelector(sel + " h3").textContent, latest),
    "Caz " + "AB"[chosen] + " · #" + (count + 2));
  assert.equal(await list.evaluate(sel => document.querySelector(sel + " strong").textContent, latest),
    chosen ? "" : "Locul SOS");
  assert.equal(await list.evaluate(sel => document.querySelector(sel + " .location").textContent === "", latest),
    chosen === 1);

  // Prima apăsare nu ajunge la serviciu. A doua ajunge, însă răspunsul
  // către stație este eliberat abia după ce fereastra de așteptare s-a închis.
  const other = ".case:not([data-latest]) button";
  const enabled = () => [...document.querySelectorAll(".case button")].every(b => !b.disabled);
  await fault(list, "take");
  await list.click(other);
  await until(list, () => probe.aborted === 2);
  await until(list, enabled);
  await fault(app, "reply");
  await list.click(other);
  await until(app, () => probe.aborted === 2);
  await app.evaluate(() => probe.release());
  await until(list, enabled);
  assert.equal(await list.evaluate(() => probe.takes), 2);
  assert.equal(await app.evaluate(() => document.querySelectorAll(".case button").length), 2);
  assert.deepEqual(await emit({ generation: 2, state: "Deconectat" }), []);

  await list.click(latest + " button");
  await until(list, () => document.querySelector(".case.taken[data-latest=true]") &&
    document.querySelectorAll(".case button").length === 1);
  assert.equal(await list.evaluate(() => probe.takes), 3);
  assert.deepEqual(phones.map(p => p.state.taken), [null, null]);
  assert.deepEqual(await emit({ generation: 3, state: "Conectat" }), []);
  for (const slot of [0, 1]) {
    assert.equal(await retry(slot, 3), slot === chosen);
    assert.ok(phones[slot].state.received !== null);
    assert.equal(phones[slot].state.taken !== null, slot === chosen);
  }
  assert.ok(await app.evaluate(() => {
    const { cases } = JSON.parse(localStorage.getItem("voost.network.1"));
    return cases.length === probe.count + 2 && JSON.stringify(cases.slice(0, probe.count)) === probe.history;
  }));
  assert.equal(await list.evaluate(() => document.querySelectorAll(".case.taken").length), count + 1);
});

// Cazul vechi rămâne același chiar dacă alt SOS ajunge între clic și
// răspunsul serviciului local. Nicio comandă nu se reia automat.
for (const chosen of [0, 1]) test("Hartă · citire blocată și al doilea SOS în timpul preluării " + "AB"[chosen],
    { timeout: 24000 }, async t => {
  const codes = [Mesh.newCode(0), Mesh.newCode(1)];
  const phones = codes.map(code => new Mesh.Phone(code));
  const open = (path, seed) => openSimulator(t, viewport, origin + path + "#bluetooth",
    "(" + simulate + ")(" + JSON.stringify(seed) + "," + JSON.stringify(point) + "," + count + ")");
  const app = await open("/mentor", codes);
  await until(app, () => !!window.voostRadio && document.querySelectorAll(".case.taken").length === probe.count);
  await app.click("#relay");
  assert.deepEqual(await app.evaluate(() => probe.frames.splice(0)), [{action:"start"}]);
  const emit = data => app.evaluate(async data => {
    await voostRadio({generation:1, ...data});
    return probe.frames.splice(0);
  }, data);
  assert.deepEqual(await emit({state:"Conectat"}), []);
  const map = await open("/harta", null);
  await until(map, () => document.querySelectorAll("#past .item").length === probe.count);
  const openCount = () => document.getElementById("openCount").textContent;
  const enabled = () => !document.getElementById("take").hidden && !document.getElementById("take").disabled;
  const fault = (page, name) => page.evaluate(name => { probe.fault = name; }, name);
  await fault(map, chosen ? "body" : "request");
  await until(map, () => probe.blocked === 1);
  // Simulăm lipsa întregului modul și o eroare în timp ce era vizibil
  // punctul precedent. Fișa curentă și butonul trebuie să rămână active.
  await map.evaluate(missing => {
    window.Streets = missing ? undefined : {show() {
      document.getElementById("geoMarker").hidden = false;
      throw new Error("Randare întreruptă");
    }};
  }, !!chosen);
  async function check(slot, frames) {
    assert.equal(frames.length, 1);
    const [frame] = frames;
    assert.equal(frame.action, "send");
    assert.equal(frame.slot, slot);
    assert.equal(await phones[1-slot].confirm(frame.packet), false);
    assert.ok(await phones[slot].confirm(frame.packet));
  }
  async function send(slot) {
    assert.ok(await phones[slot].sendGeo(1, slot === chosen ? point : null));
    await check(slot, await emit({slot,packet:phones[slot].outgoing()}));
  }
  await send(chosen);
  await until(map, () => probe.aborted === 1 && document.getElementById("openCount").textContent === "1");
  await map.evaluate(() => { probe.release(); });
  await until(map, enabled);
  assert.equal(await map.evaluate(openCount), "1");
  assert.ok(await map.evaluate(() => document.getElementById("geoMarker").hidden &&
    !document.getElementById("geoFallback").hidden &&
    document.getElementById("landmark").textContent === "44.123456, 26.123456"));
  await fault(map,"take");
  await map.click("#take");
  await until(map, () => probe.aborted === 2 && !document.getElementById("notice").hidden);
  await until(map, enabled);
  assert.equal(await map.evaluate(() => probe.takes), 1);
  assert.equal(await app.evaluate(() => document.querySelectorAll(".case button").length), 1);
  await fault(app,"reply");
  await map.click("#take");
  await until(app, () => probe.blocked === 1);
  await send(1-chosen);
  await app.evaluate(() => { probe.release(); });
  await until(app, () => probe.frames.length === 1);
  await check(chosen, await app.evaluate(() => probe.frames.splice(0)));
  await until(map, () => document.querySelectorAll("#past .item").length === probe.count + 1);
  assert.equal(await map.evaluate(openCount), "1");
  assert.equal(await map.evaluate(() => probe.takes), 2);
  assert.equal(await map.evaluate(() => document.querySelector("#queue .itemTop").firstChild.textContent),
    "Caz " + "AB"[1-chosen] + " · #1002");
  assert.equal(await map.evaluate(() => document.getElementById("notice").hidden), true);
  assert.equal(await app.evaluate(() => document.querySelectorAll(".case").length), count+2);
  for (const slot of [0,1]) {
    assert.equal(phones[slot].state.taken !== null, slot === chosen);
    assert.ok(phones[slot].state.received !== null);
  }
});
