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

// Injectat exclusiv în proba automată. Niciun apel către Bluetooth fizic.
function simulation(withRadio) {
  window.byId = id => document.getElementById(id);
  window.confirm = () => true;
  document.addEventListener("DOMContentLoaded", () => {
    document.querySelector(".labels span").textContent = withRadio ? "SIMULARE BLE" : "SIMULARE IP";
  });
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

async function browser(t, withRadio) {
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
    await until('byId("status").className === "good" && !byId("reset").disabled');
  }
  const { targetId } = await send("Target.createTarget", { url: "about:blank" });
  ({ sessionId } = await send("Target.attachToTarget", { targetId, flatten: true }));
  await send("Page.enable");
  await send("Runtime.enable");
  await send("Page.addScriptToEvaluateOnNewDocument", { source: `(${simulation})(${withRadio})` });
  await load(() => send("Page.navigate", { url: deskURL }));
  return { evaluate, until, load };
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
