import test from "node:test";
import assert from "node:assert/strict";
import { openSimulator } from "./chrome.mjs";

const bridge = '(' + (function () {
  const realDelay = setTimeout.bind(window);
  let clock = 0, id = 0;
  const timers = new Map();
  performance.now = () => clock;
  window.setTimeout = (fn, ms) => {
    timers.set(++id, { fn, at: clock + ms });
    return id;
  };
  window.clearTimeout = key => timers.delete(key);
  window.advance = ms => {
    clock += ms;
    for (const [k, item] of [...timers]) {
      if (item.at <= clock && timers.delete(k)) item.fn();
    }
  };
  window.waitForStart = async () => {
    for (let i = 0; i < 500; ++i) {
      if (document.querySelector("#rp-time")?.innerText === "10 s") return;
      await new Promise(resolve => realDelay(resolve, 10));
    }
    throw Error("Proba nu a pornit");
  };
  window.requests = [];
  window.moves = [];
  window.readLog = () => JSON.parse(localStorage.getItem("voost.range.1") || "[]");
  window.Voost = {
    configure(role) { moves.push(role); },
    configureProbe(enabled, epoch) {
      window.stamp = epoch;
      moves.push(enabled ? 4 : -1);
    },
    setRoute(url) { if (url) throw Error("IP în probă"); },
    setRelay(enabled) { if (enabled) throw Error("Releu pe telefon"); },
    send(port, slot, packet) { requests.push([port, slot, packet]); }
  };
  window.ready = (seq = stamp) => meshLink(7, 0, "ready", seq);
  window.echo = async () => {
    const [port, slot, packet] = requests.at(-1);
    await meshFrame(port === 0 ? 2 : 0, slot, packet, "ble", stamp);
  };
  window.leave = () => {
    Object.defineProperty(document, "hidden", { configurable: true, value: true });
    document.dispatchEvent(new Event("visibilitychange"));
    delete document.hidden;
    document.dispatchEvent(new Event("visibilitychange"));
  };
}).toString() + ')()';

async function setup(t, width = 320) {
  const page = await openSimulator(t, { width, height: 640, mobile: true }, undefined, bridge);
  await page.click("[data-role=range]");
  await page.evaluate(() => { ready(); meshSignal(-52, stamp); });
  await page.click('[data-relays="3"]');
  await page.click('[data-metres="10"]');
  await page.evaluate(() => {
    const last = document.querySelector("#rp-last");
    last.value = "30";
    last.dispatchEvent(new Event("input"));
  });
  await page.click("#rp-cold");
  assert.deepEqual(await page.evaluate(() => {
    ready(stamp - 1);
    meshSignal(-52, stamp - 1);
    return [moves, requests.length, document.querySelector("#rp-link").innerText,
      document.querySelector("#rp-dbm").innerText, document.documentElement.scrollWidth <= innerWidth];
  }), [[-1,4,-1], 0, "Căutare la pornirea seriei", "Fără date", true]);
  return page;
}

test("Căutare la pornire · o singură descoperire, ecou BLE autentificat și cinci încercări", async t => {
  const page = await setup(t);
  await page.click("#rp-five");
  const data = await page.evaluate(async () => {
    await waitForStart();
    ready(stamp - 2);
    meshLink(7, 0, "ready");
    if (requests.length) throw Error("Conexiune veche acceptată");
    advance(3200);
    ready();
    await meshFrame(2, 0, requests.at(-1)[2], "ble", stamp - 2);
    await meshFrame(2, 0, requests.at(-1)[2], "ip", stamp);
    if (requests.length !== 1) throw Error("Ecou pe altă rută");
    for (let i = 0; i < 5; i++) {
      if (i) {
        advance(1000);
        await waitForStart();
      }
      meshSignal(-55, stamp - 2);
      meshSignal(-83, stamp);
      advance(800);
      await echo();
      advance(900);
      await echo();
    }
    ready(stamp - 1);
    return [moves, requests.map(frame => frame[0]), readLog(), document.querySelector("#rp-discovery").innerText,
      document.querySelector("#rp-link").innerText, document.querySelector("#rp-distance").innerText];
  });
  assert.deepEqual(data[0], [-1,4,-1,4,-1]);
  assert.deepEqual(data[1], [0,2,0,2,0,2,0,2,0,2]);
  assert.deepEqual(data[2].map(x => x.ms), [4900,1700,1700,1700,1700]);
  assert.deepEqual(data[2].map(x => x.sentMs), [3200,0,0,0,0]);
  for (const sample of data[2]) {
    assert.equal(sample.result, "ok");
    assert.equal(sample.cold, true);
    assert.equal(sample.foundMs, 3200);
    assert.deepEqual(sample.rssi, { "-83": 1 });
    assert.deepEqual([sample.firstM, sample.m, sample.relays], [10,30,3]);
  }
  assert.equal(data[3], "Prima legătură după 3200 ms");
  assert.equal(data[4], "Căutare la pornirea seriei");
  assert.match(data[5], /Căutare la pornire.*Prima Sunmi · 10 m.*Ultima Sunmi · 30 m/s);
  await page.reload();
  assert.deepEqual(await page.evaluate(() => [moves, readLog().length,
    document.querySelector("#rp-cold").getAttribute("aria-pressed")]), [[-1], 5, "true"]);
  await page.click("#rp-five");
  await page.evaluate(async () => { await waitForStart(); advance(10000); advance(1000); await waitForStart(); });
  assert.deepEqual(await page.evaluate(async () => {
    advance(1500);
    ready();
    await echo();
    await echo();
    leave();
    return [moves, readLog().slice(-2).map(s => [s.result, s.foundMs, s.sentMs])];
  }), [[-1,4,-1],[["offline",null,null],["ok",12500,1500]]]);
});

test("Căutare la pornire · oprire, refuz, ieșire în fundal și resetare în timpul căutării", async t => {
  const page = await setup(t, 390);
  await page.click("#rp-five");
  await page.evaluate(async () => {
    await waitForStart();
    meshLink(0, 0, "permission", stamp);
  });
  assert.deepEqual(await page.evaluate(() => [moves.at(-1), readLog()[0].result, requests.length]), [-1,"stopped",0]);
  await page.click("#rp-repeat");
  await page.evaluate(async () => { await waitForStart(); leave(); advance(40000); });
  assert.deepEqual(await page.evaluate(() => [moves.at(-1), readLog().length, requests.length]), [-1,2,0]);
  await page.click("#rp-repeat");
  await page.evaluate(async () => { await waitForStart(); ready(); });
  await page.click("#rp-stop");
  await page.evaluate(async () => { ready(stamp - 1); await echo(); advance(60000); });
  assert.deepEqual(await page.evaluate(() => [moves.at(-1), readLog().length, requests.length]), [-1,3,1]);
  await page.click("#rp-cold");
  await page.evaluate(() => ready());
  await page.click("#rp-five");
  await page.evaluate(async () => { await waitForStart(); await echo(); await echo(); leave(); });
  assert.deepEqual(await page.evaluate(() => [document.querySelectorAll("#rp-history article").length,
    readLog()[3].cold ?? false, readLog()[3].result]), [2,false,"ok"]);
  await page.click("#rp-cold");
  await page.click("#rp-five");
  await page.evaluate(() => waitForStart());
  await page.reset(true);
  assert.deepEqual(await page.evaluate(() => {
    ready(); advance(15000);
    return [moves.at(-1), readLog().length, requests.length, !!document.querySelector("[data-role=range]")];
  }), [-1,5,3,true]);
});
