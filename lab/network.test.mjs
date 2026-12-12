import test from "node:test";
import assert from "node:assert/strict";
import "./network.js";
import { crowd } from "./crowd.mjs";

const { sources, pairs, configuration, network, routes, wave, advance } = LabNetwork;

test("Toate cele 8⁵ combinații de comutatoare, ambele telefoane, dus și retur, endpoint pornit/oprit", () => {
  const config = configuration("direct");
  config.neighbors = [...pairs];
  const ids = ["A", "B", "R1", "R2", "O"];
  const masks = {};
  // Independent count of direct, one-relay and two-relay paths on a shared LAN
  // with all devices in Bluetooth range. Distinct media are distinct paths.
  function count(a, b) {
    const shared = masks[a] & masks[b];
    return Number(!!(shared & 1)) + Number(!!(shared & 2)) +
      Number(b === "O" && config.endpoint && !!(shared & 4));
  }
  for (let bits = 0; bits < 8 ** ids.length; bits++) {
    for (const [i, id] of ids.entries()) {
      const mask = masks[id] = (bits >> (i * 3)) & 7;
      Object.assign(config.devices[id], { bt: !!(mask & 1), wifi: !!(mask & 2), internet: !!(mask & 4) });
    }
    for (const source of sources) {
      for (const endpoint of [true, false]) {
        config.endpoint = endpoint;
        const graph = network(config, source);
        const first = count(source, "R1");
        const second = count(source, "R2");
        const x = count("R1", "O");
        const y = count("R2", "O");
        const expected = count(source, "O") + first * x + second * y +
          count("R1", "R2") * (first * y + second * x);
        for (const [start, end] of [[source, "O"], ["O", source]]) {
          assert.equal(routes(graph, start, end).length, expected);
          // B's switches cannot affect A. Run the transport on each distinct four-node tuple.
          if (source !== "A" || masks.B !== 0) continue;
          const batch = wave(start);
          let delivered = 0;
          for (let t = 0; t < 3; t++) {
            delivered += advance(batch, graph, end, () => "sent").filter(e => e.result === "arrived").length;
          }
          assert.equal(delivered, expected);
        }
      }
    }
  }
});

test("Rețele Wi-Fi distincte, vecinătate Bluetooth, serviciu public și stație", () => {
  const config = configuration("local");
  const count = () => routes(network(config, "A"), "A", "O").length;
  config.endpoint = false;
  assert.equal(count(), 1);
  config.devices.O.group = "Mov";
  assert.equal(count(), 0);
  config.devices.A.bt = config.devices.O.bt = true;
  assert.equal(count(), 0);
  config.neighbors.push("A-O");
  assert.equal(count(), 1);
  config.devices.A.internet = config.devices.O.internet = true;
  assert.equal(count(), 1);
  config.endpoint = true;
  assert.equal(count(), 2);
  config.desk = false;
  assert.equal(count(), 0);
});

for (const size of [1000, 2000]) {
  test(size + " de persoane · participare parțială, pierderi reproductibile, limită la stație", () => {
    let transfers = 0;
    const run = crowd(size, {}, ({ from, to }, people) => {
      if (from !== "O") assert.equal(people[from].app, true);
      if (to !== "O") assert.equal(people[to].app, true);
      transfers++;
    });
    assert.equal(run.attempts, transfers);
    assert.deepEqual(run, crowd(size));
    assert.notEqual(run.lost, crowd(size, { seed: 8 }).lost);
    assert.ok(run.withoutApp > 0 && run.forwarded > 0 && run.lost > 0 && run.deferred > 0);
    assert.equal(run.forwardedWithoutApp, 0);
    assert.ok(run.confirmed > 0 && run.confirmed <= run.cases && run.cases <= run.alerts);
    assert.equal(run.unconfirmed + run.confirmed, size / 10);
    assert.equal(crowd(size, { capacity: 0 }).cases, 0);
  });

  test(size + " de persoane · fără aplicație, fără pierderi și pierdere totală", () => {
    const absent = crowd(size, { apps: 0, loss: 0 });
    assert.equal(absent.withoutApp, size * 0.9);
    assert.equal(absent.attempts, 0);
    assert.equal(absent.cases, 0);
    const reliable = crowd(size, { apps: 100, loss: 0, capacity: 10000 });
    assert.equal(reliable.lost, 0);
    assert.ok(reliable.cases > 0);
    assert.equal(reliable.confirmed, reliable.cases);
    const lost = crowd(size, { apps: 100, loss: 100 });
    assert.ok(lost.attempts > 0);
    assert.equal(lost.lost, lost.attempts);
    assert.equal(lost.confirmed, 0);
    assert.equal(lost.cases, 0);
  });
}
