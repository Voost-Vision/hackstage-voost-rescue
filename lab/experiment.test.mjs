import test from "node:test";
import assert from "node:assert/strict";
import "../web/mesh.js";
import "./network.js";
import "./experiment.js";

const { Experiment } = MeshLab;
const reload = lab => new Experiment(JSON.parse(JSON.stringify(lab.state)));
async function steps(lab, count) {
  for (let i = 0; i < count; i++) await lab.step();
}

test("Două alerte din același loc, un singur caz preluat, legătură întreruptă și reluată", async () => {
  let lab = new Experiment();
  lab.scenario("demo");
  assert.equal(await lab.take(0), false);
  await lab.send(0);
  await lab.send(1);
  const ids = lab.state.phones.map(p => p.id);
  assert.notEqual(ids[0], ids[1]);
  await steps(lab, 3);
  assert.equal(lab.state.cases.length, 0);
  lab.state.config.devices.R1.enabled = true;
  await lab.step();
  assert.equal(lab.state.cases.length, 0);
  await lab.step();
  assert.equal(lab.state.cases.length, 2);
  assert.deepEqual(lab.state.phones.map(p => p.received), [null, null]);
  await steps(lab, 2);
  assert.deepEqual(lab.state.phones.map(p => p.received), [7000, 7000]);
  lab.state.config.devices.R1.enabled = false;
  assert.equal(await lab.take(1), true);
  assert.equal(await lab.take(1), false);
  await steps(lab, 3);
  lab = reload(lab);
  assert.deepEqual(lab.state.cases.map(c => c.taken), [null, 7000]);
  assert.deepEqual(lab.state.phones.map(p => p.taken), [null, null]);
  assert.deepEqual(lab.state.phones.map(p => p.received), [7000, 7000]);
  assert.equal(await lab.phones[0].confirm(lab.state.flows[1].reply.packet), false);
  lab.state.config.devices.R1.enabled = true;
  await steps(lab, 2);
  assert.deepEqual(lab.state.phones.map(p => p.taken), [null, 12000]);
  assert.deepEqual(lab.state.cases.map(c => c.id), ids);
  assert.equal(await lab.send(1), false);
});

test("Alertă prin două relee, retur direct, preluare pe Wi-Fi", async () => {
  const lab = new Experiment();
  lab.scenario("chain");
  await lab.send(0);
  await steps(lab, 3);
  const flow = lab.state.flows[0];
  assert.deepEqual(flow.receipts.alert.map(h => h.to), ["R1", "R2", "O"]);
  lab.scenario("direct");
  lab.state.config.endpoint = false;
  await steps(lab, 2);
  assert.equal(lab.phones[0].state.received, null);
  lab.state.config.endpoint = true;
  await lab.step();
  assert.equal(flow.receipts.received[0].via, "Internet");
  assert.equal(lab.phones[0].state.taken, null);
  lab.scenario("local");
  await lab.take(0);
  await lab.step();
  assert.equal(flow.receipts.taken[0].via, "Wi-Fi Verde");
  assert.equal(lab.phones[0].state.taken, 7000);
});

test("Copii concurente prin Internet, Wi-Fi și Bluetooth, fără dublarea cazului", async () => {
  const lab = new Experiment();
  lab.scenario("parallel");
  await lab.send(0);
  await steps(lab, 2);
  assert.equal(lab.state.cases.length, 1);
  assert.equal(lab.state.flows[0].arrivals, 3);
  assert.equal(lab.phones[0].state.received, 2000);
  assert.equal(lab.phones[0].state.taken, null);
  await steps(lab, 5);
  assert.equal(lab.state.cases[0].taken, null);
});

test("Releul păstrează copia între două legături care nu coexistă, inclusiv după repornire", async () => {
  let lab = new Experiment();
  lab.scenario("bridge");
  lab.state.config.endpoint = false;
  await lab.send(0);
  await lab.step();
  lab = reload(lab);
  lab.state.config.devices.A.bt = false;
  lab.state.config.endpoint = true;
  await lab.step();
  assert.equal(lab.state.cases.length, 1);
  await lab.take(0);
  await lab.step();
  assert.equal(lab.state.phones[0].received, null);
  lab.state.config.endpoint = false;
  lab.state.config.devices.A.bt = true;
  await lab.step();
  assert.deepEqual(lab.state.flows[0].receipts.taken.map(h => h.via), ["Internet", "Bluetooth"]);
  assert.equal(lab.state.phones[0].taken, 4000);
  assert.equal(lab.state.phones[0].received, 4000);
});

test("Expirare la 120 s cu caz primit, preluare și reluare fără alertă nouă", async () => {
  let lab = new Experiment();
  lab.scenario("direct");
  await lab.send(0);
  await lab.step();
  lab.conditions(100, 91);
  await steps(lab, 119);
  const { id, until, received } = lab.state.phones[0];
  assert.equal(until, null);
  assert.equal(received, null);
  assert.equal(lab.state.flows[0].lost, 118);
  await lab.take(0);
  lab = reload(lab);
  lab.conditions(0, 91);
  await lab.step();
  assert.equal(lab.state.phones[0].taken, null);
  assert.equal(lab.resume(0), true);
  await lab.step();
  assert.equal(lab.state.cases.length, 1);
  assert.equal(lab.state.cases[0].id, id);
  assert.equal(lab.state.flows[0].arrivals, 2);
  assert.equal(lab.state.phones[0].taken, 122000);
  assert.equal(lab.resume(0), false);
});

test("Pierderi reproductibile după reîncărcare, cu chei și pachete independente de seed", async () => {
  const original = new Experiment();
  original.scenario("chain");
  original.conditions(45, 50);
  await original.send(0);
  await steps(original, 3);
  const restored = reload(original);
  await Promise.all([steps(original, 20), steps(restored, 20)]);
  assert.deepEqual(original.state.stream, restored.state.stream);
  assert.deepEqual(original.state.log, restored.state.log);
  assert.ok(original.state.flows[0].lost > 0);
  assert.throws(() => original.conditions(-1, 0), RangeError);
  assert.throws(() => original.conditions(0, 4294967296), RangeError);
});

test("Wi-Fi → Bluetooth → Internet, cu rețele diferite și dispecerat deconectat pe retur", async () => {
  const lab = new Experiment();
  lab.scenario("chain");
  const config = lab.state.config;
  config.devices.A.bt = config.devices.O.bt = false;
  config.devices.A.wifi = config.devices.R1.wifi = true;
  config.devices.R2.internet = config.devices.O.internet = true;
  config.devices.R1.group = "Mov";
  await lab.send(0);
  await steps(lab, 4);
  assert.equal(lab.state.flows[0].attempts, 0);
  config.devices.A.group = "Mov";
  await steps(lab, 3);
  assert.equal(lab.state.cases.length, 1);
  config.desk = false;
  await steps(lab, 3);
  assert.equal(lab.state.phones[0].received, null);
  config.desk = true;
  await steps(lab, 3);
  const receipts = lab.state.flows[0].receipts;
  assert.deepEqual(receipts.alert.map(h => h.via), ["Wi-Fi Mov", "Bluetooth", "Internet"]);
  assert.deepEqual(receipts.received.map(h => h.via), ["Internet", "Bluetooth", "Wi-Fi Mov"]);
  assert.equal(lab.state.phones[0].received, 13000);
});

test("Reluarea după expirare păstrează copia aflată doar la releu", async () => {
  let lab = new Experiment();
  lab.scenario("bridge");
  lab.state.config.endpoint = false;
  await lab.send(0);
  await steps(lab, 120);
  assert.equal(lab.state.cases.length, 0);
  assert.equal(lab.state.phones[0].until, null);
  lab = reload(lab);
  lab.state.config.devices.A.bt = false;
  lab.state.config.endpoint = true;
  assert.equal(lab.resume(0), true);
  await lab.step();
  assert.equal(lab.state.cases.length, 1);
  assert.equal(lab.state.phones[0].received, null);
  lab.state.config.devices.A.bt = true;
  await steps(lab, 2);
  assert.equal(lab.state.cases.length, 1);
  assert.equal(lab.state.phones[0].received, 123000);
});
