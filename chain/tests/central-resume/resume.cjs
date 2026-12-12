"use strict";

const assert = require("node:assert/strict");
const { spawn } = require("node:child_process");
const { once } = require("node:events");
const { createInterface } = require("node:readline");
const { test } = require("node:test");
require("../../../web/mesh.js");

const ids = "AB";
const slots = [0, 1];

function field(t, phone, tablet) {
  const dir = process.env.RESUME_BUILD;
  const jvm = spawn("java", ["-Xmx128m", "-Djava.library.path=" + dir, "-Dphone=" + phone,
    "-Dtablet=" + tablet, "-cp", dir + "/radio", "android.bluetooth.Field", dir + "/apps"],
    { stdio: ["pipe", "pipe", "inherit"] });
  const lines = createInterface({ input: jvm.stdout })[Symbol.asyncIterator]();
  const exit = once(jvm, "close");
  t.after(async () => {
    jvm.stdin.end();
    assert.deepEqual(await exit, [0, null], "Simulator Java oprit");
  });
  return async (ms, commands) => {
    const guard = setTimeout(() => jvm.kill(), 10000);
    try {
      jvm.stdin.write([...commands, "advance " + ms].join(",") + "\n");
      const events = [];
      while (true) {
        const { value, done } = await lines.next();
        assert.ok(!done, "Pas incomplet");
        if (value.startsWith("end ")) return { time: Number(value.slice(4)), events };
        events.push(value);
      }
    } finally { clearTimeout(guard); }
  };
}

async function run(t, phone, tablet, chosen, mode, edge) {
  const step = field(t, phone, tablet);
  let time = 0, decision = null, suppress = false, restored = false;
  const now = () => time;
  const codes = slots.map(s => Mesh.newCode(s));
  const phones = codes.map(c => new Mesh.Phone(c, null, undefined, now));
  const desk = new Mesh.Desk(codes, [], undefined, now);
  const events = [];
  const ready = new Set();
  const connected = new Set();
  const pending = new Map();
  const confirmations = [0, 0];
  const count = prefix => events.filter(e => e.startsWith(prefix)).length;
  const fault = kind => "fault " + edge + " " + kind;
  let commands = [];

  async function advance(ms, ...actions) {
    const batch = await step(ms, [...commands, ...actions]);
    commands = [];
    time += ms;
    assert.equal(batch.time, time);
    for (const event of batch.events) {
      const [id, name, port, index, packet] = event.split(" ");
      if (name !== "packet") events.push(event);
      if (name === "status" && ids.includes(id)) {
        if (port === "ready") {
          connected.add(id);
          ready.add(id);
        } else connected.delete(id);
      }
      if (name !== "packet") continue;
      const slot = Number(index);
      assert.ok(slots.includes(slot));
      if (id === "D") {
        assert.equal(port, "2");
        assert.ok(packet === phones[slot].state.packet, "Cerere modificată");
        const reply = await desk.receive(slot, packet);
        assert.ok(reply);
        if (!suppress) {
          pending.set(reply, slot);
          commands.push(`reply D ${slot} ${reply}`);
        }
      } else {
        assert.equal(id, ids[slot], "Răspuns la alt participant");
        assert.equal(port, index);
        assert.equal(pending.get(packet), slot, "Răspuns fără cerere pe acest slot");
        pending.delete(packet);
        let valid = false;
        const terminal = phones[slot];
        const active = terminal.state.until !== null;
        await terminal.confirm(packet, () => { valid = true; });
        assert.equal(valid, active);
        if (active) {
          commands.push("confirmed " + id + " " + packet);
          confirmations[slot]++;
          if (terminal.state.taken !== null) commands.push("stop " + id);
        }
        if (decision === null || slot !== chosen) assert.equal(terminal.state.taken, null);
      }
    }
  }

  await advance(6000);
  assert.deepEqual([...connected].sort(), [...ids]);
  for (const registration of ["A registered L", "B registered L", "L registered M", "M registered R", "D registered R"])
    assert.equal(count(registration), 1);
  events.length = 0;
  if (mode === "gone") {
    await advance(0, fault("gone"));
    while (time < 21000) {
      await advance(100);
      if (!restored && count(edge[0] + " registered " + edge[1])) {
        restored = true;
        t.diagnostic(`Reînregistrare fără cerere după ${time - 6000} ms simulate`);
      }
    }
    assert.equal(count(edge[0] + " no_callback"), 1);
    if (!restored) t.diagnostic("Nicio revenire în cele 15 s de repaus.");
  }
  if (mode === "idle") {
    await advance(300000);
    await advance(3900, fault("empty"));
    await advance(12000, fault("error"));
    await advance(3900, fault("empty"));
    await advance(5000, fault("normal"));
    assert.ok(!events.some(e => / (lost|subscribe|connect|scan|withdraw)\b/.test(e)));
  }
  const start = time;
  for (const p of phones) assert.ok(await p.send(0, 1));
  assert.notEqual(phones[0].state.id, phones[1].state.id);

  // The host transmits only after ready and retries at the original 1.5 s cadence.
  async function tick(...actions) {
    for (const slot of slots) {
      const id = ids[slot];
      if ((time - start) % 1500 !== 0 && !ready.has(id)) continue;
      const value = phones[slot].outgoing();
      if (value && connected.has(id)) commands.push("send " + id + " " + value);
    }
    ready.clear();
    await advance(100, ...actions);
  }
  const until = async elapsed => { while (time - start < elapsed) await tick(); };
  if (mode === "first") await advance(0, fault("subscription"));
  await until(300);
  if (mode === "gone" || mode === "first") {
    while (!confirmations.every(Boolean) && time - start < Mesh.windowMs) await tick();
    if (!confirmations.every(Boolean)) t.diagnostic("Fără ambele primiri la 120 s");
  }
  const initial = desk.state.map(c => [c.id, c.slot, c.received]);
  assert.equal(initial.length, 2);
  const receipts = phones.map(p => p.state.received);
  assert.ok(receipts.every(when => when !== null));
  if (mode !== "first" && mode !== "gone") assert.deepEqual(receipts, [start + 200, start + 200]);
  if (mode === "first") {
    assert.ok(count(edge[0] + " silent") > 0);
    assert.equal(count(edge[0] + " subscribe"), 1);
    assert.ok(!events.some(e => / (lost|connect|withdraw)\b/.test(e)));
  }
  events.length = 0;
  if (["subscription", "mute", "ack", "descriptor"].includes(mode)) await tick(fault(mode));
  if (mode === "active") await tick(fault("gone"));
  if (mode === "desk" || mode === "late") suppress = true;
  if (mode === "healthy") await tick("fault LR shortcut", fault("empty"));
  await until(mode === "healthy" ? 60000 : Math.max(2000, time - start + 300));
  const selected = phones[chosen];
  if (["subscription", "mute", "descriptor"].includes(mode)) {
    assert.ok(count(edge[0] + " silent") > 0);
    assert.equal(confirmations[chosen], 1);
  }
  if (mode === "ack") assert.equal(count(edge[0] + " no_ack"), 1);
  if (mode === "active") {
    assert.equal(count(edge[0] + " no_callback"), 1);
    assert.equal(count(edge[0] + " dead_write"), 1);
  }
  assert.ok(desk.take(selected.state.id, chosen));
  decision = time;
  const prior = confirmations.slice();
  if (mode === "desk" || mode === "late") {
    if (mode === "late") await tick("fault LR shortcut");
    await until(mode === "late" ? 25500 : 60000);
    assert.deepEqual(confirmations, prior);
    assert.equal(selected.state.taken, null);
    suppress = false;
  }
  if (mode === "mute") {
    await until(18000);
    assert.equal(selected.state.taken, null);
    assert.equal(count("L lost"), 0);
    await tick("fault LR shortcut");
  }
  const available = time;
  while (selected.state.taken === null && time - start < Mesh.windowMs) await tick();
  const taken = selected.state.taken;
  const received = initial.find(c => c[1] === chosen)[2];
  t.diagnostic(`ms simulate · stație ${initial.map(c => c[2] - start).join("/")} · primiri ${receipts.map(r => r - start).join("/")} · operator ${decision - received} · ` +
    (taken === null ? "fără preluare la 120 s" : `retur ${taken - decision} · de la disponibilitate ${taken - available}`));
  assert.notEqual(taken, null, "Fără preluare la 120 s");
  assert.ok(taken - available < (mode === "descriptor" ? 40000 : 30000));
  assert.equal(count("D lost"), 0);
  if (mode === "mute") {
    assert.equal(count("L registered R"), 1);
    assert.equal(count("L lost M"), 1);
  } else if (["ack", "active", "descriptor"].includes(mode)) {
    assert.equal(count(edge[0] + " registered " + edge[1]), 1);
  } else {
    assert.ok(!events.some(e => / (lost|connect|withdraw)\b/.test(e)), "Reconectare inutilă");
    if (mode === "subscription") assert.equal(count(edge[0] + " subscribe"), 1);
    if (mode === "late") assert.equal(count("L saw R"), count("L scan"), "Scurtătura trebuie să fie vizibilă");
    if (["healthy", "idle"].includes(mode)) assert.ok(!events.some(e => / (scan|subscribe)$/.test(e)));
    if (mode === "desk") for (const id of "ABLM") assert.ok(count(id + " subscribe") <= 1);
  }

  const other = 1 - chosen;
  const after = confirmations[other];
  await until(Math.max(time - start + 3100, mode === "descriptor" ? 38000 : 0));
  if (mode === "descriptor") {
    assert.equal(count(edge[0] + " late_descriptor"), 1);
    assert.equal(count(edge[0] + " registered " + edge[1]), 1);
  }
  assert.ok(confirmations[other] > after, "Celălalt telefon nu a mai primit răspuns");
  assert.deepEqual(desk.state.map(c => [c.id, c.slot, c.received]), initial);
  for (const slot of slots) {
    const record = desk.state.find(c => c.slot === slot);
    assert.equal(record.id, phones[slot].state.id);
    assert.equal(record.taken, slot === chosen ? decision : null);
    assert.equal(phones[slot].state.received, receipts[slot]);
    assert.equal(phones[slot].state.taken, slot === chosen ? taken : null);
  }
  if (mode === "gone") assert.ok(restored, "Nicio revenire în 15 s fără trafic");
}

for (const [phone, tablet] of [[31, 25], [33, 33]]) {
  for (const chosen of slots) {
    const client = ids[chosen] + "L";
    for (const [mode, edge] of [
      ["gone", client], ["gone", "LM"], ["gone", "MR"],
      ["active", client], ["active", "LM"], ["descriptor", "LM"],
      ["subscription", client], ["subscription", "LM"], ["subscription", "MR"],
      ["first", client], ["first", "LM"], ["mute", "LM"], ["ack", "LM"],
      ["idle", "LM"], ["desk", "DR"], ["late", "DR"], ["healthy", "LM"]
    ]) test(`API ${phone}/${tablet} · ${mode} ${edge} · preia ${ids[chosen]}`,
      t => run(t, phone, tablet, chosen, mode, edge));
  }
}
