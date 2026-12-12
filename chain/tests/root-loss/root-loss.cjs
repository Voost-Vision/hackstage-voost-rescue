"use strict";

const assert = require("node:assert/strict");
const { spawn } = require("node:child_process");
const { once } = require("node:events");
const { createInterface } = require("node:readline");
const { test } = require("node:test");
require("../../../web/mesh.js");

const strict = process.env.ROOT_LOSS_STRICT === "1";
const limit = 120000;
const slots = [0, 1];
const registration = ["D registered R f002", "M registered R f00472"];
const clients = [...registration, "L registered M f00472", "A registered L f000", "B registered L f001"];
const first = (events, prefix) => events.find(e => e.message.startsWith(prefix));
function timeOf(events, prefix) {
  const match = first(events, prefix);
  assert.ok(match, "Lipsește " + prefix);
  return match.at;
}

function packet(events, prefix) {
  const match = first(events, prefix);
  assert.ok(match, "Lipsește " + prefix);
  return match.message.slice(prefix.length);
}

function field(t) {
  const dir = process.env.ROOT_LOSS_BUILD;
  const jvm = spawn("java", ["-ea", "-Xmx128m", "-Djava.library.path=" + dir, "-cp", dir + "/radio",
    "android.bluetooth.Field", dir + "/apps"], { stdio: ["pipe", "pipe", "inherit"], timeout: 20000 });
  const done = once(jvm, "close");
  const lines = createInterface({ input: jvm.stdout })[Symbol.asyncIterator]();
  t.after(async () => {
    jvm.stdin.end();
    assert.deepEqual(await done, [0, null]);
  });
  let now = 0;
  async function step(...commands) {
    jvm.stdin.write(commands.join(",") + "\n");
    const events = [];
    for (;;) {
      const line = await lines.next();
      assert.ok(!line.done, "Simulatorul s-a închis");
      const [tag, ...parts] = line.value.split(" ");
      if (tag === "end") {
        now = Number(parts[0]);
        return events;
      }
      events.push({ at: Number(tag), message: parts.join(" ") });
    }
  }
  return { step, now: () => now };
}

// One explicit request per phone and per exchange. Every reply must traverse
// the chain in both directions, including after a manual restart of the root.
async function exercise({ step, now }, chosen) {
  const codes = slots.map(slot => Mesh.newCode(slot));
  const phones = codes.map(code => new Mesh.Phone(code, null, undefined, now));
  const desk = new Mesh.Desk(codes, [], undefined, now);
  for (const phone of phones) assert.ok(await phone.send(1, 2));
  const packets = phones.map(phone => phone.outgoing());
  async function exchange(order) {
    const requests = order.map(slot => {
      assert.equal(phones[slot].outgoing(), packets[slot]);
      return "send " + "AB"[slot] + " " + packets[slot];
    });
    const up = await step(...requests, "advance 100");
    const replies = [];
    for (const slot of order) {
      const request = packet(up, "D packet 2 " + slot + " ");
      assert.equal(request, packets[slot]);
      replies[slot] = await desk.receive(slot, request);
      assert.ok(replies[slot]);
    }
    const down = await step(...order.map(slot => "reply D " + slot + " " + replies[slot]), "advance 100");
    for (const events of [up, down]) assert.equal(events.filter(e => e.message.includes(" packet ")).length, 2);
    for (const slot of slots) {
      const name = "AB"[slot];
      const reply = packet(down, name + " packet " + slot + " " + slot + " ");
      assert.equal(reply, replies[slot]);
      assert.equal(await phones[1 - slot].confirm(reply), false);
      let authenticated = false;
      await phones[slot].confirm(reply, () => { authenticated = true; });
      assert.ok(authenticated);
      await step("confirmed " + name + " " + slot + " " + reply);
      assert.equal(desk.state.find(c => c.slot === slot).id, phones[slot].state.id);
      assert.notEqual(phones[slot].state.received, null);
    }
    assert.equal(desk.state.length, 2);
  }

  await exchange(slots);
  const receipts = phones.map(p => p.state.received);
  const cases = desk.state.map(c => [c.id, c.received]);
  assert.notEqual(cases[0][0], cases[1][0]);
  assert.ok(phones.every(p => p.state.taken === null));
  return {
    take() {
      assert.ok(desk.take(phones[chosen].state.id, chosen));
    },
    async verify() {
      for (const phone of phones) {
        assert.equal(phone.state.taken, null);
        if (!phone.outgoing()) phone.resume();
      }
      await exchange([1, 0]);
      assert.deepEqual(desk.state.map(c => [c.id, c.received]), cases);
      assert.deepEqual(phones.map(p => p.state.received), receipts);
      assert.deepEqual(desk.state.filter(c => c.taken !== null).map(c => c.slot), [chosen]);
      assert.deepEqual(phones.map(p => p.state.taken !== null), slots.map(slot => slot === chosen));
      assert.equal(phones[chosen].outgoing(), null);
      assert.equal(phones[1 - chosen].outgoing(), packets[1 - chosen]);
    }
  };
}

function checkLinks(events) {
  for (const marker of ["R status desk_ready", "D saw R 2", "M saw R 2", ...clients]) timeOf(events, marker);
}

function report(t, events, start) {
  checkLinks(events);
  const timings = ["R ad ", "D saw R 2", "M saw R 2", ...registration].map(key => timeOf(events, key) - start);
  t.diagnostic("ms simulate · anunț, văzut Mac/tabletă, înregistrat Mac/tabletă · " + timings.join(" / "));
}

const scenarios = [
  { title: "400 ms între verificări", mode: "off", pause: 400, blocked: true },
  { title: "400 ms peste verificare", mode: "off", pause: 400, start: 5800 },
  { title: "15 100 ms", mode: "off", pause: 15100 },
  { title: "400 ms fără deconectări locale", mode: "silent", pause: 400, blocked: true },
  { title: "15 100 ms fără deconectări locale", mode: "silent", pause: 15100 },
  { title: "15 100 ms cu adaptor ON continuu", mode: "service", pause: 15100, blocked: true },
  { title: "ON cu server GATT indisponibil încă 400 ms", mode: "off", pause: 2800, late: "service" },
  { title: "ON cu advertiser indisponibil încă 400 ms", mode: "off", pause: 2800, late: "advertiser", blocked: true },
  { title: "400 ms fără clienți", mode: "off", pause: 400, empty: true, blocked: true },
  { title: "15 100 ms fără clienți", mode: "off", pause: 15100, empty: true }
];

for (const chosen of slots) {
  const suffix = " · preluare doar " + "AB"[chosen];
  for (const { title, mode, pause, start = 5000, empty, blocked, late } of scenarios) {
    test("API 25 simulat · " + title + suffix, async t => {
      const sim = field(t);
      const { step, now } = sim;
      const initial = await step("advance 3000");
      checkLinks(initial);
      const ab = await exercise(sim, chosen);
      await step("advance " + (start - now() - (empty ? 100 : 0)));
      if (empty) {
        const left = await step("cut DR", "cut MR", "advance 100");
        for (const key of ["D lost R", "M lost R", "R status desk_wait"]) timeOf(left, key);
      }
      const lost = await step("radio " + mode);
      assert.equal(timeOf(lost, "R withdraw"), start);
      if (!empty) for (const id of ["D", "M"]) assert.equal(timeOf(lost, id + " lost R"), start);
      ab.take();
      const outage = [...lost, ...await step("advance " + pause)];
      if (late) {
        outage.push(...await step("radio " + late, "advance 400"));
        const status = first(outage, "R entrance unsupported") || first(outage, "R entrance retry");
        if (status) t.diagnostic(status.message + " la " + status.at + " ms");
      }
      const back = now();
      assert.equal(back, start + pause + (late ? 400 : 0));
      assert.ok(!first(outage, "R ad "));
      const off = first(outage, "R poll false");
      t.diagnostic(off ? "Prima citire OFF la " + off.at + " ms" : "Nicio citire OFF");
      if (!strict) {
        assert.equal(off?.at, mode !== "service" && back > 6001 ? 6001 : undefined);
        if (late) assert.equal(timeOf(outage, "R entrance " + (late === "service" ? "retry" : "unsupported")), 8001);
      }
      const restore = empty ? ["restore DR", "restore MR"] : [];
      const after = await step("radio on", ...restore, "advance 15000");
      if (!clients.every(key => first(after, key))) {
        after.push(...await step("advance " + (limit - 15000)));
      }
      const automatic = Boolean(first(after, "R ad "));
      if (automatic) {
        report(t, after, back);
      } else {
        const observed = [...outage, ...after];
        assert.equal(now() - back, limit);
        for (const key of ["D scan", "M scan"]) timeOf(observed, key);
        if (late === "advertiser") {
          timeOf(outage, "R entrance unsupported");
          assert.ok(!first(after, "R poll "));
        } else timeOf(after, "R poll true");
        for (const key of ["D saw R", "M saw R", ...clients, "R status desk_ready"]) {
          assert.ok(!first(observed, key), "Eveniment neașteptat fără anunț · " + key);
        }
        const wait = first(observed, "R status desk_wait");
        if (!empty) assert.equal(Boolean(wait), mode !== "silent");
        t.diagnostic("BLOCAJ · fără anunț și clienți la +120 s · ultima stare a stației " +
          (empty || wait ? "desk_wait" : "desk_ready") + " · urmează repornire manuală R");
        const restart = now();
        await step("stop R");
        report(t, await step("start R", "advance 15000"), restart);
      }
      await ab.verify();
      assert.equal(automatic, strict || !blocked, "Revenire autonomă în 120 s");
    });
  }

  test("API 25 simulat · legături sănătoase după 300 s fără trafic" + suffix, async t => {
    const sim = field(t);
    checkLinks(await sim.step("advance 3000"));
    const ab = await exercise(sim, chosen);
    const idle = await sim.step("advance 300000");
    assert.ok(!idle.some(e => / (lost|registered|withdraw|ad|packet)\b/.test(e.message)));
    ab.take();
    await ab.verify();
  });
}
