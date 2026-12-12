"use strict";

const assert = require("node:assert/strict");
require("../../../web/mesh.js");

// [offset in ms, neighbor, RSSI]. A zero explicitly removes the edge.
// RSSI never controls reachability, loss, fragment speed or reconnection.
const spike = [[0, "M", -45], [0, "R", -68], [100, "R", -48], [225, "R", -66],
  [400, "R", -70], [525, "R", -46]];
const trials = [
  { id: "scurta", links: [[0, "R", -65]] },
  { id: "lunga", links: [[0, "M", -65]] },
  { id: "egal-RM", links: [[0, "R", -57], [0, "M", -45]] },
  { id: "egal-MR", links: [[0, "M", -45], [0, "R", -57]] },
  { id: "diferenta-13", links: [[0, "R", -58], [0, "M", -45]] },
  { id: "varf-pleaca-R", links: [...spike, [1700, "R", 0], [6000, "M", 0]] },
  { id: "varf-pleaca-M", links: [...spike, [1700, "M", 0], [6000, "R", 0]] },
  ...[450, 750].map(ms => ({ id: "tarziu-" + ms, links: [
    [0, "M", -50], [ms, "R", -41], [2200, "M", 0]
  ] })),
  { id: "rezerva-tarzie", links: [[0, "R", -77], [450, "M", -41], [2200, "R", 0]] },
  { id: "inversare", links: [[0, "R", -69], [0, "M", -45], [480, "R", -43], [2200, "M", 0]] },
  { id: "dupa-alegere", links: [[0, "M", -55], [2000, "R", -35], [3200, "M", -81]] },
  { id: "deplasare", links: [[0, "R", -44], [0, "M", -73], [1700, "R", -75],
    [1850, "M", -41], [2450, "R", 0], [6000, "R", -35], [8200, "M", 0]] },
  { id: "dispare-inainte", links: [[0, "R", -44], [0, "M", -52], [950, "R", 0]] },
  { id: "rezerva-absenta", links: [[0, "R", -44], [0, "M", -52], [1900, "M", 0],
    [2200, "R", 0], [4050, "M", -51]] },
  { id: "rezerva-veche", end: 22000, links: [[0, "R", -44], [0, "M", -52], [17000, "R", 0]] },
  { id: "pauza", links: [[0, "R", -46], [2450, "R", 0], [5000, "M", -55]] },
  { id: "fara-retur", links: [[0, "R", -46], [2450, "R", 0]] },
  { id: "contact-scurt", links: [[0, "R", -55], [1250, "R", 0]] },
  { id: "contact-dublu", links: [[0, "R", -55], [0, "M", -65], [1250, "R", 0], [1250, "M", 0]] },
  { id: "apare-la-final", links: [[10600, "M", -55]] },
  { id: "absent", end: Mesh.windowMs, links: [] }
];

const slots = [0, 1];
const phone = slot => "AB"[slot];

async function trial(radio, { id, links, end = 12000 }, chosen) {
  const warm = await radio.step("new desk 123 0 last", "link M 0", "start R", "start M", "advance 2000");
  assert.ok(warm.events.some(e => e.device === "M" && e.event === "registered" && e.data[0] === "R"));
  let time = 0;
  const now = () => time;
  const codes = slots.map(slot => Mesh.newCode(slot));
  const phones = codes.map(code => new Mesh.Phone(code, null, undefined, now));
  const desk = new Mesh.Desk(codes, [], undefined, now);
  for (const endpoint of phones) assert.ok(await endpoint.send(0, 0));
  const entries = slot => desk.state.find(item => item.slot === slot);
  const receipts = () => phones.map(p => p.state.received);
  const taken = () => phones.map(p => p.state.taken);
  const route = [], attempts = [], losses = [], scans = [], seen = [];
  const registrations = [0, 0], ready = [false, false];
  const retry = new Set();
  let operator = Infinity, atTake = null;
  let nextSend = 0, index = 0, commands = [];
  let batch = await radio.step("start A", "start B", "start L");

  for (;;) {
    time = batch.time - warm.time;
    assert.ok(time <= end);
    for (const { device, event, data } of batch.events) {
      if (event === "drop" || (event === "error" && data[0] !== "scan_timeout"))
        assert.fail(id + " " + device + " " + event + " " + data[0]);
      if (device === "L") {
        if (event === "scan") scans.push(time);
        if (event === "saw") seen.push([time, data[0]]);
        if (event === "connect" || event === "miss") attempts.push([time, data[0], event]);
        if (event === "registered") route.push([time, data[0]]);
        if (event === "lost") losses.push([time, data[0]]);
      }
      if (event === "status") {
        const slot = "AB".indexOf(device);
        assert.ok(slot >= 0);
        ready[slot] = data[0] === "ready";
        if (ready[slot]) {
          registrations[slot]++;
          retry.add(slot);
        }
      }
      if (event !== "packet") continue;
      const [port, key, packet] = data;
      const slot = Number(key);
      const endpoint = phones[slot];
      if (device === "R") {
        assert.equal(port, "2");
        assert.ok(packet === endpoint.state.packet, "Cerere modificată sau pe alt slot");
        const reply = await desk.receive(slot, packet);
        assert.ok(reply);
        assert.equal(entries(slot).id, endpoint.state.id);
        assert.equal(desk.state.filter(item => item.slot === slot).length, 1, "Caz dublat");
        if (slot === chosen && entries(slot).taken === null) operator = entries(slot).received + 2000;
        commands.push("send R 2 " + slot + " " + reply);
      } else {
        assert.equal(device, phone(slot), "Răspuns pe alt telefon");
        assert.equal(port, key);
        let valid = false;
        await endpoint.confirm(packet, () => { valid = true; });
        assert.ok(valid, "Răspuns neautentificat ori în afara încercării");
        assert.ok(endpoint.state.received !== null && endpoint.state.received >= entries(slot).received);
        if (endpoint.state.taken !== null) {
          assert.equal(slot, chosen);
          assert.ok(entries(slot).taken !== null && endpoint.state.taken >= entries(slot).taken);
        }
        commands.push("confirmed " + device + " " + key + " " + packet);
      }
    }

    // Same timestamp: callbacks already due, changes to the graph, operator,
    // then offers from the terminals. Ready and periodic sends coalesce.
    while (links[index]?.[0] === time) {
      const [, peer, sample] = links[index++];
      commands.push("link " + peer + " " + sample);
    }
    if (time === operator) {
      assert.ok(desk.take(phones[chosen].state.id, chosen));
      atTake = { receipts: receipts(), taken: taken(), ready: [...ready] };
      assert.deepEqual(atTake.taken, [null, null]);
      operator = Infinity;
    }
    if (time === nextSend) {
      for (const slot of slots) retry.add(slot);
      nextSend += 1500;
    }
    if (time === end) break;
    for (const slot of retry) {
      const packet = phones[slot].outgoing();
      if (packet) commands.push("send " + phone(slot) + " " + slot + " " + slot + " " + packet);
    }
    retry.clear();
    if (!commands.length) {
      const next = Math.min(end, operator, nextSend, links[index]?.[0] ?? Infinity);
      assert.ok(next > time);
      commands.push("tick " + (next - time));
    }
    batch = await radio.step(...commands);
    commands = [];
  }

  assert.equal(index, links.length);
  if (end === Mesh.windowMs) for (const endpoint of phones) assert.equal(endpoint.outgoing(), null);
  assert.equal(desk.state.filter(item => item.taken !== null).length, Number(atTake !== null));
  assert.equal(phones[1 - chosen].state.taken, null);
  const action = entries(chosen)?.taken ?? null;
  const confirmed = taken()[chosen];
  return {
    id, chosen: phone(chosen), end, scans, seen, attempts, route, losses, registrations,
    desk: slots.map(s => entries(s)?.received ?? null), receipts: receipts(),
    action, atTake, taken: taken(), returnMs: confirmed === null ? null : confirmed - action
  };
}

module.exports = { trial, trials };
