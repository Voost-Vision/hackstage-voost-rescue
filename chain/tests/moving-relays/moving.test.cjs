"use strict";

const assert = require("node:assert/strict");
const { test, before, after } = require("node:test");
const radio = require("./radio.cjs");
require("../../../web/mesh.js");

let lab;
before(() => { lab = radio(); });
after(async () => { if (lab) await lab.close(); });

const ids = "AB";
const slots = [0, 1];
const edge = (pair, signal = -45) => `edge ${pair[0]} ${pair[1]} ${signal}`;
const cut = pair => edge(pair, 0);
const names = (events, type, slot) => events
  .filter(e => e.event === type && (slot === undefined || +e.data[1] === slot))
  .map(e => e.device).join("");
const peers = (events, id, type) => events.filter(e => e.device === id && e.event === type)
  .map(e => e.data[0]).join("");

// The seed controls the fixture only. Keys, case IDs and route markers stay fresh.
function sample(seed) {
  let n = seed;
  function shuffle(items) {
    const list = [...items];
    for (let i = list.length - 1; i > 0; i--) {
      n = (Math.imul(n, 1664525) + 1013904223) >>> 0;
      const j = Math.floor(n / 2 ** 32 * (i + 1));
      [list[i], list[j]] = [list[j], list[i]];
    }
    return list;
  }
  return {
    start: shuffle("ABLMR").join(""), labels: shuffle("123").join(""),
    upstream: shuffle(["LR", "MR"]), visible: shuffle(["AL", "AM", "BL", "BM"]),
    restore: shuffle(ids)
  };
}

async function run(t, scenario, chosen) {
  const { start, labels, upstream, visible, restore } = scenario;
  let time = 0;
  const now = () => time;
  const codes = slots.map(i => Mesh.newCode(i));
  const phones = codes.map(code => new Mesh.Phone(code, null, undefined, now));
  const desk = new Mesh.Desk(codes, [], undefined, now);
  const repliedAt = [];
  const receipts = () => phones.map(p => p.state.received);
  const decisions = () => phones.map(p => p.state.taken);
  const item = i => desk.state.find(c => c.slot === i);
  const observed = [];

  async function step(commands, traffic = false) {
    const batch = await lab.step(...commands);
    time = batch.time;
    for (const { device, event, data } of batch.events) {
      if (event === "drop" || (event === "error" && data[0] !== "scan_timeout"))
        assert.fail(`${time} ${device} ${event} ${data[0]}`);
      if (!traffic && ["packet", "receive", "return"].includes(event))
        assert.fail(`${time} · trafic neașteptat la ${device} (${event})`);
    }
    return batch.events;
  }

  function send(i) {
    const packet = phones[i].outgoing();
    assert.ok(packet && packet === phones[i].state.packet, "SOS indisponibil sau schimbat");
    return `send ${ids[i]} ${i} ${i} ${packet}`;
  }

  async function disconnected(ms) {
    const seen = [];
    const before = receipts();
    for (let left = ms; left > 0; left -= 1500) {
      seen.push(...await step([...slots.map(send), "advance " + Math.min(left, 1500)]));
      assert.deepEqual(receipts(), before);
      assert.deepEqual(decisions(), [null, null]);
    }
    for (const id of ids) {
      assert.equal(peers(seen, id, "registered"), "");
      assert.ok(names(seen, "scan").includes(id), id + " nu a căutat");
    }
  }

  // Send once on each ready callback. A and B may reconnect at different times.
  async function exchange(links, afterTake) {
    const events = [];
    const startAt = time;
    const pending = new Set(slots);
    const ready = new Set();
    let commands = links.map(pair => edge(pair));
    while (pending.size) {
      assert.ok(time - startAt < 20000,
        `Fără răspuns în 20000 ms simulate pentru ${[...pending].map(i => ids[i])}`);
      const batch = await step([...commands, "advance 5"], true);
      events.push(...batch);
      commands = [];
      for (const { device, event, data } of batch) {
        if (event === "status" && data[0] === "ready") {
          const i = ids.indexOf(device);
          assert.ok(slots.includes(i) && !ready.has(i));
          ready.add(i);
          commands.push(send(i));
        }
        if (event !== "packet") continue;
        const [port, index, packet] = data;
        const i = Number(index);
        assert.ok(pending.has(i) && ready.has(i));
        if (device === "R") {
          assert.equal(port, "2");
          assert.ok(packet === phones[i].state.packet);
          const reply = await desk.receive(i, packet);
          assert.ok(reply);
          repliedAt[i] = time;
          commands.push(`send R 2 ${i} ${reply}`);
        } else {
          assert.equal(device, ids[i]);
          assert.equal(port, index);
          let valid = false;
          const changed = await phones[i].confirm(packet, () => { valid = true; });
          assert.ok(valid, "Răspuns neautentificat la " + device);
          assert.equal(changed, !afterTake || i === chosen);
          commands.push(`confirmed ${device} ${i} ${packet}`);
          pending.delete(i);
        }
      }
    }
    await step(commands);
    assert.equal(desk.state.length, 2);
    return slots.map(i => {
      const id = ids[i];
      const path = names(events, "receive", i);
      assert.match(path, /^(LR|MR|LMR)$/);
      assert.equal(peers(events, id, "registered"), path[0]);
      const back = names(events, "return", i);
      assert.equal(back, [...path].reverse().join(""));
      observed.push(`${id}→${path} / ${back}→${id}`);
      assert.equal(names(events, "packet", i), "R" + id);
      for (const e of events.filter(e => ["receive", "return"].includes(e.event) && +e.data[1] === i))
        assert.equal(+e.data[0], i);
      assert.equal(item(i).id, phones[i].state.id);
      assert.ok(item(i).received !== null && receipts()[i] !== null && item(i).received <= receipts()[i]);
      assert.equal(item(i).taken !== null, afterTake && chosen === i);
      assert.equal(decisions()[i] !== null, afterTake && chosen === i);
      const neighbors = scenario.relay ? visible : links;
      const offered = neighbors.filter(pair => pair[0] === id).map(pair => pair[1]).join("");
      assert.equal(peers(events, id, "saw"), offered);
      assert.ok(offered.includes(path[0]));
      return path;
    });
  }

  // Remove topology's default links before any app starts.
  await step([`new desk ${labels} 0 last`, ...["AL", "BL", "LM", "MR"].map(cut)]);
  for (const id of start) await step(["start " + id, "advance 150"]);
  for (const pair of upstream) await step([edge(pair), "advance 50"]);
  await step(["advance 1000"]);
  for (const p of phones) assert.ok(await p.send(0, 0));
  assert.notEqual(phones[0].state.id, phones[1].state.id);

  if (chosen === undefined) {
    await step(visible.map(pair => edge(pair)));
    await disconnected(Mesh.windowMs);
    assert.equal(desk.state.length, 0);
    assert.deepEqual(receipts(), [null, null]);
    assert.deepEqual(phones.map(p => p.outgoing()), [null, null]);
    t.diagnostic(`Simulare · ${Mesh.windowMs} ms fără rută · 0 cazuri, 0 confirmări pe A și B`);
    return;
  }

  const first = await exchange(visible, false);
  const received = receipts();
  const original = slots.map(i => ({ ...item(i) }));
  const lostAt = time;
  const lost = await step([...(scenario.relay ? ["LR"] : visible).map(cut), "advance 50"]);
  for (const i of slots) assert.equal(peers(lost, ids[i], "lost"), first[i][0]);
  if (scenario.relay) {
    assert.equal(peers(lost, "L", "lost"), "R");
    assert.equal(names(lost, "withdraw"), "L");
  }

  await step(["advance 950"]);
  assert.ok(desk.take(item(chosen).id, chosen));
  const taken = time;
  assert.equal(item(chosen).taken, taken);
  await disconnected(15000);
  assert.deepEqual(receipts(), received);
  const restored = time;
  const links = scenario.relay ? ["LM"] : scenario.reverse ? [...visible].reverse() :
    restore.map(id => id + (first[ids.indexOf(id)][0] === "L" ? "M" : "L"));
  const last = await exchange(links, true);
  assert.deepEqual(receipts(), received);
  for (const i of slots) {
    assert.deepEqual(item(i), { ...original[i], taken: i === chosen ? taken : null });
    if (scenario.relay) {
      assert.equal(first[i], "LR");
      assert.equal(last[i], "LMR");
    } else {
      assert.match(last[i], /^(LR|MR)$/);
      assert.notEqual(last[i][0], first[i][0]);
    }
  }
  assert.ok(repliedAt[chosen] > restored && decisions()[chosen] > repliedAt[chosen]);
  const elapsed = i => received[i] - phones[i].state.sent;
  t.diagnostic(`Simulare · inițial ${observed.slice(0, 2).join(", ")} · după pauză ${observed.slice(2).join(", ")}`);
  t.diagnostic(`ms simulate · SOS→primire pe A/B ` +
    `${elapsed(0)}/${elapsed(1)} · primire la stație→acțiune ${taken - item(chosen).received}` +
    ` · pauză totală ${restored - lostAt} · acțiune→revenire ${restored - taken}` +
    ` · revenire→răspuns stație ${repliedAt[chosen] - restored}` +
    ` · răspuns→telefon ${decisions()[chosen] - repliedAt[chosen]} · acțiune→confirmare ${decisions()[chosen] - taken}`);
}

const ordered = { start: "RMLAB", labels: "123", upstream: ["LR", "MR"], visible: ["AL", "BL"], relay: true };
test("Fără rută până la expirarea ambelor SOS", t => run(t, { ...ordered, upstream: [] }));
const reversed = { ...ordered, visible: ["AL", "AM", "BM", "BL"], relay: false, reverse: true };
const rounds = new Map([["L pierde R", ordered], ["ordine inversă", reversed]]);
for (const seed of [17, 427, 2026, 61337, 123456, 987654]) rounds.set(`seed ${seed}`, sample(seed));
for (const [name, scenario] of rounds) {
  for (const chosen of slots) {
    test(`${name} · ${scenario.start} · ${scenario.labels} · ${scenario.upstream}/${scenario.visible} · doar ${ids[chosen]}`,
      t => run(t, scenario, chosen));
  }
}
