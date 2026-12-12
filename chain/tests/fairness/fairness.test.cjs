"use strict";

const assert = require("node:assert/strict");
const { before, after, test } = require("node:test");
const { compile, simulate } = require("./lab.cjs");
const { Tail } = require("./tail.cjs");

let build;
const reports = [];
before(() => { build = compile(); });
after(() => {
  build?.clean();
  for (const policy of ["product", "tail"]) {
    const runs = reports.filter(r => r.policy === policy);
    if (!runs.length) continue;
    const both = states => states.every(([at]) => at !== null);
    const complete = (r, states) => both(states) && states[r.selected][1] !== null;
    const received = runs.filter(r => both(r.final)).length;
    const inTime = runs.filter(r => complete(r, r.deadline.states)).length;
    const total = runs.filter(r => complete(r, r.final)).length;
    console.log(`Simulare · ${policy} · ${runs.length} probe · ambele primiri la final ${received}` +
      ` · ambele primiri și preluarea corectă la 120 s ${inTime}, la final ${total}`);
  }
});

// Positions in an expected triple are first receipt, second receipt, then
// confirmation for the selected participant, all from send (simulated ms).
function verify(report, [first, second, taken]) {
  const { order, selected, final, takeAt, takenAt, received } = report;
  assert.deepEqual(order.map(slot => final[slot][0]), [first, second]);
  assert.equal(final[1 - selected][1], null);
  assert.equal(final[selected][1], taken);
  if (taken !== null) {
    assert.equal(takenAt, takeAt);
    assert.ok(received.every(at => at !== null));
    assert.equal(report.returnMs, taken - takeAt);
  }
}

function pair(name, options, product, tail, check = () => {}) {
  const { order = [0, 1], selected = 1 } = options;
  const label = order.map(s => "AB"[s]).join("/");
  test(`Simulare · ${name} · ${label} · operator ${"AB"[selected]}`, async t => {
    const run = async policy => {
      const report = await simulate(build.dir, { ...options, policy });
      reports.push(report);
      if (process.env.FAIRNESS_JSON === "1") t.diagnostic("Simulare " + JSON.stringify(report));
      else {
        const times = column => report.final.map(state => state[column] ?? "—").join("/");
        t.diagnostic(`${policy} · primire A/B ${times(0)} ms · preluare A/B ${times(1)} ms` +
          ` · ${report.fragments} fragmente · final ${report.end} ms`);
      }
      return report;
    };
    const baseline = await run("product");
    const candidate = await run("tail");
    verify(baseline, product);
    verify(candidate, tail);
    check(baseline, candidate);
  });
}

for (const [delay, times, writes] of [[0, [720, 960, 30960], 202], [3750, [4230, 4470, 34470], 206]]) {
  pair(`60 ms, întârziere ${delay} ms`, { partMs: 60, delay }, times, times, (p, q) => {
    assert.deepEqual([p.writes, q.writes], [writes, writes]);
    assert.deepEqual([p.peak, q.peak, q.peakCentral], [2, 6, 2]);
    assert.ok(q.end > p.end);
  });
}

pair("preluarea rapidă poate aștepta două repetări", { partMs: 60, delay: 0, takeAt: 2000 },
  [720, 960, 3960], [720, 960, 6960], (p, q) => assert.equal(q.writes - p.writes, 4));
pair("răspuns vechi după preluare", { partMs: 60, delay: 0, stale: true },
  [2220, 2460, 30960], [2220, 2460, 30960], (p, q) => {
    for (const r of [p, q]) assert.equal(r.responses[1].staleAfterTaken, 1);
  });
pair("125 ms", { partMs: 125 }, [4750, 6250, 37750], [4750, 5250, 34500],
  (p, q) => assert.deepEqual([p.drops, q.drops], [11, 0]));
pair("primele răspunsuri pierdute la 125 ms", { partMs: 125, selected: 0, loss: "firstReplies" },
  [6750, 8250, 40250], [6250, 7750, 38000], (p, q) => {
    for (const r of [p, q]) assert.deepEqual(r.responses.map(s => s.lost), [2, 1]);
  });

for (const order of [[0, 1], [1, 0]]) {
  const [first, second] = order;
  const slow = { order, selected: second, partMs: 375 };

  for (const [partMs, identical, expected] of [
    [374, 8, [7492, 11980, 44892]], [375, 8, [7500, 12000, 39000]], [376, 7, [9012, 10516, 40596]],
  ]) {
    pair(`saturație la ${partMs} ms`, { ...slow, partMs }, [36 * partMs, 48 * partMs, null],
      expected, (p, q) => {
        assert.equal(p.requests[first].peakIdentical, identical);
        assert.equal(p.requests[second].queueFull, 75);
        assert.equal(p.requests[second].lastIn, 6000);
        assert.ok(q.requests.every(s => s.lastAtDesk >= q.takeAt));
        assert.deepEqual([p.peak, q.peak, q.drops], [8, 8, 0]);
        if (partMs === 375) {
          assert.deepEqual([p.writes, p.drops, p.end], [97, 148, 145500]);
          assert.deepEqual([q.writes, q.merged, q.end], [88, 62, 132000]);
        }
      });
  }
  pair("preluarea primei alerte la 375 ms", { ...slow, selected: first },
    [13500, 18000, 132000], [7500, 12000, 43500]);
  pair("nouă exemplare înainte de a doua alertă", { ...slow, burst: 9 },
    [132000, null, null], [9000, 12000, 43500], (p, q) => {
      assert.equal(p.received[second], null);
      assert.equal(p.takenAt, null);
      assert.equal(p.requests[second].queueFull, 80);
      assert.deepEqual(q.received.map(at => at !== null), [true, true]);
      assert.equal(q.drops, 0);
    });
  pair("retur fără întârziere la 375 ms", { ...slow, delay: 0 },
    [7500, 12000, null], [6000, 7500, 39000]);
  pair("retur întârziat cu 12,5 s", { ...slow, delay: 12500 },
    [132000, null, null], [18000, 21000, 58500]);
  pair("primele cereri pierdute", { ...slow, loss: "firstRequests" },
    [19500, null, null], [12000, 15000, 40500], (p, q) => {
      for (const r of [p, q]) assert.deepEqual(r.requests.map(s => s.lost), [1, 1]);
    });
  pair("primele răspunsuri pierdute", { ...slow, loss: "firstReplies" },
    [132000, null, null], [13500, 16500, 45000], (_, q) => {
      assert.equal(q.responses[second].lost, 2);
    });

  // Re-run the three counterexamples in burst and their mirror images.
  for (const [partMs, selected, takeAt, product, tail] of [
    [125, first, 119000, [4750, 6250, 125250], [4750, 5250, 125000]],
    [150, first, 119900, [4950, 6750, 125550], [4950, 5550, 126900]],
    [100, second, 119900, [4550, 5750, 125500], [4550, 4950, 126350]],
  ]) {
    pair(`preluare la ${takeAt} ms, fragment ${partMs} ms`, { order, partMs, selected, takeAt },
      product, tail, (p, q) => {
        for (const r of [p, q]) {
          assert.ok(r.deadline.states.every(([at, taken]) => at !== null && taken === null));
          assert.ok(r.requests[selected].lastAtDesk >= takeAt);
        }
      });
  }

  for (const [partMs, product, tail] of [
    [60, [5730, 5970, null], [5730, 5970, 125450]],
    [375, [132000, null, null], [13500, 16500, 138000]],
    [1000, [156000, null, null], [36000, 40000, 168000]],
  ]) {
    const delay = partMs === 1000 ? 7500 : 3750;
    pair(`119,9 s cu pierderi la ${partMs} ms`,
      { ...slow, partMs, delay, takeAt: 119900, loss: "firstReplies" }, product, tail, (_, q) => {
        assert.equal(q.responses[second].lost, 2);
        assert.equal(q.deadline.states[second][1], null);
        if (partMs === 1000) assert.equal(q.peakCentral, 8);
      });
  }

  pair("preluare în pauză, apoi o conexiune nouă", { ...slow, outage: [24750, 34500] },
    [13500, 18000, 52500], [7500, 12000, 46500], (p, q) => {
      for (const { pause, final, requests } of [p, q]) {
        assert.equal(pause.abandonedParts, 1);
        assert.deepEqual(pause.after.states, final.map(([at]) => [at, null]));
        assert.deepEqual(requests.map(s => s.offline), [6, 6]);
        assert.equal(pause.after.pending + pause.after.held + pause.after.delayed, 0);
      }
      assert.equal(q.pause.before.held, 4);
    });
}

// These are failures of the simulated exercise, even if the test passes.
pair("întrerupere după expirare, confirmarea se pierde numai în prototip",
  { partMs: 150, selected: 0, takeAt: 119900, outage: [126000, 135000] },
  [4950, 6750, 125550], [4950, 5550, null], (p, q) => {
    assert.equal(p.pause.before.states[0][1], 125550);
    assert.equal(q.takenAt, 119900);
    assert.equal(q.end, 135000);
  });
pair("revenire la 117 s, prea puține repetări pentru rezervă",
  { partMs: 60, takeAt: 119900, outage: [108250, 117000] },
  [4230, 4470, null], [4230, 4470, null], (p, q) => {
    for (const r of [p, q]) assert.equal(r.requests[1].lastAtDesk, 118980);
  });
pair("preluare după ultima cerere", { partMs: 60, takeAt: 122000 },
  [4230, 4470, null], [4230, 4470, null], (_, q) => {
    assert.equal(q.requests[1].lastAtDesk, 121460);
    assert.equal(q.takenAt, 122000);
  });
pair("pierdem toate răspunsurile cu preluarea", { partMs: 375, takeAt: 119900, loss: "allTaken" },
  [13500, 18000, null], [7500, 12000, null], (_, q) => {
    assert.equal(q.responses[1].lost, 3);
    assert.equal(q.end, 141000);
  });

test("La capacitate se eliberează doar o copie redundantă, apoi se refuză explicit", () => {
  const tail = new Tail();
  const a = { port: 0, slot: 0, packet: "a" };
  const b = { port: 1, slot: 1, packet: "a" };
  const reply = { port: 2, slot: 0, packet: "a" };
  const pending = [a, b, reply, reply, reply, reply];
  assert.deepEqual(tail.offer(0, a, []).send, [a]);
  tail.offer(1, { ...a }, pending);
  tail.offer(2, { ...a }, pending);
  assert.equal(tail.held.length, 2);
  assert.deepEqual(tail.offer(3, reply, pending), { send: [reply], merged: [a], refused: [] });
  pending.push(reply);
  assert.deepEqual(tail.offer(4, b, pending), { send: [], merged: [], refused: [b] });
  assert.equal(tail.held.length, 1);
});

test("Un alt pachet pe același slot nu se reunește cu cererea precedentă", () => {
  const tail = new Tail();
  const a = { port: 0, slot: 0, packet: "primul" };
  const other = { ...a, packet: "altul" };
  tail.offer(0, a, []);
  tail.offer(10, { ...a }, [a]);
  assert.deepEqual(tail.offer(20, other, [a]), { send: [a, other], merged: [], refused: [] });
  assert.deepEqual(tail.release(3000), []);
});
