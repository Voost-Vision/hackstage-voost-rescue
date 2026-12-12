"use strict";

const assert = require("node:assert/strict");
const { spawn } = require("node:child_process");
const { once } = require("node:events");
const { createInterface } = require("node:readline");
const { test } = require("node:test");
require("../../../web/mesh.js");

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

function field(t, sdk, mode = "on") {
  const dir = process.env.ROOT_LOSS_BUILD;
  const jvm = spawn("java", ["-ea", "-Dtablet.sdk=" + sdk, "-Dradio.mode=" + mode,
    "-Xmx128m", "-Djava.library.path=" + dir, "-cp", dir + "/radio",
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
// the chain in both directions without restarting the application service.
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
    repeat() { return exchange(slots); },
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
  { title: "400 ms între verificări", mode: "off", pause: 400 },
  { title: "400 ms peste verificare", mode: "off", pause: 400, start: 5800 },
  { title: "15 100 ms", mode: "off", pause: 15100 },
  { title: "400 ms fără deconectări locale", mode: "silent", pause: 400 },
  { title: "15 100 ms fără deconectări locale", mode: "silent", pause: 15100 },
  { title: "15 100 ms cu adaptor ON continuu", mode: "service", pause: 15100 },
  { title: "adaptor ON, fără deconectări locale", mode: "silent-service", pause: 15100 },
  { title: "ramură plecată, apoi stație pierdută fără deconectare locală", mode: "silent-service", pause: 15100, branchLeft: true },
  { title: "trei conexiuni străine fără abonări", mode: "silent-service", pause: 15100, extras: true },
  { title: "ON cu server GATT indisponibil încă 400 ms", mode: "off", pause: 2800, late: "service" },
  { title: "ON cu advertiser indisponibil încă 400 ms", mode: "off", pause: 2800, late: "advertiser" },
  { title: "400 ms fără clienți", mode: "off", pause: 400, empty: true },
  { title: "serviciu pierdut după repaus fără clienți", mode: "service", pause: 400, empty: true, idle: 60000 },
  { title: "15 100 ms fără clienți", mode: "off", pause: 15100, empty: true }
];

function uninterrupted(events) {
  const unexpected = events.find(e => / (lost|registered|withdraw|ad|packet|open|disconnect)\b/.test(e.message)
    || e.message === "R status desk_wait");
  assert.equal(unexpected?.message, undefined);
}

for (const sdk of [25, 33]) for (const chosen of slots) {
  const round = (name, body) => test("API " + sdk + " simulat · " + name + " · preluare doar " + "AB"[chosen],
    async t => {
      const sim = field(t, sdk);
      const initial = await sim.step("advance 3000");
      checkLinks(initial);
      const ab = await exercise(sim, chosen);
      await body(t, sim, ab, first(initial, "R ad ").message);
      await ab.verify();
    });

  for (const { title, mode, pause, start = 5000, empty, late, branchLeft, extras, idle = 0 } of scenarios) {
    round(title, async (t, { step, now }, ab, advertisement) => {
      await step("advance " + (start - now() - (empty || branchLeft ? 100 : 0)));
      if (empty || branchLeft) {
        const left = await step(...(empty ? ["cut DR"] : []), "cut MR", "advance 100");
        timeOf(left, "M lost R");
        assert.equal(Boolean(first(left, "R status desk_wait")), Boolean(empty));
        if (empty) timeOf(left, "D lost R");
      }
      if (extras) {
        const added = await step("profile extras");
        assert.equal(added.filter(e => e.message === "R connect ok").length, 3);
      }
      if (idle) {
        const alone = await step("profile extras", "advance " + idle);
        assert.ok(!first(alone, "R status desk_ready") && !first(alone, "R entrance ready"));
      }
      const down = start + idle;
      const lost = await step("radio " + mode);
      assert.equal(timeOf(lost, "R withdraw"), down);
      if (!empty) assert.equal(timeOf(lost, "D lost R"), down);
      if (!empty && !branchLeft) assert.equal(timeOf(lost, "M lost R"), down);
      ab.take();
      const outage = [...lost, ...await step("advance " + pause)];
      if (late) {
        outage.push(...await step("radio " + late, "advance 400"));
        timeOf(outage, "R entrance retry");
        if (late === "advertiser") timeOf(outage, "R advertiser unavailable");
      }
      const back = now();
      assert.equal(back, down + pause + (late ? 400 : 0));
      assert.ok(!first(outage, "R ad "));
      if (mode.includes("service")) assert.ok(!first(outage, "R poll false"));
      if (mode.startsWith("silent")) assert.ok(!first(lost, "R disconnect"));
      const restore = empty ? ["restore DR", "restore MR"] : branchLeft ? ["restore MR"] : [];
      const after = await step("radio on", ...restore);
      while (!clients.every(key => first(after, key)) && now() - back < limit)
        after.push(...await step("advance 5000"));
      const events = [...outage, ...after];
      assert.ok(!events.some(e => e.message.includes(" packet ")));
      assert.ok(!first(events, "R entrance unsupported"));
      assert.ok(!first(events, "R start "));
      if (!empty) timeOf(events, "R status desk_wait");
      for (const key of clients) assert.equal(after.filter(e => e.message.startsWith(key)).length, 1, key);
      assert.equal(first(after, "R ad ")?.message, advertisement);
      report(t, after, back);
    });
  }

  round("legături sănătoase după 300 s și 25 min fără trafic", async (t, sim, ab) => {
    uninterrupted(await sim.step("advance 300000"));
    uninterrupted(await sim.step("advance 1200000"));
    ab.take();
  });

  round("listă GATT goală temporar și citire indisponibilă", async (t, sim, ab) => {
    uninterrupted(await sim.step("profile empty", "advance 4000", "profile error", "advance 60000",
      "profile empty", "advance 4000", "profile normal", "advance 300000"));
    ab.take();
  });

  round("anunțare indisponibilă în timpul schimbului A/B", async (t, sim, ab, advertisement) => {
    const down = await sim.step("radio advertiser", "advance 4500");
    timeOf(down, "R advertiser unavailable");
    await ab.repeat();
    ab.take();
    const back = await sim.step("radio on", "advance 5000");
    assert.equal(first(back, "R ad ")?.message, advertisement);
    for (const e of [...down, ...back]) assert.doesNotMatch(e.message, / (lost|open|registered)\b/);
  });

  round("stație și anunț dispărute fără deconectare locală, tableta rămâne", async (t, sim, ab) => {
    const down = await sim.step("radio hidden", "cut DR", "advance 1000");
    timeOf(down, "D lost R");
    assert.ok(!first(down, "R disconnect"));
    ab.take();
    const back = await sim.step("radio on", "restore DR", "advance 60000");
    timeOf(back, "R status desk_wait");
    timeOf(back, "R ad ");
    timeOf(back, registration[0]);
    timeOf(back, "R status desk_ready");
    for (const e of [...down, ...back]) assert.doesNotMatch(e.message, /^R open|^M (lost|registered)/);
  });

  for (const [mode, edge, marker] of [
    ["advertiser", "MR", "R advertiser unavailable"],
    ["reject", "DR", "R start rejected"],
    ["late", "MR", "R start delayed"]
  ]) {
    round("anunț dispărut, o singură legătură întreruptă " + edge + " · " + mode,
      async (t, sim, ab, advertisement) => {
        const kept = edge === "DR" ? "M" : "D";
        const down = await sim.step("radio " + mode, "cut " + edge, "advance 35000");
        timeOf(down, "R withdraw");
        timeOf(down, edge[0] + " lost R");
        timeOf(down, marker);
        assert.ok(!first(down, "R ad "));
        ab.take();
        const restored = await sim.step("radio on", "restore " + edge, "advance 20000");
        if (mode === "late") {
          timeOf(restored, "R error advertise_timeout");
          assert.ok(timeOf(restored, "R late success") > timeOf(restored, "R ad "));
        }
        assert.equal(first(restored, "R ad ")?.message, advertisement);
        timeOf(restored, registration[edge === "DR" ? 0 : 1]);
        const all = [...down, ...restored];
        for (const key of ["R open", kept + " lost R", kept + " registered R", "R entrance unsupported"])
          assert.ok(!first(all, key), "Legătura rămasă trebuie să continue · " + key);
        if (kept === "D") assert.ok(!first(all, "R status desk_wait"));
        assert.ok(!first(restored, "R withdraw"));
      });
  }
}

for (const sdk of [25, 33]) {
  test("API " + sdk + " · anunțare indisponibilă la prima pornire, lista nu a inclus niciodată clienții", async t => {
    const { step } = field(t, sdk, "advertiser");
    const cold = await step("profile empty", "advance 15000");
    timeOf(cold, "R advertiser unavailable");
    assert.ok(!first(cold, "R entrance unsupported") && !first(cold, "R ad ") && !first(cold, "R open"));
    checkLinks(await step("radio on", "advance 15000"));
    uninterrupted(await step("advance 300000"));
  });

  test("API " + sdk + " · oprire în timp ce anunțul întârzie", async t => {
    const { step } = field(t, sdk);
    checkLinks(await step("advance 3000"));
    timeOf(await step("radio late", "cut MR", "advance 35000"), "R start delayed");
    const ended = await step("stop R", "radio on", "advance 120000");
    timeOf(ended, "R late success");
    for (const key of ["R ad ", "R open", "R poll", "R status desk_ready", ...registration])
      assert.ok(!first(ended, key), key);
  });

  test("API " + sdk + " · limită simulată, Android raportează ambele legături pierdute ca active timp de 120 s", async t => {
    const { step } = field(t, sdk);
    checkLinks(await step("advance 3000"));
    const outage = await step("profile frozen", "radio silent-service", "advance 10000",
      "radio on", "advance " + limit);
    for (const id of ["D", "M"]) {
      timeOf(outage, id + " lost R");
      timeOf(outage, id + " scan");
    }
    assert.ok(!first(outage, "R open") && !first(outage, "R ad "));
    assert.ok(!first(outage, "R status desk_wait"));
    const recovery = await step("profile normal", "advance 45000");
    checkLinks(recovery);
    t.diagnostic("Fără revenire în 120 s cu lista înghețată. Revenire după corectarea listei.");
  });
}
