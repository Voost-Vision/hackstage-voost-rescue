"use strict";

// Real web endpoints and Swift fragments. Mock WebKit's message handler, the
// relay and a shared clock. No wall-clock latency or Bluetooth is measured.
const assert = require("node:assert/strict");
const { execFileSync } = require("node:child_process");
const { existsSync, readFileSync } = require("node:fs");
const { runInNewContext } = require("node:vm");
require("../../web/mesh.js");

const swift = readFileSync(__dirname + "/../Voost/VoostApp.swift", "utf8");
const [, script] = swift.match(/static let script = """([\s\S]*?)"""/);
let message;
const window = { webkit: { messageHandlers: { voost: { postMessage(body) { message = body; } } } } };
runInNewContext(script, { window });
assert.equal(window.Voost.ios, true);
for (const role of [0, 1, 2, -1]) {
  assert.equal(window.Voost.configure(role), undefined);
  assert.equal(message.role, role);
}

// Exercise the shared page's boot path when the web UI is present. The DOM
// here only records text, so this cannot check layout or WebKit permissions.
function checkStartup(codes) {
  const file = __dirname + "/../../web/app.js";
  if (!existsSync(file)) {
    console.log("Omis · proba de pornire necesită web/app.js");
    return;
  }
  const app = readFileSync(file, "utf8");
  function boot(session, port) {
    const elements = {};
    const context = {
      Mesh, crypto, webkit: window.webkit, addEventListener() {},
      localStorage: { getItem: () => JSON.stringify(session) },
      setInterval() {},
      document: {
        addEventListener() {},
        querySelector: () => ({ classList: { toggle() {} } }),
        getElementById: id => elements[id] ??= { classList: { toggle() {} }, dataset: { x: "12", y: "19" }, toggleAttribute() {}, setAttribute() {} }
      }
    };
    context.window = context;
    message = null;
    runInNewContext(script, context);
    runInNewContext(readFileSync(__dirname + "/../../web/orbit.js", "utf8"), context);
    runInNewContext(app, context);
    assert.equal(message?.role, port);
    assert.equal(typeof context.meshFrame, "function");
    assert.equal(typeof context.meshLink, "function");
    assert.equal(elements.error.hidden, true);
    return elements.app.innerHTML;
  }
  const picker = boot({}, -1);
  assert.match(picker, /data-role="phone"/);
  assert.match(picker, /data-role="desk"/);
  assert.match(picker, /data-role="relay"/);
  assert.match(picker, /Permite retransmiterea/);
  assert.doesNotMatch(picker, /data-role="combined"/);
  window.Voost.setRelay(true);
  assert.equal(message.enabled, true);
  window.Voost.setRoute("http://127.0.0.1:8787");
  assert.equal(message.endpoint, "http://127.0.0.1:8787");
  boot({ role: "desk", codes }, 2);
  codes.forEach((code, port) => boot({ role: "phone", code }, port));
  console.log("OK · pornire app.js cu puntea iOS și DOM simulat, roluri A, B și dispecerat");
}

function through(port, slot, packet) {
  message = null;
  assert.equal(window.Voost.send(port, slot, packet), undefined);
  assert.equal(message.port, port);
  assert.equal(message.slot, slot);
  assert.equal(message.packet, packet);
  return execFileSync(process.argv[2], [String(port), String(slot), packet], { encoding: "ascii" }).trim();
}

async function exercise() {
  let clock = 0;
  const now = () => clock;
  const codes = [Mesh.newCode(0), Mesh.newCode(1)];
  checkStartup(codes);
  const phones = codes.map(code => new Mesh.Phone(code, null, undefined, now));
  const [a, b] = phones;
  const desk = new Mesh.Desk(codes, [], undefined, now);
  const retry = slot => desk.receive(slot, through(slot, slot, phones[slot].outgoing()));
  await Promise.all(phones.map(phone => phone.send(0, 0)));
  clock = 2000;
  assert.equal(desk.state.length, 0);
  assert.equal(a.state.received, null);
  const first = await retry(0);
  const second = await retry(1);
  assert.equal(desk.state.length, 2);

  clock = 3000;
  assert.equal(await a.confirm(through(2, 0, first)), true);
  assert.equal(b.state.received, null);
  assert.equal(await b.confirm(through(2, 1, second)), true);
  assert.equal(a.state.taken, null);
  clock = 6000; // Relay unavailable. The operator takes only A.
  assert.equal(desk.take(desk.state[0].id, 0), true);
  assert.equal(a.state.taken, null);
  assert.equal(b.state.taken, null);

  clock = 9000;
  const taken = through(2, 0, await retry(0));
  assert.equal(await b.confirm(taken), false);
  assert.equal(await a.confirm(taken), true);
  assert.equal(await a.confirm(through(2, 0, first)), false);
  assert.equal(await b.confirm(through(2, 1, await retry(1))), false);
  assert.equal(desk.state.length, 2);
  assert.deepEqual(phones.map(p => [p.state.received, p.state.taken]), [[3000, 9000], [3000, null]]);
  assert.equal(a.outgoing(), null);
  clock = Mesh.windowMs;
  assert.equal(b.outgoing(), null);
  assert.equal(b.state.stops.length, 1);
  assert.equal(desk.state.length, 2);
  console.log("OK · simulare cu două alerte, primire A și B, preluare doar A, fără caz duplicat");
}

exercise().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
