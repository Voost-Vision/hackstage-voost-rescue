import assert from "node:assert/strict";
import {test} from "node:test";
import {setTimeout as pause} from "node:timers/promises";
import {pathToFileURL} from "node:url";
import android from "../phone-fix/android.cjs";
import {openSimulator} from "../ui/chrome.mjs";
import {participant} from "./bridges.mjs";
import "../../web/mesh.js";

const index = process.env.SOS_WEB_INDEX && pathToFileURL(process.env.SOS_WEB_INDEX).href;
const mobile = {width: 390, height: 844, mobile: true};
const codes = [Mesh.newCode(0), Mesh.newCode(1)];

// Începem la SOS. Păstrăm intervalul ales de pagină și executăm inclusiv
// verificările dintre cădere și revenire. Criptarea rulează în Chrome.
function clock() {
  let ms = 0, next, interval, tick;
  const start = Date.now();
  Date.now = () => start + ms;
  performance.now = () => ms;
  window.setInterval = (callback, delay) => {
    tick = callback;
    next = interval = delay;
  };
  window.advance = target => {
    if (target < ms) throw Error("Timpul a mers înapoi");
    while (next <= target) {
      ms = next;
      next += interval;
      tick();
    }
    ms = target;
  };
  window.link = up => meshLink(up ? 1 << device.slot : 0, 0, up ? "ready" : "retry");
}

async function until(page, condition) {
  const end = performance.now() + 8000;
  while (!await page.evaluate(condition)) {
    if (performance.now() > end) assert.fail("Pagina nu a ajuns la " + condition);
    await pause(25);
  }
}

async function send(t, script, slot) {
  const point = {lat: 1.234567 + slot, lon: -3.456789, accuracy: 10, ageMs: 120};
  const init = `(${participant})(...${JSON.stringify([codes[slot], slot, point])});
    (${clock})();
    addEventListener("load", () => { ${script} });`;
  const page = await openSimulator(t, mobile, index, init, true);
  await page.enter("#sos");
  await page.enter("#orbitSubmit");
  await until(page, () => !!device.locate);
  const sos = await page.evaluate(() => {
    link(true);
    return device.frames.shift();
  });
  assert.ok(sos?.length === 64);
  return {page, sos, slot};
}

async function locate(page, at, disconnect) {
  await page.evaluate((at, disconnect) => {
    advance(at);
    device.locate();
    if (disconnect) link(false); // În același apel, înainte să se termine criptarea.
  }, at, disconnect);
  await until(page, () => JSON.parse(sessionStorage.getItem("voost.trial-log.1"))[0].lateGeoReady != null);
}

const deliver = (page, reply) => page.evaluate(p => meshFrame(device.slot, device.slot, p, "ble"), reply);

test("Pagina participantului la revenirea BLE", async t => {
  const script = android.compile(t)("33", "script");
  for (const taken of [false, true]) await t.test("40 de întreruperi " +
    (taken ? "după preluare" : "înainte de preluare"), async t => {
    const {page, sos} = await send(t, script, 0);
    const desk = new Mesh.Desk(codes);
    const receipt = await desk.receive(0, sos);
    await deliver(page, receipt);
    if (taken) {
      assert.ok(desk.take(desk.state[0].id, 0));
      await deliver(page, await desk.receive(0, sos));
    }
    await locate(page, 100, false);
    const result = await page.evaluate(sos => {
      for (let i = 1; i <= 40; i++) {
        advance(100 + i * 30);
        link(false);
        link(false);
        link(true);
        link(true);
      }
      const packets = device.frames.filter(p => p !== sos);
      return {points: packets.length, unique: new Set(packets).size, frames: device.frames.length, reads: device.reads};
    }, sos);
    t.diagnostic(JSON.stringify(result));
    assert.deepEqual(result, {points: 30, unique: 1, frames: taken ? 30 : 41, reads: 1});
  });

  for (const during of [true, false]) await t.test("Revenire la 29 999 ms · cădere " +
    (during ? "în timpul pregătirii" : "după prima emisie"), async t => {
    const {page, sos} = await send(t, script, 1);
    const desk = new Mesh.Desk(codes);
    await deliver(page, await desk.receive(1, sos));
    await locate(page, during ? 2000 : 1000, during);
    const result = await page.evaluate(sos => {
      const first = device.frames.find(p => p !== sos);
      device.frames.length = 0;
      if (first) link(false);
      advance(29999);
      const offline = device.frames.length;
      link(true);
      const [packet] = device.frames;
      const frame = packet === sos ? "SOS" : packet ? "punct" : "nimic";
      const sent = device.frames.length;
      advance(30000);
      return {first: !!first, offline, frame, sent, same: !first || packet === first, expired: device.frames.at(-1) === sos};
    }, sos);
    t.diagnostic(JSON.stringify(result));
    assert.deepEqual(result, {first: !during, offline: 0, frame: "punct", sent: 1, same: true, expired: true});
  });
});
