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
  const start = Date.UTC(2026, 11, 13, 1);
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

async function station(t) {
  const init = `(${clock})();
    localStorage.setItem("voost.local.1", JSON.stringify({role: "desk", codes: ${JSON.stringify(codes)}}));
    window.device = {frames: []};
    window.Voost = {
      configure(slot) { device.slot = slot; },
      send(port, slot, packet) { device.frames.push({port, slot, packet}); }
    };`;
  const page = await openSimulator(t, {width: 1280, height: 800, mobile: false}, index, init, true);
  await page.evaluate(() => link(true));
  return page;
}

async function forward(desk, at, slot, packet) {
  return desk.evaluate(async (at, slot, packet) => {
    advance(at);
    await meshFrame(2, slot, packet, "ble");
    const [reply, extra] = device.frames.splice(0);
    if (extra || reply?.slot !== slot || reply.port !== 2) throw Error("Răspuns neașteptat de la dispecerat");
    return reply.packet;
  }, at, slot, packet);
}

async function checkPhone(page, taken, expired) {
  const {proof, ...state} = await page.evaluate(() => {
    const [row] = JSON.parse(sessionStorage.getItem("voost.trial-log.1"));
    return {
      title: document.querySelector("#orbitTitle").innerText,
      steps: document.querySelectorAll("#orbitRoute .confirmed").length,
      receipt: row.received - row.sent,
      take: row.taken === null ? null : row.taken - row.sent,
      ready: row.lateGeoReady - row.sent,
      proof: row.lateGeoConfirmed === null ? null : row.lateGeoConfirmed - row.sent,
      active: device.active
    };
  });
  assert.deepEqual(state, {
    title: taken ? "Alertă preluată" : "Alertă primită", steps: taken ? 2 : 1,
    receipt: 200, take: taken ? 900 : null, ready: 2000, active: !taken || !expired
  });
  return proof;
}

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

  await t.test("Primire în pauză, apoi canalul vecin și legătură stabilă", async t => {
    const {page, sos} = await send(t, script, 0);
    const receipt = await new Mesh.Desk(codes).receive(0, sos);
    await locate(page, 100, true);
    assert.ok(await page.evaluate(sos => {
      link(true);
      advance(1500);
      link(false);
      const sent = device.frames.splice(0);
      return sent.length === 2 && sent.every(p => p === sos);
    }, sos), "Fără confirmare pleacă doar SOS-ul");
    await deliver(page, receipt);
    assert.deepEqual(await page.evaluate(sos => {
      meshLink(1 << 1, 0, "ready"); // B are legătură, A încă așteaptă.
      advance(3000);
      if (device.frames.length) throw Error("Trimitere înainte de revenirea lui A");
      link(true);
      advance(7500);
      return device.frames.map(p => p === sos ? "SOS" : "punct");
    }, sos), ["punct", "SOS", "punct", "SOS"]);
  });

  for (const mode of ["oprire", "ascundere", "revocare"]) await t.test(
    "Punct pregătit abandonat în pauză · " + mode, async t => {
      const {page, sos} = await send(t, script, 1);
      await deliver(page, await new Mesh.Desk(codes).receive(1, sos));
      await page.evaluate(() => link(false));
      await locate(page, 100, false);
      if (mode === "oprire") await page.click("#fixStop");
      if (mode === "ascundere") await page.evaluate(() => {
        Object.defineProperty(document, "hidden", {value: true, configurable: true});
        document.dispatchEvent(new Event("visibilitychange"));
        delete document.hidden;
        document.dispatchEvent(new Event("visibilitychange"));
      });
      if (mode === "revocare") await page.evaluate(() => { Voost.isSosFixActive = () => false; });
      assert.ok(await page.evaluate(sos => {
        link(true);
        device.locate();
        advance(3000);
        return document.querySelector("#fixStop").hidden && device.reads === 1 &&
          device.frames.length === 3 && device.frames.every(p => p === sos);
      }, sos), "Continuă numai SOS-ul");
    });

  for (const chosen of [0, 1]) await t.test("Interfață · preluare doar " + "AB"[chosen] +
    " în pauză, apoi punct pe ambele cazuri", async t => {
    const desk = await station(t);
    const phones = await Promise.all([0, 1].map(slot => send(t, script, slot)));
    for (const {page, slot, sos} of phones) {
      const receipt = await forward(desk, 100, slot, sos);
      await page.evaluate(() => advance(200));
      await deliver(page, receipt);
      await page.evaluate(() => link(false));
    }
    await desk.evaluate(() => advance(500));
    await desk.click('[data-take="' + chosen + '"]');
    for (const {page} of phones) {
      assert.equal(await page.evaluate(() => document.querySelector("#orbitTitle").innerText), "Alertă primită");
    }
    const selected = phones[chosen];
    const retry = await selected.page.evaluate(() => {
      advance(700);
      link(true);
      return device.frames.shift();
    });
    assert.ok(retry === selected.sos);
    const take = await forward(desk, 800, chosen, retry);
    await selected.page.evaluate(() => advance(900));
    await deliver(selected.page, take);
    await selected.page.evaluate(() => link(false));

    // Punctele apar cu ambele legături întrerupte, după preluarea unuia dintre cazuri.
    const responses = [];
    for (const {page, slot} of phones) {
      await locate(page, 2000, false);
      const packet = await page.evaluate(() => {
        advance(29800);
        link(true);
        if (device.frames.length !== 1) throw Error("Așteptam un cadru la revenire");
        return device.frames.shift();
      });
      responses.push(await forward(desk, 29900, slot, packet));
    }
    const points = await desk.evaluate(chosen => {
      const cards = [...document.querySelectorAll("#cases .case")];
      if (document.querySelector("#total").innerText !== "2 cazuri · 1 preluat" || cards.length !== 2 ||
          cards.some((card, i) => card.innerText.includes("Preluat la") !== (chosen === i)))
        throw Error("Fișe sau preluări incorecte");
      return cards.map((card, i) => card.innerText.includes("Poziție după SOS · întârziere 2 s · " +
        (1.234567 + i).toFixed(6)));
    }, chosen);
    const proofs = [];
    for (const {page, slot} of phones) {
      await page.evaluate(() => advance(29950));
      await deliver(page, take);
      await deliver(page, responses[1 - slot]);
      assert.equal(await checkPhone(page, slot === chosen, false), null);
      // Numai răspunsul propriu dovedește punctul, chiar dacă revine după expirare.
      assert.equal(await page.evaluate(() => { advance(30100); return device.active; }), slot !== chosen);
      await deliver(page, responses[slot]);
      proofs.push(await checkPhone(page, slot === chosen, true));
    }
    t.diagnostic(JSON.stringify({points, proofs}));
    assert.deepEqual({points, proofs}, {points: [true, true], proofs: [30100, 30100]});
  });
});
