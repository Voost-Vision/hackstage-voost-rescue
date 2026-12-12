"use strict";

const assert = require("node:assert/strict");
const { before, after, test } = require("node:test");
const bridge = require("./bridge.cjs");
require("../../../web/mesh.js");

let lab;
before(() => { lab = bridge(); });
after(async () => { if (lab) await lab.close(); });

const service = "63c31e00-0b15-4f20-99e9-2b473c4e6300";
const labels = ["123", "132", "213", "231", "312", "321"];
const starts = ["LMR", "LRM", "MLR", "MRL", "RLM", "RML"];
const slots = [0, 1];

function values(events, device, event) {
  return events.filter(e => e.device === device && e.event === event).map(e => e.data.join(" "));
}
function devices(events, event) {
  return events.filter(e => e.event === event).map(e => e.device);
}

// Compare observations from both sides of each connection. The expected
// topology is a fixture, independent of the product's scoring algorithm.
function checkDiscovery(events, echo, scenario) {
  const parent = { M: "R", L: scenario.parent || "M" };
  const path = {};
  const mode = echo ? "71" : "72";
  for (const id of "RML") {
    const ads = values(events, id, "ad");
    assert.equal(ads.length, 1, id + " must advertise once");
    const [uuid, route] = ads[0].split(" ");
    assert.equal(uuid, service);
    const bytes = route.replaceAll("-", "");
    assert.equal(bytes.slice(0, 8), "56524d" + mode);
    if (id !== "R") assert.deepEqual(values(events, id, "connect"), [parent[id]], "Parent of " + id);
    const inherited = id === "R" ? mode : path[parent[id]];
    const end = 6 + inherited.length + 8;
    path[id] = bytes.slice(6, end);
    assert.ok(path[id].startsWith(inherited), id + " advertised a different route from its parent");
    assert.notEqual(path[id].slice(-8), "00000000");
    assert.equal(bytes.slice(end), "0".repeat(32 - end));
    if (id === "R") continue;
    assert.deepEqual(values(events, id, "registered"), [parent[id] + " f004" + inherited]);
    const depth = (path[id].length - 2) / 8;
    assert.deepEqual(values(events, id, "route"), ["depth_" + depth]);
    const at = event => events.findIndex(e => e.device === id && e.event === event);
    assert.ok(at("registered") < at("route") && at("route") < at("ad"), id + " announced too early");
  }
  assert.equal(new Set(Object.values(path).map(p => p.slice(-8))).size, 3);
  assert.deepEqual(values(events, "R", "connect"), []);
  assert.ok(values(events, "M", "saw").includes("R 2"));
  const expected = scenario.order === "first" ? ["R 2", "M 2"] : ["M 2", "R 2"];
  assert.deepEqual(values(events, "L", "saw"), scenario.direct ? expected : ["M 2"]);
  for (const id of echo ? "P" : "AB") {
    assert.deepEqual(values(events, id, "registered"), ["L f00" + (echo ? 4 : "AB".indexOf(id))]);
    assert.deepEqual(values(events, id, "status").slice(-1), ["ready"]);
  }
  for (const id of echo ? "LMP" : "LMAB") {
    assert.ok(values(events, id, "filtered").includes("X"), id + " did not scan near X");
  }
}

function checkTraffic(events, path, fromDesk, echo) {
  for (const slot of slots) {
    function checkLeg(event, expected, port) {
      const observed = events.filter(e => e.event === event && Number(e.data[1]) === slot);
      assert.equal(observed.map(e => e.device).join(""), expected, event + " path for " + slot);
      for (const e of observed) assert.equal(Number(e.data[0]), port);
    }
    checkLeg("receive", echo || !fromDesk ? path : "", fromDesk ? 2 : slot);
    checkLeg("return", echo || fromDesk ? [...path].reverse().join("") : "", fromDesk ? slot : 2);
  }
  const packets = events.filter(e => e.event === "packet");
  assert.deepEqual(packets.map(e => e.data[1]).sort(), ["0", "1"]);
  return packets;
}

async function round(mode, numbers, chosen, scenario) {
  const echo = mode === "echo";
  const clients = [...(echo ? "P" : "AB")];
  const phone = slot => echo ? "P" : "AB"[slot];
  const desk = echo ? "P" : "R";
  const path = scenario.parent === "R" ? "LR" : "LMR";
  let time = 0;
  let history = [];
  const now = () => time;
  const codes = slots.map(slot => Mesh.newCode(slot));
  const phones = codes.map(code => new Mesh.Phone(code, null, undefined, now));
  const station = new Mesh.Desk(codes, [], undefined, now);

  async function step(...commands) {
    const batch = await lab.step(...commands);
    time = batch.time;
    for (const e of batch.events) {
      if (e.event === "drop" || (e.event === "error" && e.data[0] !== "scan_timeout"))
        assert.fail(e.device + " " + e.event + " " + e.data[0]);
    }
    history.push(...batch.events);
    return batch.events;
  }

  function sends(order) {
    return order.map(slot => {
      const packet = phones[slot].outgoing();
      assert.ok(packet, "Retry window exhausted");
      return `send ${phone(slot)} ${slot} ${slot} ${packet}`;
    });
  }

  async function waitForConnection() {
    const start = time;
    while (!clients.every(id => values(history, id, "status").at(-1) === "ready")) {
      if (time - start >= 6000) assert.fail("No ready clients within 6 simulated seconds");
      const retry = (time - start) % 1500 === 0;
      const batch = await step(...(retry ? sends(slots) : []), "advance 100");
      assert.deepEqual(devices(batch, "packet"), []);
    }
  }

  async function withoutPath() {
    // At least one real Central scan deadline and a new scan, with no route.
    for (let attempt = 0; attempt < 10; attempt++) {
      const idle = await step(...sends(slots), "advance 1500");
      for (const event of ["ad", "connect", "registered", "receive", "return", "packet"])
        assert.deepEqual(devices(idle, event), [], "Unexpected " + event + " without a path");
    }
    for (const id of "LM") assert.ok(values(history, id, "error").includes("scan_timeout"));
    for (const id of clients) assert.ok(!values(history, id, "status").includes("ready"));
    assert.deepEqual(phones.map(p => p.state.taken), [null, null]);
  }

  async function exchange(afterTake) {
    const requests = await step(...sends(afterTake ? [1, 0] : slots), "advance 100");
    const replies = [];
    for (const e of checkTraffic(requests, path, false, echo)) {
      const [port, index, packet] = e.data;
      const slot = Number(index);
      assert.equal(e.device, desk);
      assert.equal(port, "2");
      assert.ok(packet === phones[slot].state.packet, "Alert changed during transport");
      const reply = await station.receive(slot, packet);
      assert.ok(reply, "Desk rejected alert");
      replies.push(`send ${desk} 2 ${slot} ${reply}`);
    }
    assert.equal(station.state.length, 2);
    const responses = await step(...replies, "advance 100");
    const validated = [];
    for (const e of checkTraffic(responses, path, true, echo)) {
      const [port, index, packet] = e.data;
      const slot = Number(index);
      assert.equal(e.device, phone(slot));
      assert.equal(port, index);
      let authenticated = false;
      const changed = await phones[slot].confirm(packet, () => { authenticated = true; });
      assert.ok(authenticated, "Missing authenticated response on " + slot);
      assert.equal(changed, !afterTake || slot === chosen);
      if (!echo) validated.push(`confirmed ${e.device} ${slot} ${packet}`);
    }
    if (validated.length) await step(...validated);
    for (const slot of slots) {
      const item = station.state.find(c => c.slot === slot);
      const state = phones[slot].state;
      assert.equal(item.id, state.id);
      assert.ok(item.received !== null && state.received !== null && item.received <= state.received);
      const taken = afterTake && slot === chosen;
      assert.equal(item.taken !== null, taken);
      assert.equal(state.taken !== null, taken);
      if (taken) assert.ok(state.taken >= item.taken);
    }
  }

  await step(`new ${mode} ${numbers} ${scenario.direct || 0} ${scenario.order || "last"}`,
    ...clients.map(id => "start " + id));
  assert.deepEqual(await Promise.all(phones.map(p => p.send(0, 0))), [true, true]);
  if (scenario.absent || scenario.hidden) {
    if (scenario.hidden) await step("hide M", "start R", "advance 10");
    await step("start L", "start M");
    await withoutPath();
    assert.equal(station.state.length, 0);
    assert.deepEqual(phones.map(p => p.state.received), [null, null]);
    assert.deepEqual(devices(history, "ad"), scenario.hidden ? ["R"] : []);
    if (scenario.hidden) assert.ok(values(history, "M", "saw").includes("R 1"));
    await step(scenario.hidden ? "show M" : "start R");
  } else {
    // Stagger launches so previously started neighbors can already advertise.
    for (const id of scenario.start.slice(0, -1)) {
      await step("start " + id, ...sends(slots), "advance 1500");
    }
    await step("start " + scenario.start.at(-1));
  }
  await waitForConnection();
  for (const [i, id] of [..."LMR"].entries()) {
    const role = id !== "R" ? "hop" : echo ? "loop" : "usb";
    assert.deepEqual(values(history, id, "start"), [numbers[i] + " auto_" + role]);
  }
  checkDiscovery(history, echo, scenario);
  assert.deepEqual(devices(history, "packet"), []);
  await exchange(false);
  const receipts = phones.map(p => p.state.received);
  await step("advance 1500");
  if (scenario.absent) {
    history = [];
    await step("stop R", "advance 10");
    assert.deepEqual(devices(history, "withdraw"), ["R", "M", "L"]);
    for (const id of clients) assert.deepEqual(values(history, id, "lost"), ["L"]);
  }

  const item = station.state.find(c => c.slot === chosen);
  assert.ok(station.take(item.id, chosen));
  if (scenario.absent) {
    await withoutPath();
    assert.deepEqual(phones.map(p => p.state.received), receipts);
    assert.equal(station.state.length, 2);
    await step("start R");
    await waitForConnection();
    checkDiscovery(history, echo, scenario);
  }
  assert.deepEqual(phones.map(p => p.state.taken), [null, null]);
  await exchange(true);
  assert.deepEqual(phones.map(p => p.state.received), receipts);
  assert.equal(station.state.filter(c => c.taken !== null).length, 1);
  const taken = station.state.find(c => c.slot === chosen).taken;
  return {
    received: phones.map(p => p.state.received - p.state.sent),
    decision: taken - station.state.find(c => c.slot === chosen).received,
    taken: phones[chosen].state.taken - taken
  };
}

const scenarios = [
  ...starts.map(start => ({ name: "linie " + start, start })),
  // The indirect neighbor is at -45 dBm. Test the tie, a weaker link and both
  // scan result orders, with both candidates present before L starts.
  ...["first", "last"].flatMap(order => [
    { name: "scurtătură " + order, start: "RML", order, direct: -57, parent: "R" },
    { name: "direct slab " + order, start: "RML", order, direct: -58, parent: "M" }
  ]),
  { name: "capăt absent și revenire", absent: true },
  { name: "răspuns de scanare absent", hidden: true }
];

for (const mode of ["echo", "desk"]) {
  for (const numbers of labels) {
    for (const chosen of slots) {
      for (const scenario of scenarios) {
        const name = `${mode} ${numbers} preia ${"AB"[chosen]} · ${scenario.name}`;
        test(name, { timeout: 30000 }, async t => {
          const result = await round(mode, numbers, chosen, scenario);
          if (process.env.TOPOLOGY_TIMES) {
            t.diagnostic(`Simulare · trimitere → primire A/B ${result.received.join("/")} ms` +
              ` · operator ${result.decision} ms · acțiune → preluare ${result.taken} ms`);
          }
        });
      }
    }
  }
}
