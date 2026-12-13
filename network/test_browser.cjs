"use strict";

// Chrome fără interfață, profil temporar și două telefoane fictive în Node.js.
const assert = require("node:assert/strict");
const { spawn } = require("node:child_process");
const { EventEmitter, once } = require("node:events");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const { setTimeout: wait } = require("node:timers/promises");
require("../web/mesh.js");

const local = port => "http://127.0.0.1:" + Number(port);
const phonesURL = local(process.argv[2]);
const deskURL = local(process.argv[3]);
const bleURL = local(process.argv[4]);
const displayURL = local(process.argv[5]);

// Injectat exclusiv în proba automată. Niciun apel către Bluetooth fizic.
function simulation(withRadio) {
  window.byId = id => document.getElementById(id);
  window.confirm = () => true;
  document.addEventListener("DOMContentLoaded", () => {
    const label = document.querySelector(".labels span, .exercise");
    if (label) label.textContent = withRadio === "map" ? "Exercițiu · Simulare" : withRadio ? "SIMULARE BLE" : "SIMULARE IP";
  });
  if (["mac", "publisher", "display", "map"].includes(withRadio)) {
    const real = window.fetch;
    window.radio = { logs: [], calls: 0, pause: false };
    window.fetch = (url, options) => {
      if (withRadio !== "mac" && url === "/screen") {
        if (radio.pause) throw new Error("Pauză în simulare");
        return real(url, options);
      }
      if (withRadio === "map" && typeof url === "string" && url.startsWith("/atlas/"))
        return real(url, options);
      radio.calls++;
      throw new Error("IP în proba BLE");
    };
    if (withRadio === "mac" || withRadio === "publisher")
      window.webkit = { messageHandlers: { voostRadio: { postMessage: value => radio.logs.push(value) } } };
    return;
  }
  const reader = new EventTarget();
  const device = new EventTarget();
  const replies = [];
  const roles = [];
  let assembler;
  reader.startNotifications = async () => { assembler = new DesktopBLE.Assembler(); };
  const writer = {
    async writeValueWithResponse(part) {
      if (part.length === 2) return roles.push([...part]);
      const frame = assembler.push(new DataView(part.buffer));
      if (frame) replies.push(frame);
    }
  };
  device.gatt = {
    async connect() { return this; },
    disconnect() { device.dispatchEvent(new Event("gattserverdisconnected")); },
    async getPrimaryService() {
      return { async getCharacteristic(id) { return id.startsWith("63c31e01") ? writer : reader; } };
    }
  };
  window.radio = {
    replies, roles, selections: 0, denied: false,
    async requestDevice() {
      this.selections++;
      if (this.denied) throw new DOMException("Test", "NotAllowedError");
      return device;
    },
    drop() { device.gatt.disconnect(); },
    send(packets) {
      packets.forEach((packet, slot) => {
        for (const part of DesktopBLE.fragments(slot, packet)) {
          reader.value = new DataView(part.buffer);
          reader.dispatchEvent(new Event("characteristicvaluechanged"));
        }
      });
    }
  };
  Object.defineProperty(navigator, "bluetooth", { value: withRadio ? window.radio : undefined });
}

async function browser(t, withRadio, pathBLE = "/#bluetooth") {
  const build = path.join(__dirname, "build");
  fs.mkdirSync(build, { recursive: true });
  const profile = fs.mkdtempSync(path.join(build, "chrome-"));
  const child = spawn(process.env.CHROME, [
    "--headless", "--no-first-run", "--no-default-browser-check", "--disable-background-networking",
    "--disable-sync", "--remote-debugging-pipe", "--user-data-dir=" + profile, "about:blank"
  ], { stdio: ["ignore", "ignore", "ignore", "pipe", "pipe"] });
  const closed = once(child, "close");
  const events = new EventEmitter();
  const exceptions = [];
  let buffer = "", id = 0, sessionId;
  child.stdio[4].setEncoding("utf8").on("data", data => {
    const parts = (buffer + data).split("\0");
    buffer = parts.pop();
    for (const part of parts) {
      const msg = JSON.parse(part);
      if (msg.method === "Runtime.exceptionThrown") exceptions.push(msg.params.exceptionDetails.text);
      events.emit(msg.method || String(msg.id), msg);
    }
  });
  t.after(async () => {
    child.kill();
    await closed;
    fs.rmSync(profile, { recursive: true, force: true, maxRetries: 3 });
    assert.deepEqual(exceptions, []);
  });
  async function send(method, params = {}) {
    const reply = once(events, String(++id));
    child.stdio[3].write(JSON.stringify({ method, params, sessionId, id }) + "\0");
    const [msg] = await reply;
    if (msg.error) throw new Error(msg.error.message);
    return msg.result;
  }
  async function evaluate(expression) {
    const { result, exceptionDetails } = await send("Runtime.evaluate", { expression, returnByValue: true });
    if (exceptionDetails) throw new Error(exceptionDetails.exception?.description);
    return result.value;
  }
  async function until(expression) {
    for (let i = 0; i < 100; ++i) {
      if (await evaluate(expression)) return;
      await wait(50);
    }
    assert.fail(expression);
  }
  async function load(action) {
    const loaded = once(events, "Page.loadEventFired");
    await action();
    await loaded;
    await until(withRadio === "map" ? 'byId("openCount").textContent !== "–"' :
      withRadio === "display" ? 'byId("status").className === "good" && byId("reset").hidden' :
      'byId("status").className === "good" && !byId("reset").disabled');
  }
  const { targetId } = await send("Target.createTarget", { url: "about:blank" });
  ({ sessionId } = await send("Target.attachToTarget", { targetId, flatten: true }));
  await send("Page.enable");
  await send("Runtime.enable");
  await send("Page.addScriptToEvaluateOnNewDocument", { source: `(${simulation})(${JSON.stringify(withRadio)})` });
  const url = ["publisher", "display", "map"].includes(withRadio) ? displayURL + pathBLE
    : withRadio === "mac" ? bleURL + pathBLE : deskURL;
  await load(() => send("Page.navigate", { url }));
  async function size(width, height, shot) {
    await send("Emulation.setDeviceMetricsOverride", { width, height, deviceScaleFactor: 1, mobile: false });
    await wait(100);
    assert.ok(await evaluate("document.documentElement.scrollWidth <= innerWidth"), "depășire la " + width);
    if (process.env.BOARD_SHOTS && shot) {
      const screenshot = await send("Page.captureScreenshot", {format: "png"});
      fs.mkdirSync(process.env.BOARD_SHOTS, {recursive: true});
      fs.writeFileSync(path.join(process.env.BOARD_SHOTS, shot + "-" + width + ".png"), Buffer.from(screenshot.data, "base64"));
    }
  }
  return { evaluate, until, load, size };
}

// Verificăm separat fiecare cale pe copii ale stării de la trimitere. O confirmare
// venită pe cealaltă cale nu poate masca un răspuns învechit sau livrat greșit.
async function checkIP(phone, taken) {
  for (let i = 0; i < 80; ++i) {
    const response = await fetch(phonesURL + "/v1/alert/" + phone.slot, {
      method: "POST", headers: { "Content-Type": "text/plain" }, body: phone.state.packet
    });
    const text = await response.text();
    if (response.status === 200) {
      await phone.confirm(text);
      assert.notEqual(phone.state.received, null);
      if ((phone.state.taken !== null) === taken) return;
      assert.ok(taken, "Preluare IP pentru alt caz");
    } else assert.equal(response.status, 202);
    await wait(50);
  }
  assert.fail("Nu a revenit confirmarea IP pentru slotul " + phone.slot);
}

for (const withRadio of [false, true]) {
  const name = withRadio ? "IP și releu GATT simulat" : "IP fără Web Bluetooth";
  test(name + " · Chrome headless", { timeout: 18000 }, async t => {
    const { evaluate, until, load } = await browser(t, withRadio);
    const readCodes = '[0, 1].map(i => byId("code" + i).textContent.replaceAll(" ", ""))';
    const codes = await evaluate(readCodes);
    const phones = codes.map(code => new Mesh.Phone(code));
    await Promise.all(phones.map(phone => phone.send(1, 0)));
    const copy = slot => new Mesh.Phone(codes[slot], phones[slot].state);
    const packets = phones.map(phone => phone.outgoing());
    assert.equal(await evaluate("radio.selections"), 0);
    if (withRadio) {
      await evaluate('radio.denied = true; byId("relay").click()');
      await until('byId("bluetooth").textContent.includes("Acces refuzat")');
      await evaluate('radio.denied = false; byId("relay").click()');
      await until('byId("bluetooth").className === "good"');
      assert.deepEqual(await evaluate("radio.roles"), [[240, 2]]);
      await evaluate('Mesh.locationLabel = c => "<i>Reper " + c.place + "</i>"');
    } else {
      assert.equal(await evaluate('byId("relay").hidden'), true);
    }

    async function checkRadio(taken) {
      await evaluate(`radio.send(${JSON.stringify(packets)})`);
      await until("radio.replies.length === 2");
      const frames = await evaluate("radio.replies.splice(0)");
      assert.deepEqual(frames.map(f => f.slot), [0, 1]);
      for (const { slot, packet } of frames) {
        const phone = copy(slot);
        assert.equal(await phone.confirm(frames[1 - slot].packet), false);
        assert.equal(await phone.confirm(packet), true);
        assert.equal(phone.state.taken !== null, taken === slot);
      }
    }
    async function exchange(taken) {
      await Promise.all([checkIP(copy(0), taken === 0), checkIP(copy(1), taken === 1),
        withRadio && checkRadio(taken)]);
      assert.equal(await evaluate('document.querySelectorAll(".case").length'), 2);
    }

    await exchange(null);
    assert.deepEqual(await evaluate('[...document.querySelectorAll(".case strong")].map(e => e.textContent)'),
      [Mesh.places[1], Mesh.places[1]]);
    if (withRadio) {
      assert.equal(await evaluate('document.querySelector(".location").textContent'), "<i>Reper 1</i>");
      assert.equal(await evaluate('document.querySelector(".location").childElementCount'), 0);
      await evaluate("radio.drop()");
      await until('byId("bluetooth").className === "hint"');
    }
    await evaluate('[...document.querySelectorAll(".case button")].find(b => b.textContent.includes("cazul B")).click()');
    if (withRadio) {
      await until('byId("bluetooth").className === "good"');
      assert.deepEqual(await evaluate("radio.roles"), [[240, 2], [240, 2]]);
    }
    await exchange(1);
    if (withRadio) {
      await evaluate('window.fetch = async () => { throw new Error("IP oprit în simulare"); }');
      await until('byId("status").className === "hint"');
      await checkRadio(1);
      await evaluate('byId("relay").click()');
      assert.equal(await evaluate('byId("bluetooth").className'), "neutral");
    }
    await load(() => evaluate("location.reload()"));
    assert.deepEqual(await evaluate(readCodes), codes);
    assert.equal(await evaluate('byId("totals").textContent'), "2 cazuri · 1 preluat");
    assert.equal(await evaluate("radio.selections"), 0);
    if (withRadio) {
      await evaluate('byId("relay").click()');
      await until('byId("bluetooth").className === "good"');
    }
    await exchange(1);
    await load(() => evaluate('byId("reset").click()'));
    assert.notDeepEqual(await evaluate(readCodes), codes);
    assert.equal(await evaluate('document.querySelectorAll(".case").length'), 0);
  });
}

for (const chosen of [0, 1]) test("Consola Mac BLE · preluare " + "AB"[chosen] + " fără canal IP", async t => {
  const { evaluate, until, load } = await browser(t, "mac");
  const codes = await evaluate('[0,1].map(i=>byId("code"+i).textContent.replaceAll(" ",""))');
  const phones = codes.map(c => new Mesh.Phone(c));
  await Promise.all(phones.map(p => p.send(1, 0)));
  const emit = data => evaluate("void voostRadio(" + JSON.stringify(data) + ")");
  const action = () => evaluate("radio.logs.splice(0)");
  await evaluate('byId("relay").click()');
  assert.deepEqual(await action(), [{ action: "start" }]);
  await emit({ state: "Conectat", generation: 1 });
  await until('byId("bluetooth").className === "good"');
  async function exchange(generation, taken) {
    for (const slot of [1, 0]) {
      await emit({ generation, slot, packet: phones[slot].outgoing() });
      await until("radio.logs.length===1");
      const [reply] = await action();
      assert.equal(reply.action, "send");
      assert.equal(reply.slot, slot);
      assert.equal(reply.generation, generation);
      assert.equal(await phones[1 - slot].confirm(reply.packet), false);
      await phones[slot].confirm(reply.packet);
      assert.notEqual(phones[slot].state.received, null);
      assert.equal(phones[slot].state.taken !== null, taken === slot);
    }
    assert.equal(await evaluate('document.querySelectorAll(".case").length'), 2);
    assert.equal(await evaluate("radio.calls"), 0);
  }
  await exchange(1, null);
  await emit({ generation: 2, state: "Reîncerc conectarea" });
  await evaluate('[...document.querySelectorAll(".case button")].find(b => b.textContent.includes("cazul ' + "AB"[chosen] + '")).click()');
  await emit({ generation: 3, state: "Conectat" });
  await emit({ generation: 1, slot: 0, packet: phones[0].outgoing() });
  await emit({ generation: 3, slot: 0, packet: phones[1].outgoing() });
  await wait(60);
  assert.deepEqual(await action(), []);
  await exchange(3, chosen);
  await evaluate('byId("relay").click()');
  assert.deepEqual(await action(), [{ action: "stop" }]);
  await load(() => evaluate("location.reload()"));
  assert.equal(await evaluate('byId("totals").textContent'), "2 cazuri · 1 preluat");
  assert.equal(await evaluate("radio.calls"), 0);
  await load(() => evaluate('byId("reset").click()'));
  assert.equal(await evaluate('document.querySelectorAll(".case").length'), 0);
  assert.equal(await evaluate("radio.calls"), 0);
});

for (const chosen of [0, 1]) test("Proiecția Mac BLE · preluare imediată " + "AB"[chosen] +
    " și recuperare după răspuns pierdut", { timeout: 15000 }, async t => {
  const { evaluate, until, load } = await browser(t, "mac", "/mentor#bluetooth");
  const codes = await evaluate('[0,1].map(i=>byId("code"+i).textContent.replaceAll(" ",""))');
  const phones = codes.map(c => new Mesh.Phone(c));
  const other = 1 - chosen;
  const generation = 1;
  const emit = data => evaluate("void voostRadio(" + JSON.stringify({ generation, ...data }) + ")");
  const action = () => evaluate("radio.logs.splice(0)");
  const checkPublic = async () => {
    assert.equal(await evaluate('!!document.querySelector("link[href=\'/mentor.css\']").sheet'), true);
    assert.equal(await evaluate('!!document.querySelector(".notice")'), true);
    assert.equal(await evaluate('[...document.querySelectorAll(".codes, details")].every(e=>!e.getClientRects().length)'), true);
    assert.equal(await evaluate('document.body.innerText.includes("16 cifre")'), false);
    assert.equal(await evaluate('byId("status").textContent.includes("Doar Bluetooth")'), true);
    assert.equal(await evaluate("radio.calls"), 0);
  };
  await checkPublic();
  await evaluate('byId("relay").click()');
  assert.deepEqual(await action(), [{ action: "start" }]);
  await emit({ state: "Conectat" });
  await until('byId("bluetooth").className === "good"');
  async function response(slot) {
    await until("radio.logs.length===1");
    const [frame] = await action();
    assert.equal(frame.action, "send");
    assert.equal(frame.generation, generation);
    assert.equal(frame.slot, slot);
    assert.equal(await phones[1 - slot].confirm(frame.packet), false);
    return frame.packet;
  }
  await Promise.all(phones.map(p => p.send(1, 0)));
  for (const slot of [other, chosen]) {
    await emit({ slot, packet: phones[slot].outgoing() });
    assert.equal(await phones[slot].confirm(await response(slot)), true);
    assert.notEqual(phones[slot].state.received, null);
    assert.equal(phones[slot].state.taken, null);
    if (slot === other) await evaluate("scrollTo(0, document.body.scrollHeight)");
  }
  const first = 'document.querySelector(".case h3").textContent';
  assert.equal(await evaluate(first), "Caz " + "AB"[chosen] + " · #2");
  assert.equal(await evaluate('document.querySelectorAll(".latest").length'), 1);
  assert.equal(await evaluate("scrollY"), 0);
  assert.equal(await evaluate('byId("totals").textContent'), "2 cazuri · 0 preluate");
  assert.deepEqual(await action(), []);
  const copy = new Mesh.Phone(codes[chosen], phones[chosen].state);
  await evaluate('document.querySelector(".case button").click()');
  // No retransmission yet. Only the copy gets the first answer.
  assert.equal(await copy.confirm(await response(chosen)), true);
  assert.notEqual(copy.state.taken, null);
  assert.equal(phones[chosen].state.taken, null);
  assert.equal(await evaluate(first), "Caz " + "AB"[other] + " · #1");
  assert.equal(await evaluate('document.querySelectorAll(".latest").length'), 1);
  assert.equal(await evaluate('document.querySelector(".latest").closest(".case").querySelector("h3").textContent'),
    "Caz " + "AB"[chosen] + " · #2");
  for (const slot of [chosen, other]) {
    await emit({ slot, packet: phones[slot].outgoing() });
    await phones[slot].confirm(await response(slot));
    assert.equal(phones[slot].state.taken !== null, slot === chosen);
  }
  assert.equal(await evaluate('byId("totals").textContent'), "2 cazuri · 1 preluat");
  await checkPublic();
  await load(() => evaluate("location.reload()"));
  assert.equal(await evaluate('byId("totals").textContent'), "2 cazuri · 1 preluat");
  assert.equal(await evaluate(first), "Caz " + "AB"[other] + " · #1");
  await checkPublic();
});

for (const chosen of [0, 1]) test("Chrome separat · hartă, listă, reconectare și preluare exclusivă " +
    "AB"[chosen], {timeout: 26000}, async t => {
  const app = await browser(t, "publisher", "/mentor#bluetooth");
  const codes = await app.evaluate('[0,1].map(i=>byId("code"+i).textContent.replaceAll(" ",""))');
  const phones = codes.map(c => new Mesh.Phone(c));
  const emit = data => app.evaluate("void voostRadio(" + JSON.stringify({ generation: 1, ...data }) + ")");
  const action = () => app.evaluate("radio.logs.splice(0)");
  await app.evaluate('byId("relay").click()');
  assert.deepEqual(await action(), [{action: "start"}]);
  await emit({state: "Conectat"});
  const map = await browser(t, "map", "/harta#bluetooth");
  const list = await browser(t, "display", "/chrome#bluetooth");
  await map.until('byId("radio").className === "ok" && byId("openCount").textContent === "0"');
  for (const display of [list, map]) {
    assert.equal(await display.evaluate('localStorage.length'), 0);
    assert.equal(await display.evaluate('document.body.innerText.includes("16 cifre")'), false);
    assert.equal(await display.evaluate('typeof window.voostRadio'), "undefined");
  }
  assert.ok(await map.evaluate('byId("take").hidden'));
  async function response(slot) {
    await app.until("radio.logs.length===1");
    const [frame] = await action();
    assert.equal(frame.action, "send");
    assert.equal(frame.slot, slot);
    assert.equal(await phones[1 - slot].confirm(frame.packet), false);
    return frame.packet;
  }
  for (const slot of [0, 1]) {
    const point = chosen === 0 || slot === 1 ? {x: 21, y: 10, quality: 1} : null;
    await phones[slot].send(0, slot, point);
    await emit({slot, packet: phones[slot].outgoing()});
    assert.ok(await phones[slot].confirm(await response(slot)));
    await map.until('byId("caseName").textContent === "Caz ' + "AB"[slot] + ' · #' + (slot + 1) + '"');
    assert.ok(await map.evaluate('byId("geoMarker").hidden'));
    assert.equal(await map.evaluate('byId("landmark").textContent'), "");
    assert.equal(await map.evaluate('byId("location").textContent'), "");
    assert.equal(await map.evaluate('document.body.innerText.includes("Licurici")'), false);
    if (slot === 0) await map.evaluate('window.oldButton=byId("take")');
  }
  await map.evaluate("oldButton.click()");
  assert.deepEqual(await action(), []);
  await list.until('document.querySelectorAll(".case button").length===2');
  await map.until('byId("openCount").textContent==="2"');
  if (chosen === 0) {
    assert.ok(await map.evaluate('byId("geoMarker").hidden'));
    await map.evaluate('document.querySelectorAll(".item")[1].click()');
    assert.equal(await map.evaluate('byId("caseName").textContent'), "Caz A · #1");
  }
  await emit({slot: 0, packet: phones[0].outgoing()});
  assert.equal(await phones[0].confirm(await response(0)), false);
  assert.deepEqual(await action(), []);
  // No operator action and no new case on a repeated alert or stale snapshot.
  await app.evaluate('radio.pause = true');
  await map.until('byId("take").disabled && byId("radio").textContent.includes("indisponibilă")');
  await list.until('[...document.querySelectorAll(".case button")].every(b=>b.disabled)');
  await app.evaluate('radio.pause = false');
  await map.until('!byId("take").disabled');
  await list.until('!document.querySelector(".case button").disabled');
  assert.deepEqual(await action(), []);
  if (chosen === 0) await map.evaluate('byId("take").click()');
  else await list.evaluate('document.querySelector(".case button").click()');
  assert.ok(await phones[chosen].confirm(await response(chosen)));
  await map.until('byId("total").textContent === "2 cazuri · 1 preluat"');
  await list.until('byId("totals").textContent === "2 cazuri · 1 preluat"');
  await map.until('!byId("taken").hidden && byId("take").hidden');
  if (chosen === 0) await map.size(1440,860,"legacy");
  for (const slot of [0, 1]) assert.equal(phones[slot].state.taken !== null, slot === chosen);
  await map.load(() => map.evaluate("location.reload()"));
  assert.equal(await map.evaluate('byId("openCount").textContent'), "1");
  assert.deepEqual(await action(), []);
  for (const part of [app,list,map]) assert.equal(await part.evaluate("radio.calls"), 0);
});


// WGS84 de probă, fără citirea poziției calculatorului sau telefonului.
for (const chosen of [0, 1]) test("Recepție geografică · străzi, revenire și alegere " +
  "AB"[chosen], {timeout: 30000}, async t => {
  const app = await browser(t, "publisher", "/mentor#bluetooth");
  const codes = await app.evaluate('[0,1].map(i=>byId("code"+i).textContent.replaceAll(" ",""))');
  const phones = codes.map(c => new Mesh.Phone(c));
  const emit = data => app.evaluate("void voostRadio(" + JSON.stringify({generation:1,...data}) + ")");
  const action = () => app.evaluate("radio.logs.splice(0)");
  await app.evaluate('byId("relay").click()');
  assert.deepEqual(await action(), [{action:"start"}]);
  await emit({state:"Conectat"});
  const map = await browser(t, "map", "/harta#bluetooth");
  await map.until('byId("radio").className === "ok" && byId("openCount").textContent === "0"');
  const coverage = await map.evaluate("globalThis.offlineBounds");
  const point = {lat:44.43565, lon:26.10255, accuracy:22, ageMs:1750};
  const covered = coverage && point.lon >= coverage[0] && point.lat >= coverage[1] &&
    point.lon <= coverage[2] && point.lat <= coverage[3];
  if (covered) {
    await map.until('document.querySelector("#streets canvas") && !byId("mapCredit").hidden');
    await map.size(1440,860,"overview");
  }
  async function response(slot) {
    await app.until("radio.logs.length===1");
    const [frame] = await action();
    assert.equal(frame.action, "send");
    assert.equal(frame.slot, slot);
    assert.equal(await phones[1 - slot].confirm(frame.packet), false);
    return frame.packet;
  }
  async function send(slot, fix, n) {
    const phone = phones[slot] = new Mesh.Phone(codes[slot]);
    assert.ok(await phone.sendGeo(slot, fix));
    await emit({slot,packet:phone.outgoing()});
    assert.ok(await phone.confirm(await response(slot)));
    await map.until('byId("caseName").textContent.endsWith("#' + n + '")');
    assert.equal(await map.evaluate('document.body.innerText.includes("Licurici")'), false);
  }
  await send(0,point,1);
  assert.equal(await map.evaluate('byId("landmark").textContent'), "44.435650, 26.102550");
  assert.ok(await map.evaluate('byId("location").textContent.includes("2 s")'));
  const centered = '(()=>{const a=byId("streets").getBoundingClientRect(),b=document.querySelector(".geo-point").getBoundingClientRect();return b.width>0&&Math.abs(a.x+a.width/2-b.x-b.width/2)<2&&Math.abs(a.y+a.height/2-b.y-b.height/2)<2})()';
  if (covered) {
    await map.until(centered);
    await map.until('performance.getEntriesByType("resource").some(r=>r.name.endsWith(".pbf")&&r.decodedBodySize>1000)');
    await map.size(1440,860,"geo");
    const diameter = 'parseFloat(byId("geoMarker").style.getPropertyValue("--diameter"))';
    const width = await map.evaluate(diameter);
    assert.ok(width>0);
    await map.evaluate('byId("geoMinus").click()');
    await map.until(diameter+"<"+width*.55);
    await map.size(1440,860,"zoom-out");
    await map.evaluate('byId("geoHome").click()');
    await map.until(centered);
    await map.until(diameter+">="+width*.99);
  } else {
    assert.ok(await map.evaluate('byId("geoMarker").hidden && !byId("geoFallback").hidden'));
  }
  await send(1,chosen ? null : point,2);
  if (chosen) {
    assert.ok(await map.evaluate('byId("geoMarker").hidden && byId("geoFallback").hidden && byId("mapPrivacy").hidden'));
    for (const id of ["landmark", "location", "mapInfo", "fallbackTitle", "fallbackNote"]) {
      assert.equal(await map.evaluate('byId("' + id + '").textContent'), "");
    }
    assert.equal(await map.evaluate('document.body.innerText.includes("Fără locație")'), false);
    await map.size(1440,860,"no-point");
  } else if (covered) {
    assert.equal(await map.evaluate('byId("geoFlag").textContent'), "SOS #2 · +1");
    for (const [w,h] of [[320,640],[390,844],[1024,680],[1280,720],[1440,860]]) {
      await map.size(w,h,"pair");
      await map.until(centered);
      if (w >= 1024) assert.ok(await map.evaluate('byId("take").getBoundingClientRect().bottom<=innerHeight'));
    }
  }
  await map.evaluate('document.querySelectorAll("#queue .item")['+(1-chosen)+'].click()');
  await map.evaluate('byId("take").click()');
  assert.ok(await phones[chosen].confirm(await response(chosen)));
  await map.until('byId("total").textContent==="2 cazuri · 1 preluat"');
  await map.until('!byId("taken").hidden && byId("take").hidden');
  if (!chosen) await map.size(1440,860,"geo-taken");
  for (const slot of [0,1]) assert.equal(phones[slot].state.taken!==null, slot===chosen);
  await map.load(()=>map.evaluate("location.reload()"));
  await map.until('byId("openCount").textContent==="1"');
  await map.evaluate('byId("history").open=true;document.querySelector("#past .item").click()');
  assert.ok(await map.evaluate('byId("taken").textContent.includes("Preluat")'));
  assert.equal(await map.evaluate('byId("landmark").textContent'),chosen ? "" : "44.435650, 26.102550");
  await send(chosen,{...point,lat:-43.6,lon:172.6},3);
  assert.equal(await map.evaluate('byId("landmark").textContent'),"-43.600000, 172.600000");
  assert.ok(await map.evaluate('byId("geoMarker").hidden && !byId("geoFallback").hidden'));
  assert.deepEqual(await action(),[]);
  assert.equal(await map.evaluate("localStorage.length"),0);
  assert.equal(await map.evaluate("performance.getEntriesByType('resource').filter(r=>r.name.startsWith('http')&&!r.name.startsWith(location.origin+'/')).length"),0);
  for(const part of [app,map]) assert.equal(await part.evaluate("radio.calls"),0);
});
