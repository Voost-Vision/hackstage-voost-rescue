"use strict";

const assert = require("node:assert/strict");
const { test } = require("node:test");
const { spawn } = require("node:child_process");
const { once } = require("node:events");
const { createInterface } = require("node:readline");
require(process.env.DESK_IDLE_BUILD + "/src/mesh.js");

const control = process.env.DESK_IDLE_CONTROL === "1";

function radio(t, sdk) {
  const dir = process.env.DESK_IDLE_BUILD;
  const jvm = spawn("java", ["-Xmx96m", "-Dcontrol.noProbes=" + control,
    "-Dtablet.sdk=" + sdk, "-Djava.library.path=" + dir,
    "-cp", dir + "/radio", "android.bluetooth.Field", dir + "/apps"], { stdio: ["pipe", "pipe", "inherit"] });
  const reader = createInterface({ input: jvm.stdout })[Symbol.asyncIterator]();
  const closed = once(jvm, "close");
  t.after(async () => {
    jvm.stdin.end();
    assert.deepEqual(await closed, [0, null]);
  });
  return async (ms, ...commands) => {
    const guard = setTimeout(() => jvm.kill(), 10000);
    try {
      jvm.stdin.write([...commands, "advance " + ms].join(",") + "\n");
      const events = [];
      while (true) {
        const { value, done } = await reader.next();
        assert.ok(!done, "Simulatorul s-a oprit în timpul probei");
        const [at, id, type, ...args] = value.split(" ");
        if (at === "end") return { now: Number(id), events };
        events.push({ at: Number(at), id, type, args });
      }
    } finally { clearTimeout(guard); }
  };
}

const slots = [0, 1];
const ids = "AB";
const idleMs = 25 * 60 * 1000;

async function session(t, sdk, scenario, chosen) {
  const step = radio(t, sdk);
  let now = 0;
  const clock = () => now;
  const codes = slots.map(Mesh.newCode);
  const phones = codes.map(code => new Mesh.Phone(code, null, undefined, clock));
  const desk = new Mesh.Desk(codes, [], undefined, clock);
  const history = [];
  const find = (id, type, since = 0) => history.filter(e => e.id === id && e.type === type && e.at >= since);
  const ready = new Set(), fresh = new Set();
  let idleSince;
  async function advance(ms, ...commands) {
    const batch = await step(ms, ...commands);
    assert.equal(batch.now, now + ms);
    now = batch.now;
    for (const e of batch.events) {
      history.push(e);
      if (e.id === "D") {
        if (e.type === "registered") assert.deepEqual(e.args, ["R", "f002"]);
        if (e.type === "idle") idleSince = e.at;
        if (e.type === "probe") assert.equal(e.at - idleSince, 10000, "Control în afara repausului");
      } else if (ids.includes(e.id) && e.type === "status") {
        if (e.args[0] === "ready") {
          ready.add(e.id);
          fresh.add(e.id);
        } else ready.delete(e.id);
      }
    }
    return batch.events;
  }

  function quiet(events) {
    for (const e of events) {
      assert.ok(!["packet", "light", "receive", "return", "reply"].includes(e.type),
        "Trafic fără alertă · " + JSON.stringify(e));
      if (e.type === "counts") assert.deepEqual(e.args, ["0", "0"]);
    }
  }

  await advance(8000);
  assert.deepEqual([...ready].sort(), ["A", "B"]);
  for (const relay of "LMR") assert.deepEqual(find(relay, "counts")[0].args, ["0", "0"]);
  if (scenario === "absent") {
    await advance(1000, "cut MR");
    await advance(idleMs - now, "fade R");
  } else if (scenario === "profile") {
    await advance(idleMs - now, "omit on");
    await advance(0, "omit off");
  } else await advance(idleMs - now);
  quiet(history);
  assert.equal(desk.state.length, 0);
  assert.deepEqual(phones.map(p => p.state), [null, null]);
  const probes = find("D", "probe");
  const writes = find("D", "registered");
  const losses = find("D", "lost");
  if (!losses.length) {
    assert.equal(probes.length, control ? 0 : 149);
    assert.equal(writes.length, probes.length + 1);
    assert.equal(find("D", "connect").length, 1);
    for (const [i, probe] of probes.entries()) assert.equal(writes[i + 1].at - probe.at, 2);
  }

  let gap = 0;
  if (scenario === "absent" || scenario === "fade") {
    if (scenario === "fade") {
      quiet(await advance(0, "cut MR"));
      quiet(await advance(0, "fade R"));
    }
    assert.equal(ready.size, 0);
    const lostAt = scenario === "absent" ? 9000 : now;
    assert.ok(find("R", "withdraw", lostAt).length > 0);
    const times = [lostAt, ...find("R", "ad", lostAt).map(e => e.at), now];
    gap = Math.max(...times.slice(1).map((at, i) => at - times[i]));
    quiet(await advance(0, "restore MR"));
  } else if (scenario === "slow" || scenario === "silent") {
    quiet(await advance(idleSince + 10000 - now, "port " + scenario));
    assert.equal(find("D", "probe").at(-1).at, now);
  }

  const sent = now;
  let windowStart = sent;
  const cases = () => slots.map(slot => desk.state.find(c => c.slot === slot));
  const times = () => [...cases().map(c => c?.received), ...phones.map(p => p.state.received)]
    .map(at => at == null ? "–" : at - sent).join("/");
  const initial = [], receipts = [], last = [];
  const replies = new Map();
  let commands = [], taken = null, isolated = false;
  assert.deepEqual(await Promise.all(phones.map(p => p.send(0, 0))), [true, true]);

  async function tick(action) {
    if (action) commands.push(action);
    for (const slot of slots) {
      const id = ids[slot];
      if ((now - windowStart) % 1500 && !fresh.has(id)) continue;
      const body = phones[slot].outgoing();
      if (ready.has(id) && body) commands.push("send " + id + " " + body);
    }
    fresh.clear();
    const events = await advance(100, ...commands);
    commands = [];
    for (const { id, type, args } of events) {
      if (type !== "packet") continue;
      assert.ok(!isolated, "Pachet livrat cu D izolată");
      const [port, index, packet] = args;
      const slot = Number(index);
      assert.ok(slots.includes(slot));
      const phone = phones[slot];
      if (id === "D") {
        assert.equal(port, "2");
        assert.ok(packet === phone.state.packet, "Cerere schimbată");
        const response = await desk.receive(slot, packet);
        assert.ok(response);
        initial[slot] ??= now;
        replies.set(response, { slot, taken: cases()[slot].taken });
        commands.push(`reply D ${slot} ${response}`);
      } else {
        assert.equal(id, ids[slot]);
        assert.equal(port, index);
        const info = replies.get(packet);
        assert.equal(info?.slot, slot, "Confirmare fără răspuns propriu");
        replies.delete(packet);
        let authenticated = false;
        await phone.confirm(packet, () => { authenticated = true; });
        assert.ok(authenticated);
        receipts[slot] ??= now;
        last[slot] = now;
        commands.push("confirmed " + id + " " + packet);
        if (info.taken !== null) {
          assert.equal(slot, chosen);
          assert.equal(info.taken, taken);
          assert.equal(phone.state.taken, now);
          commands.push("stop " + id);
        } else assert.equal(phone.state.taken, null);
      }
    }
    assert.equal(desk.state.length, initial.filter(Boolean).length);
    for (const slot of slots) {
      const state = phones[slot].state;
      const entry = cases()[slot];
      if (entry) {
        assert.equal(entry.id, state.id);
        assert.equal(entry.received, initial[slot]);
        assert.equal(entry.taken, slot === chosen ? taken : null);
      }
      assert.equal(state.received, receipts[slot] ?? null);
      if (isolated || taken === null || slot !== chosen) assert.equal(state.taken, null);
    }
  }

  async function until(condition) {
    while (!condition()) {
      if (now - windowStart >= Mesh.windowMs) {
        for (const phone of phones) assert.equal(phone.outgoing(), null);
        assert.fail(`Expirare la ${now - windowStart} ms · stație A/B și telefoane A/B ${times()}` +
          ` · anunțuri R după SOS ${find("R", "ad", sent).length} · interval fără reînnoire în repaus ${gap} ms`);
      }
      await tick();
    }
  }
  await until(() => slots.every(i => receipts[i]));
  assert.equal(new Set(desk.state.map(c => c.id)).size, 2);
  assert.equal(replies.size, 0);
  for (const relay of "LMR") {
    for (const event of ["receive", "return"]) {
      const seen = find(relay, event).map(e => Number(e.args[0]));
      assert.ok(slots.every(i => seen.includes(i)), event + " absent la " + relay);
    }
    const colors = find(relay, "light").map(e => e.args[0]);
    assert.ok(colors.includes("blue") && colors.includes("green"), "Lipsesc semnale de trafic pe " + relay);
  }
  if (scenario === "slow") {
    assert.deepEqual(find("D", "queued").map(e => e.args[0]).sort(), ["0", "1"]);
    assert.ok(receipts.every(at => at >= sent + 502));
  } else if (scenario === "silent") {
    assert.equal(find("D", "silent")[0].at, sent);
    assert.equal(find("D", "timeout")[0].at, sent + 8000);
    const back = find("D", "registered", sent)[0].at;
    assert.ok(back >= sent + 9000 && initial.every(at => at > back));
  } else if (scenario === "absent" || scenario === "fade") {
    const rejoined = find("M", "registered", sent)[0].at;
    assert.ok(initial.every(at => at > rejoined));
    if (scenario === "fade") gap = find("R", "ad", sent)[0].at - sent;
    assert.ok(gap > 0 && gap <= 32000, "Interval fără reînnoire " + gap);
  }

  // The operator acts only during a second, explicit desk outage.
  isolated = true;
  await tick("cut DR");
  assert.equal(find("D", "lost").at(-1).at, now - 100);
  taken = now;
  assert.ok(desk.take(phones[chosen].state.id, chosen));
  const resume = scenario === "resume";
  await until(() => resume ? now - sent >= Mesh.windowMs : now - taken >= 12500);
  assert.ok(find("R", "drop", taken).length > 0);
  const deskBack = now;
  if (resume) {
    for (const phone of phones) {
      assert.equal(phone.outgoing(), null);
      assert.deepEqual(phone.state.stops, [{ at: sent + Mesh.windowMs, received: true }]);
    }
    const drain = await advance(4000, ...commands, "stop A", "stop B", "restore DR");
    assert.ok(!drain.some(e => ["packet", "light"].includes(e.type)));
    const pause = await advance(600000);
    quiet(pause);
    assert.ok(pause.filter(e => e.id === "D" && e.type === "registered").length >= 59);
    commands = ["start A", "start B"];
    ready.clear();
    windowStart = now;
    for (const phone of phones) {
      assert.equal(phone.state.taken, null);
      phone.resume();
    }
  } else commands.push("restore DR");
  const restored = now;
  isolated = false;
  await until(() => phones[chosen].state.taken && slots.every(i => last[i] > restored));
  const shown = phones[chosen].state.taken;
  await until(() => last[1 - chosen] > shown);
  assert.equal(find("D", "registered", deskBack)[0].args[1], "f002");
  assert.equal(phones[1 - chosen].state.taken, null);
  assert.equal(desk.state.length, 2);
  assert.equal(desk.state.filter(c => c.taken !== null).length, 1);

  // Stop the remaining participant, drain the 2.5 s UI refresh, then check
  // that idle probes leave the previous real counters and cases untouched.
  phones[1 - chosen].stop();
  const drain = await advance(4000, ...commands, "stop " + ids[1 - chosen]);
  assert.ok(!drain.some(e => ["packet", "light"].includes(e.type)));
  for (const relay of "LMR") {
    const counts = find(relay, "counts").at(-1).args.map(Number);
    assert.deepEqual(counts, [find(relay, "receive").length + (relay === "R" ? find("R", "reply").length : 0),
      find(relay, "return").length]);
    const lights = find(relay, "light");
    assert.equal(lights.filter(e => e.args[0] === "green").length, find(relay, "receive").length);
    assert.equal(lights.filter(e => e.args[0] === "blue").length, find(relay, "reply").length);
  }
  const tail = await advance(45000);
  quiet(tail);
  assert.ok(!tail.some(e => e.type === "counts"));
  const renewals = tail.filter(e => e.id === "D" && e.type === "registered").length;
  assert.ok(control ? renewals === 0 : renewals >= 4);
  t.diagnostic(`ms simulate · stație A/B și telefoane A/B ${times()} · primire la stație → operator ${taken - initial[chosen]}` +
    ` · operator → telefon ${shown - taken} · ${resume ? "reluare" : "revenire"} → preluare ${shown - restored}` +
    (gap ? ` · interval maxim fără anunț nou ${gap}` : ""));
  // Finish both deliveries even if an idle registration failed earlier.
  assert.equal(losses.length, 0, `D s-a deconectat în repaus la ${losses[0]?.at} ms · A/B recuperate`);
}

const scenarios = control ? ["absent", "fade"] : ["idle", "absent", "fade", "slow", "silent", "resume", "profile"];
const mode = control ? "Simulare martor fără controale" : "Simulare";
for (const sdk of [25, 33]) {
  for (const scenario of scenarios) {
    for (const chosen of slots) {
      test(`${mode} API ${sdk} · ${scenario} · doar ${ids[chosen]}`, t => session(t, sdk, scenario, chosen));
    }
  }
}
