"use strict";

// Probă locală în Chrome cu profil temporar. Nu selectează dispozitive Bluetooth.
const test = require("node:test");
const assert = require("node:assert/strict");
const { spawn } = require("node:child_process");
const fs = require("node:fs");
const path = require("node:path");
const { pathToFileURL } = require("node:url");
const { setTimeout: wait } = require("node:timers/promises");
const { EventEmitter, once } = require("node:events");

const desktop = path.resolve(__dirname, "..");
const home = pathToFileURL(path.join(desktop, "index.html")).href;
const build = path.join(desktop, "build");

async function chrome(t) {
  fs.mkdirSync(build, { recursive: true });
  const dir = fs.mkdtempSync(path.join(build, "test-"));
  const child = spawn(process.env.CHROME || "google-chrome", [
    "--headless", "--no-first-run", "--no-default-browser-check",
    "--disable-background-networking", "--disable-sync", "--disable-dev-shm-usage",
    "--remote-debugging-pipe", "--user-data-dir=" + dir, "about:blank"
  ], { stdio: ["ignore", "ignore", "ignore", "pipe", "pipe"] });
  let id = 0;
  let buffer = "";
  const pending = new Map();
  const events = new EventEmitter();
  const exceptions = [];
  child.stdio[4].setEncoding("utf8").on("data", data => {
    const chunks = (buffer + data).split("\0");
    buffer = chunks.pop();
    for (const chunk of chunks) {
      const msg = JSON.parse(chunk);
      if (msg.method) events.emit(msg.method);
      if (msg.method === "Runtime.exceptionThrown") {
        exceptions.push(msg.params.exceptionDetails.exception?.description);
      }
      pending.get(msg.id)?.(msg);
      pending.delete(msg.id);
    }
  });
  const ended = new Promise(resolve => {
    child.once("exit", resolve);
    child.once("error", resolve);
  });
  t.after(async () => {
    if (child.exitCode === null) child.kill();
    await ended;
    fs.rmSync(dir, { recursive: true, force: true, maxRetries: 3 });
    assert.deepEqual(exceptions, []);
  });
  let sessionId;
  async function send(method, params = {}) {
    const request = { id: ++id, method, params, sessionId };
    const reply = new Promise(resolve => pending.set(request.id, resolve));
    child.stdio[3].write(JSON.stringify(request) + "\0");
    const msg = await Promise.race([reply, ended]);
    if (!msg || msg instanceof Error) throw msg || new Error("Chrome s-a oprit");
    if (msg.error) throw new Error(msg.error.message);
    return msg.result;
  }
  const { targetId } = await send("Target.createTarget", { url: "about:blank" });
  ({ sessionId } = await send("Target.attachToTarget", { targetId, flatten: true }));
  await send("Runtime.enable");
  await send("Page.enable");
  async function evaluate(expression) {
    const result = await send("Runtime.evaluate", { expression, returnByValue: true, awaitPromise: true });
    if (result.exceptionDetails) throw new Error(result.exceptionDetails.exception?.description);
    return result.result.value;
  }
  async function navigate(action) {
    const loaded = once(events, "Page.loadEventFired", { signal: AbortSignal.timeout(8000) });
    await Promise.all([loaded, action()]);
  }
  return { send, evaluate, navigate };
}

async function consolePage(t) {
  const { send, evaluate, navigate } = await chrome(t);
  const el = selector => 'document.querySelector(' + JSON.stringify(selector) + ')';
  const content = selector => evaluate(el(selector) + ".textContent.trim()");
  async function until(condition) {
    for (let i = 0; i < 100; i++) {
      if (await evaluate(condition)) return;
      await wait(35);
    }
    assert.fail(condition + " — " + await evaluate("document.body.innerText"));
  }
  const ready = () => until('document.querySelector("#radio")?.dataset.state && document.querySelector("#error").hidden');
  async function press(key) {
    const code = { Tab: 9, Enter: 13, Escape: 27 }[key];
    for (const type of ["keyDown", "keyUp"]) {
      const text = type === "keyDown" && key === "Enter" ? "\r" : "";
      await send("Input.dispatchKeyEvent", { type, key, code: key, text, windowsVirtualKeyCode: code });
    }
  }
  async function activate(selector) {
    for (let i = 0; i < 25; i++) {
      if (await evaluate("document.activeElement === " + el(selector))) return press("Enter");
      await press("Tab");
    }
    assert.fail("Nu ajung cu Tab la " + selector);
  }
  async function capture(name, width = 1360) {
    await send("Emulation.setDeviceMetricsOverride", { width, height: 900, deviceScaleFactor: 1, mobile: false });
    assert.ok(await evaluate("document.documentElement.scrollWidth <= innerWidth"), "Depășire la " + width);
    if (process.env.CAPTURE) {
      const { data } = await send("Page.captureScreenshot", { captureBeyondViewport: true });
      fs.writeFileSync(path.join(build, name + ".png"), Buffer.from(data, "base64"));
    }
  }

  return { send, evaluate, until, ready, press, activate, capture, content, el, navigate };
}

test("Chrome local, confirmări din tastatură și separarea simulării", { timeout: 30000 }, async t => {
  const { send, evaluate, until, ready, press, activate, capture, content, el, navigate } = await consolePage(t);
  await navigate(() => send("Page.navigate", { url: home }));
  await ready();
  await capture("start");
  await activate("#setup summary");
  assert.ok(await evaluate(el("#setup") + ".open"));
  assert.match(await content("#code-a"), /^1\d{3}( \d{4}){3}$/);
  assert.match(await content("#code-b"), /^2\d{3}( \d{4}){3}$/);
  const saved = "localStorage.getItem(Station.key)";
  const original = await evaluate(saved);
  // Generează local un caz fictiv cu modulul comun pentru a proba restaurarea.
  await evaluate(`(async () => {
    const desk = new Station(localStorage);
    const phone = new Mesh.Phone(desk.codes[1]);
    await phone.send(2, 0);
    await desk.receive(1, phone.outgoing());
  })()`);
  const withCase = await evaluate(saved);
  assert.notEqual(withCase, original);

  await activate("#mode");
  await until('document.querySelectorAll(".phone").length === 2');
  assert.equal(await content(".simulated"), "SIMULARE");
  await activate(".phone:first-of-type button");
  await activate(".phone:last-of-type button");
  await until('[...document.querySelectorAll(".phone p")].every(p => p.textContent === "Primire neconfirmată")');
  assert.equal(await content("#all span"), "0");
  await activate("#connect");
  await until('[...document.querySelectorAll(".phone p")].every(p => p.textContent === "Primire confirmată")');
  await activate("#connect");
  assert.equal(await content("#link"), "Oprit");
  await activate("#cases li:last-child button");
  await until('document.activeElement.value === "cancel"');
  await press("Escape");
  assert.equal(await content("#taken span"), "0");
  await activate("#cases li:last-child button");
  await activate("#approve");
  await until('document.querySelector("#taken span").textContent === "1"');
  assert.equal(await content(".phone:last-of-type p"), "Primire confirmată");
  await capture("simulare");
  await activate("#connect");
  await until('document.querySelector(".phone:last-of-type p").textContent === "Preluare confirmată"');
  assert.equal(await content(".phone:first-of-type p"), "Primire confirmată");
  assert.equal(await content("#all span"), "2");
  await activate("#taken");
  assert.equal(await content("#cases .phone-label"), "Telefon B");
  await capture("ingust", 360);
  await capture("rezultat");
  await activate("#mode");
  await until('document.querySelector("#all span")?.textContent === "1"');
  assert.equal(await evaluate(saved), withCase);
  assert.equal(await content("#cases .phone-label"), "Telefon B");
  await activate("#cases button");
  await activate("#approve");
  await until('document.querySelector("#taken span").textContent === "1"');
  await evaluate("window.beforeReload = true");
  await navigate(() => send("Page.reload"));
  await until('!window.beforeReload && document.querySelector("#taken span")?.textContent === "1" && !document.querySelector("#reset").disabled');
  await activate("#reset");
  await press("Escape");
  assert.equal(await content("#taken span"), "1");
  await activate("#reset");
  await navigate(() => activate("#approve"));
  await until('document.querySelector("#all span")?.textContent === "0" && !document.querySelector("#reset").disabled');
  const current = JSON.parse(await evaluate(saved));
  assert.notDeepEqual(current.codes, JSON.parse(original).codes);
  assert.deepEqual(current.cases, []);
});

async function connectedConsole(t) {
  const server = spawn(process.env.PYTHON || "python3", [path.join(desktop, "serve.py"), "0"]);
  t.after(() => server.kill());
  const url = await new Promise((resolve, reject) => {
    server.once("error", reject);
    server.once("exit", () => reject(new Error("Serverul local s-a oprit")));
    server.stdout.once("data", data => resolve(data.toString().trim()));
  });
  assert.match(url, /^http:\/\/127\.0\.0\.1:\d+\/desktop\/$/);
  assert.equal((await fetch(new URL("../README.md", url))).status, 404);
  const page = await consolePage(t);
  const { send, evaluate, until, ready, activate, content, navigate } = page;
  await send("Page.addScriptToEvaluateOnNewDocument", { source: `
    const reader = new EventTarget();
    reader.startNotifications = async () => {};
    const device = new EventTarget();
    const writes = [];
    const writer = { async writeValueWithResponse(part) { writes.push(part); } };
    device.gatt = {
      async connect() { return this; },
      disconnect() { device.dispatchEvent(new Event("gattserverdisconnected")); },
      async getPrimaryService() {
        return { async getCharacteristic(id) { return id.startsWith("63c31e01") ? writer : reader; } };
      }
    };
    Object.defineProperty(navigator, "bluetooth", { value: { async requestDevice() { return device; } } });
    function transmit(phone) {
      for (const part of DesktopBLE.fragments(phone.slot, phone.outgoing())) {
        reader.value = new DataView(part.buffer);
        reader.dispatchEvent(new Event("characteristicvaluechanged"));
      }
    }
    function confirmReply(phone) {
      const assembler = new DesktopBLE.Assembler();
      const last = writes.slice(-4).map(b => assembler.push(new DataView(b.buffer))).at(-1);
      return phone.confirm(last.packet);
    }
  ` });
  await navigate(() => send("Page.navigate", { url }));
  await ready();
  await activate("#connect");
  await until("writes.length === 1");
  assert.equal(await content("#link"), "Conectat");
  assert.deepEqual(await evaluate("[...writes[0]]"), [240, 2]);
  return page;
}

test("Chrome pe 127.0.0.1, releu GATT simulat în pagina consolei", { timeout: 30000 }, async t => {
  const { evaluate, until, activate, content } = await connectedConsole(t);
  await evaluate(`(async () => {
    const codes = JSON.parse(localStorage.getItem(Station.key)).codes;
    window.participant = new Mesh.Phone(codes[0]);
    await participant.send(0, 0);
    transmit(participant);
  })()`);
  await until("writes.length === 5");
  assert.ok(await evaluate("confirmReply(participant)"));
  assert.equal(await evaluate("participant.state.taken"), null);
  await activate("#connect");
  await activate("#cases button");
  await activate("#approve");
  await until('document.querySelector("#taken span").textContent === "1"');
  assert.equal(await evaluate("participant.state.taken"), null);
  await activate("#connect");
  await until("writes.length === 6");
  await evaluate("transmit(participant)");
  await until("writes.length === 10");
  assert.ok(await evaluate("confirmReply(participant)"));
  assert.ok(await evaluate("participant.state.taken"));
  assert.equal(await content("#all span"), "1");
});

test("Chrome · poziția ajunge în timpul confirmării și rămâne după reîncărcare", { timeout: 30000 }, async t => {
  const { send, evaluate, until, ready, activate, content, navigate } = await connectedConsole(t);
  await evaluate(`(async () => {
    const codes = JSON.parse(localStorage.getItem(Station.key)).codes;
    window.now = Date.now();
    window.participant = new Mesh.Phone(codes[0], null, undefined, () => now);
    await participant.sendGeo(0, null, {allowLateGeo:true});
    transmit(participant);
  })()`);
  await until("writes.length === 5");
  assert.ok(await evaluate("confirmReply(participant)"));
  assert.equal(await evaluate("participant.state.taken"), null);
  assert.ok(await evaluate('document.querySelector(".place").hidden'));
  const notice = await content("#notice");
  await activate("#cases button");
  assert.doesNotMatch(await content("#description"), /poziție|locație/i);
  assert.ok(await evaluate(`(async () => {
    const fix = {lat:44.123456, lon:26.123456, accuracy:9.9, ageMs:900};
    now += 7000;
    if (!await participant.addLateGeo(fix)) return false;
    transmit(participant);
    return true;
  })()`));
  await until("writes.length === 9");
  assert.ok(await evaluate("confirmReply(participant)"));
  assert.ok(await evaluate("participant.state.lateGeoConfirmed"));
  assert.equal(await content("#notice"), notice);
  assert.match(await content("#description"), /Poziție după SOS/);
  assert.match(await content("#cases .place"), /44\.123456, 26\.123456/);
  await activate("#approve");
  await until('document.querySelector("#taken span").textContent === "1"');
  assert.equal(await evaluate("participant.state.taken"), null);
  await evaluate("transmit(participant)");
  await until("writes.length === 13");
  assert.ok(await evaluate("confirmReply(participant)"));
  assert.ok(await evaluate("participant.state.taken"));
  assert.equal(await content("#all span"), "1");
  await navigate(() => send("Page.reload"));
  await ready();
  assert.equal(await content("#taken span"), "1");
  assert.match(await content("#cases .place"), /Poziție după SOS/);
  assert.doesNotMatch(await content("#cases .place"), /locul SOS|la SOS/i);
});
