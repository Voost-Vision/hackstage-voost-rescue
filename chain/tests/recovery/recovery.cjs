"use strict";

const assert = require("node:assert/strict");
const { test, after } = require("node:test");
const { spawn } = require("node:child_process");
const { once } = require("node:events");
const { createInterface } = require("node:readline");
require("../../../web/mesh.js");

const build = process.env.RECOVERY_BUILD;
const ids = "AB";
const slots = [0, 1];
const limit = 30000;
const results = [];

function field(t) {
  const child = spawn("java", ["-Xmx128m", "-Djava.library.path=" + build,
    "-cp", build + "/radio", "android.bluetooth.Field", build + "/apps"],
    { stdio: ["pipe", "pipe", "inherit"] });
  const closed = once(child, "close");
  const lines = createInterface({ input: child.stdout })[Symbol.asyncIterator]();
  t.after(async () => {
    child.stdin.end();
    const [exit, signal] = await closed;
    assert.equal(exit, 0, "Simulator oprit " + (signal || exit));
  });
  return async commands => {
    const guard = setTimeout(() => child.kill(), 10000);
    try {
      child.stdin.write(commands.join(",") + "\n");
      const events = [];
      for (;;) {
        const { value, done } = await lines.next();
        if (done) throw new Error("Simulatorul nu a răspuns");
        const [device, event, ...data] = value.split(" ");
        if (device === "end") return { time: Number(event), events };
        events.push({ device, event, data });
      }
    } finally {
      clearTimeout(guard);
    }
  };
}

async function run(t, chosen, cycles, expiry = 0) {
  const step = field(t);
  let time = 0, outage = "", taken = null, drops = 0;
  const now = () => time;
  const codes = slots.map(slot => Mesh.newCode(slot));
  const phones = codes.map(code => new Mesh.Phone(code, null, undefined, now));
  const desk = new Mesh.Desk(codes, [], undefined, now);
  const receipts = () => phones.map(p => p.state.received);
  const cases = () => slots.map(slot => desk.state.find(entry => entry.slot === slot));
  const pending = new Map();
  const ready = new Set();
  const events = [];
  let commands = [], followup = false, deskLostAt, deskBackAt;
  const connected = new Set();
  let firstReceipts, firstCases;

  function check() {
    assert.equal(desk.state.length, 2);
    assert.deepEqual(cases().map(c => [c.id, c.received]), firstCases);
    assert.deepEqual(receipts(), firstReceipts);
    for (const slot of slots) {
      assert.equal(cases()[slot].taken, slot === chosen ? taken : null);
      const phone = phones[slot].state;
      assert.equal(phone.id, cases()[slot].id);
      if (outage || slot !== chosen || taken === null) assert.equal(phone.taken, null);
      else if (phone.taken !== null) assert.ok(phone.taken >= taken);
    }
  }

  // Terminal callbacks run only at observation boundaries. Keep the 1.5 s
  // timer across outages. A new "ready" also triggers an immediate attempt.
  async function advance(action) {
    if (action) commands.push(action);
    for (const slot of slots) {
      if (time % 1500 === 0 || ready.has(ids[slot])) {
        const active = phones[slot].state.until !== null;
        const body = phones[slot].outgoing();
        if (body && connected.has(ids[slot])) commands.push(`send ${ids[slot]} ${body}`);
        if (!body && active) commands.push("stop " + ids[slot]);
      }
    }
    ready.clear();
    const batch = await step([...commands, "advance 100"]);
    commands = [];
    time = batch.time;
    for (const { device, event, data } of batch.events) {
      if (event !== "packet") events.push([device, event, ...data].join(" "));
      if (event === "registered") connected.add(device);
      if (followup && device === "D" && event === "lost") {
        assert.equal(deskLostAt, undefined, "Stația a pierdut repetat legătura după preluare");
        deskLostAt = time;
      }
      if (followup && device === "D" && event === "registered") deskBackAt = time;
      if (event === "lost") connected.delete(device);
      if (event === "status" && data[0] === "ready") ready.add(device);
      if (event === "drop") {
        assert.ok(outage === "DR" && device === "R" && data[0] === "no_peer_or_full",
          `Pierdere neașteptată la ${time} ms pe ${device} ${data[0]}`);
        drops++;
      }
      if (event === "error" && !(followup && device === "R" && data[0] === "fragment_rejected"))
        assert.equal(data[0], "scan_timeout", device + " la " + time);
      if (event === "rejected") {
        assert.ok(followup && device === "D" && data[0] === "R" && data[1] === "6" &&
          Number(data[2]) === chosen && saw(ids[chosen] + " lost L"));
        t.diagnostic(`Scriere respinsă la ${time} ms · ${device} ${data.join(" ")}`);
      }
      if (event !== "packet") continue;
      assert.equal(outage, "", "Pachet la terminal în pauză");
      const [port, index, packet] = data;
      const slot = Number(index);
      assert.ok(slots.includes(slot));
      if (device === "D") {
        assert.equal(port, "2");
        assert.ok(packet === phones[slot].state.packet, "Cerere schimbată");
        const reply = await desk.receive(slot, packet);
        assert.ok(reply, "Stația a refuzat cererea");
        pending.set(reply, slot);
        commands.push(`reply D ${slot} ${reply}`);
      } else {
        assert.equal(device, ids[slot], "Răspuns pe telefon greșit");
        assert.equal(port, index);
        assert.equal(pending.get(packet), slot, "Răspuns vechi sau fără cerere în acest ciclu");
        pending.delete(packet);
        const state = phones[slot].state;
        let valid = false;
        const changed = await phones[slot].confirm(packet, () => { valid = true; });
        assert.ok(valid, "Răspuns neautentificat");
        assert.equal(changed, state.received === null ||
          (taken !== null && chosen === slot && state.taken === null));
        commands.push(`confirmed ${device} ${slot} ${packet}`);
        if (changed && phones[slot].state.taken !== null) commands.push("stop " + device);
        events.push("confirm " + device);
      }
    }
    if (firstCases) check();
  }

  function saw(marker) { return events.includes(marker); }

  async function waitBoth(start) {
    while (!saw("confirm A") || !saw("confirm B")) {
      if (time - start >= limit) {
        assert.fail(`Fără ambele confirmări după ${limit} ms · ${events.slice(-12).join(", ")}`);
      }
      await advance();
    }
    for (const slot of slots) {
      for (const tablet of "LMR") {
        assert.ok(saw(tablet + " receive " + slot), "Cerere absentă pe " + tablet);
        assert.ok(saw(tablet + " return " + slot), "Retur absent pe " + tablet);
      }
    }
  }

  assert.deepEqual(await Promise.all(phones.map(p => p.send(0, 0))), [true, true]);
  await waitBoth(0);
  assert.ok(saw("R start auto_ble") && saw("R status desk_ready") && saw("D registered R f002"));
  assert.equal(new Set(desk.state.map(c => c.id)).size, 2);
  firstReceipts = receipts();
  firstCases = cases().map(c => [c.id, c.received]);
  check();
  t.diagnostic(`ms simulate · stație A/B ${cases().map(c => c.received).join("/")} · primire A/B ${firstReceipts.join("/")}`);

  for (const [i, [fault, duration]] of cycles.entries()) {
    const last = i === cycles.length - 1;
    const restart = fault.length === 1;
    const deskLost = fault === "R" || fault === "DR";
    // A reconnect and a periodic tick can both send in adjacent steps.
    // Finish delivering every previous response before isolating a new outage.
    const drain = time;
    while (pending.size && time - drain < 1500) await advance();
    const down = time, dropsBefore = drops;
    const result = { fault, expiry, last, elapsed: null };
    results.push(result);
    events.length = 0;
    outage = fault;
    assert.equal(pending.size, 0);
    await advance((restart ? "stop " : "cut ") + fault);
    if (deskLost) assert.ok(saw("D lost R"));
    if (fault === "DR") {
      assert.ok(saw("R status desk_wait"));
      assert.ok(!events.some(line => line.includes(" withdraw")));
    } else {
      for (const id of ids) assert.ok(saw(id + " lost L"));
      for (const id of fault === "LM" ? "L" : fault === "R" ? "LMR" : "LM")
        assert.ok(saw(id + " withdraw"), id + " încă anunță ruta");
    }
    if (last) {
      assert.ok(desk.take(phones[chosen].state.id, chosen));
      taken = time;
      check();
    }
    while (time - down < duration) await advance();
    if (fault === "DR") {
      assert.ok(drops > dropsBefore, "Lipsește traficul la capătul izolat");
      assert.ok(!events.some(line => line.includes(" withdraw") || (!expiry && line.endsWith(" lost L"))));
    }
    const start = time;
    events.length = 0;
    outage = "";
    await advance((restart ? "start " : "restore ") + fault);
    let resume;
    if (expiry) {
      while (time - start < expiry) await advance();
      assert.ok(!saw("confirm A") && !saw("confirm B"));
      assert.deepEqual([...connected].sort(), [..."DLM"], "Stație și relee active după expirare");
      resume = time;
      for (const phone of phones) {
        assert.equal(phone.state.until, null);
        assert.equal(phone.state.taken, null);
        assert.equal(phone.state.stops.at(-1).at, Mesh.windowMs);
        phone.resume();
        commands.push("start " + ids[phone.slot]);
      }
      t.diagnostic(`Fereastră expirată · fără preluare la ${time} ms · reluare manuală A/B`);
    }
    const from = resume ?? start;
    while (connected.size < 5 && time - from < limit) await advance();
    assert.deepEqual([...connected].sort(), [..."ABDLM"], "Înregistrări GATT după revenire");
    const registered = time - from;
    await waitBoth(from);
    if (deskLost) assert.ok(saw("D registered R f002") && saw("R status desk_ready"));
    if (fault !== "DR" || expiry)
      assert.ok(saw("A registered L f000") && saw("B registered L f001"));
    if (fault !== "DR") {
      assert.ok(events.some(line => line.startsWith("L registered M ")));
      if (fault !== "LM") assert.ok(events.some(line => line.startsWith("M registered R ")));
    }
    assert.equal(phones[chosen].state.taken !== null, last);
    const elapsed = time - from;
    if (last) {
      events.length = 0;
      followup = true;
      while (time - from - elapsed < 3200) await advance();
      if (saw("D lost R")) {
        result.disconnected = true;
        assert.ok(saw("R error fragment_rejected") && saw("R status desk_wait"));
        assert.ok(saw("D registered R f002") && saw("R status desk_ready"));
        assert.ok(events.lastIndexOf("confirm " + ids[1 - chosen]) > events.indexOf("D registered R f002"),
          "Lipsește răspunsul după reînregistrarea stației");
        t.diagnostic(`Mac deconectat după preluare · reînregistrare după ${deskBackAt - deskLostAt} ms`);
      }
      const refused = events.filter(e => e.startsWith("D rejected R 6 ")).length;
      assert.equal(events.filter(e => e === "R error fragment_rejected").length, refused);
      const mustRecover = refused > 0 && Boolean(process.env.STABILITY_FAULT);
      assert.equal(saw("D lost R"), mustRecover);
      assert.equal(saw("R status desk_wait"), mustRecover);
      if (!mustRecover) {
        assert.equal(events.filter(e => e === "D registered R f002").length, refused,
          "Fiecare refuz cere o singură verificare reușită a portului");
      }
      assert.ok(connected.has("D") && connected.has(ids[1 - chosen]));
      assert.ok(saw(ids[chosen] + " lost L"), "Telefonul preluat trebuie să se oprească");
      assert.ok(!saw("confirm " + ids[chosen]) && saw("confirm " + ids[1 - chosen]),
        "Celălalt telefon trebuie să poată continua");
    }
    result.elapsed = elapsed;
    t.diagnostic(`${fault} · pauză ${duration} ms · înregistrări în ${registered} ms · ambele răspunsuri în ${result.elapsed} ms de la ${expiry ? "reluare" : "revenire"}`);
  }
  check();
  if (process.env.RECOVERY_STRICT === "1")
    assert.equal(deskLostAt, undefined, "Stația a pierdut legătura după preluare");
  const decision = taken - cases()[chosen].received;
  t.diagnostic(`operator ${decision} ms · preluare ${ids[chosen]} după acțiune ${phones[chosen].state.taken - taken} ms · cadre pierdute la R ${drops}`);
}

for (const chosen of slots) {
  for (const fault of ["LM", "MR", "M", "DR", "R"]) {
    test(`${fault} · preia ${ids[chosen]}`, t => run(t, chosen, [[fault, 15100]]));
  }
  test(`cicluri succesive · preia ${ids[chosen]}`, t => run(t, chosen, [
    ["LM", 400], ["MR", 400], ["M", 400], ["DR", 3200], ["R", 400], ["MR", 15100]
  ]));
  test(`revenire la 119 s · preia ${ids[chosen]}`, t => run(t, chosen, [["MR", 116000]], 15000));
  test(`expirare și reluare · preia ${ids[chosen]}`, t => run(t, chosen, [["DR", 121000]], 3000));
}

after(() => {
  const finals = results.filter(r => r.last);
  const automatic = results.filter(r => !r.expiry && r.elapsed !== null);
  console.log(`Simulare · fără intervenție ${automatic.length}/${results.length} cicluri, inclusiv expirările`);
  console.log(`Simulare · deconectări Mac după preluare ${finals.filter(r => r.disconnected).length}/${finals.length} runde`);
  for (const manual of [false, true]) {
    const group = results.filter(r => Boolean(r.expiry) === manual);
    if (!group.length) continue;
    const ok = group.filter(r => r.elapsed !== null);
    const mode = manual ? "reluare manuală" : "revenire automată";
    console.log(`Simulare · ${mode} ${ok.length}/${group.length} (${(100 * ok.length / group.length).toFixed(1)}%)`);
    for (const fault of new Set(group.map(r => r.fault))) {
      const rows = group.filter(r => r.fault === fault);
      const times = rows.map(r => r.elapsed).filter(ms => ms !== null);
      console.log(`${fault} · ${times.length}/${rows.length} · ms ${times.join(", ")}`);
    }
  }
});
