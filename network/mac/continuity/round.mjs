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
    document.querySelector(".labels b").textContent = "Simulare";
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
    chosen ? "Fără locație" : "Locul SOS");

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
