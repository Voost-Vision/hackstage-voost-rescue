import assert from "node:assert/strict";
import {test} from "node:test";
import {setTimeout as pause} from "node:timers/promises";
import {openSimulator} from "../ui/chrome.mjs";
import {participant} from "../late-flow/bridges.mjs";
import android from "./android.cjs";
import "../../web/mesh.js";

// JVM exercises the Android callback. Chrome separately loads the packaged
// page twice at the same origin. Only the first load gets a fixture enrollment.
function afterRecovery() {
  const device = window.device = {frames: [], activations: [], searches: 0};
  const unexpected = () => { device.searches++; return ""; };
  window.Voost = {
    configure(slot) { device.slot = slot; },
    setActive(slot, enabled, until) { device.activations.push({slot, enabled, until}); },
    send(port, slot, packet) { device.frames.push({port, slot, packet}); },
    fixInput() {}, cancelFix() {}, cancelSosFix() {},
    beginSosFix: unexpected, takeSosFix: unexpected, followSosFix: unexpected,
    isSosFixActive: unexpected, takeLateFix: unexpected
  };
}

async function until(page, probe) {
  const deadline = performance.now() + 8000;
  while (performance.now() < deadline) {
    if (await page.evaluate(probe)) return;
    await pause(40);
  }
  assert.fail("Pagina nu a ajuns la starea cerută în 8 s");
}

async function send(t, script, code, slot) {
  const init = `if (localStorage.getItem("voost.local.1") === null) {
    (${participant})(${JSON.stringify(code)}, ${slot}, {lat: 10, lon: -20, accuracy: 25, ageMs: 1});
    const follow = Voost.followSosFix;
    Voost.followSosFix = (i, token) => { device.token = token; follow(i, token); };
  } else (${afterRecovery})();
  addEventListener("load", () => { ${script} });`;
  const page = await openSimulator(t, {width: 390, height: 844, mobile: true}, undefined, init, true);
  await page.enter("#sos");
  await until(page, () => document.querySelector("#orbitSheet").open);
  await page.enter("#orbitSubmit");
  await until(page, () => device.gesture === "confirm" && !!device.locate);
  const {packet, token} = await page.evaluate(() => {
    meshLink(1 << device.slot, 0, "ready");
    return {packet: device.frames.shift(), token: device.token};
  });
  assert.ok(packet?.length === 64 && token > 0);
  return {page, packet, token, slot};
}

async function deliver(page, packet) {
  await page.evaluate(p => meshFrame(device.slot, device.slot, p, "ble"), packet);
}

async function saved(page) {
  return page.evaluate(() => {
    const session = JSON.parse(localStorage.getItem("voost.local.1"));
    return {code: session.code, alert: session["phone" + device.slot]};
  });
}

async function check(phone, taken) {
  const {page, slot, packet} = phone;
  assert.ok(await page.evaluate((slot, packet, taken) => {
    const steps = document.querySelectorAll("#orbitRoute li");
    return device.slot === slot && document.querySelector("#error").hidden &&
      document.querySelector(".orbit-view").dataset.phase === (taken ? "taken" : "received") &&
      steps.length === 2 && steps[0].classList.contains("confirmed") &&
      steps[1].classList.contains("confirmed") === taken &&
      document.querySelector("#fixStop").hidden && device.searches === 0 &&
      device.frames.every(frame => frame.port === slot && frame.slot === slot && frame.packet === packet);
  }, slot, packet, taken), "Telefon " + "AB"[slot] + (taken ? " preluat" : " doar primit"));
}

test("Chrome local · două pagini refăcute din stocare, radio simulat", async t => {
  const script = android.compile(t)("33", "script");
  for (const chosen of [0, 1]) await t.test("preluare numai pe " + "AB"[chosen], async t => {
    const codes = [Mesh.newCode(0), Mesh.newCode(1)];
    const desk = new Mesh.Desk(codes);
    const phones = await Promise.all(codes.map((code, slot) => send(t, script, code, slot)));
    for (const {page, slot, packet} of phones) {
      await deliver(page, await desk.receive(slot, packet));
      assert.equal((await saved(page)).alert.taken, null);
    }

    // Drop a sealed supplement on one phone. The other is still searching.
    const early = phones[chosen].page;
    await early.evaluate(() => device.locate());
    await until(early, () => device.reads === 1 && device.frames.some(p =>
      p !== JSON.parse(localStorage.getItem("voost.local.1"))["phone" + device.slot].packet));
    for (const phone of phones) {
      const {page, token, slot, packet} = phone;
      const before = await saved(page);
      assert.ok(before.code === codes[slot] && before.alert.packet === packet && before.alert.received != null);
      assert.equal(before.alert.lateGeoReady != null, slot === chosen);
      await page.reload();
      assert.ok(JSON.stringify(await saved(page)) === JSON.stringify(before), "Înscriere și alertă identice");
      await page.evaluate(old => meshSosFix(device.slot, old, "ready"), token);
      await check(phone, false);
      assert.deepEqual(await page.evaluate(() => device.activations),
        [{slot, enabled: true, until: before.alert.until}]);
      assert.equal(await page.evaluate(() => device.frames.length), 0);
    }

    assert.ok(desk.take(desk.state.find(row => row.slot === chosen).id, chosen));
    for (const phone of phones) {
      await check(phone, false);
      assert.equal(await phone.page.evaluate(() => {
        meshLink(1 << device.slot, 0, "ready");
        return device.frames.length;
      }), 1);
      await check(phone, false);
    }
    for (const {page, slot} of phones) {
      const retry = await page.evaluate(() => device.frames[0].packet);
      const response = await desk.receive(slot, retry);
      await deliver(phones[1 - slot].page, response);
      await deliver(page, response);
    }
    for (const phone of phones) await check(phone, phone.slot === chosen);
    assert.equal(desk.state.length, 2);
    assert.deepEqual(desk.state.filter(row => row.taken != null).map(row => row.slot), [chosen]);
    assert.ok(desk.state.every(row => !row.lateGeo));
  });
});
