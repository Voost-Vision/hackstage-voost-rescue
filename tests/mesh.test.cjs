const test = require("node:test");
const assert = require("node:assert/strict");
require("../web/mesh.js");

const codes = [Mesh.newCode(0), Mesh.newCode(1)];
function trial() {
  let time = 0;
  const now = () => time;
  const phones = codes.map(code => new Mesh.Phone(code, null, undefined, now));
  const desk = new Mesh.Desk(codes, [], undefined, now);
  return { phones, desk, advance: ms => time += ms };
}

test("same place, repeated delivery, operator takes only A during an outage", async () => {
  const { phones: [a, b], desk, advance } = trial();
  await Promise.all([a.send(0, 1), b.send(0, 1)]);
  assert.notEqual(a.state.id, b.state.id);
  const aPacket = a.outgoing();
  advance(2000);
  assert.equal(desk.state.length, 0);
  assert.equal(a.state.received, null);
  const [first, duplicate, other] = await Promise.all([
    desk.receive(0, aPacket), desk.receive(0, a.outgoing()), desk.receive(1, b.outgoing())
  ]);
  assert.equal(desk.state.length, 2);
  assert.equal(await b.confirm(first), false);
  assert.equal(b.state.received, null);
  advance(400);
  await a.confirm(first);
  await b.confirm(other);
  advance(1600);
  assert.equal(desk.take(a.state.id, 0), true);
  assert.equal(desk.take(a.state.id, 0), false);
  assert.equal(a.state.taken, null);
  advance(3000);
  const picked = await desk.receive(0, a.outgoing());
  assert.equal(await b.confirm(picked), false);
  assert.equal(await a.confirm(picked), true);
  assert.equal(await a.confirm(duplicate), false);
  assert.equal(await b.confirm(await desk.receive(1, b.outgoing())), false);
  assert.deepEqual([a.state.received, a.state.taken], [2400, 7000]);
  assert.deepEqual([b.state.received, b.state.taken], [2400, null]);
  assert.equal(desk.state.length, 2);
  assert.equal(a.outgoing(), null);
});

test("expiry with a lost reply preserves the case, resume with same ID after restart", async () => {
  const { phones: [a], desk, advance } = trial();
  await a.send(1, 0);
  await desk.receive(0, a.outgoing());
  advance(Mesh.windowMs + 50);
  assert.equal(a.outgoing(), null);
  assert.deepEqual(a.state.stops, [{ at: Mesh.windowMs, received: false }]);
  assert.equal(desk.state.length, 1);
  desk.take(a.state.id, 0);
  const restarted = new Mesh.Phone(codes[0], JSON.parse(JSON.stringify(a.state)));
  const station = new Mesh.Desk(codes, JSON.parse(JSON.stringify(desk.state)));
  restarted.resume();
  assert.equal(restarted.outgoing(), a.state.packet);
  await restarted.confirm(await station.receive(0, restarted.outgoing()));
  assert.equal(station.state.length, 1);
  assert.equal(restarted.state.taken, restarted.state.received);
  assert.notEqual(restarted.state.taken, null);
});

test("old case on same phone, corruption, wrong direction and wrong slot are ignored", async () => {
  const { phones: [a], desk } = trial();
  await a.send(2, 0);
  const raw = a.outgoing();
  assert.equal(raw.length, 64);
  assert.equal(raw.includes(a.state.id), false);
  assert.equal(await desk.receive(1, raw), null);
  assert.equal(await desk.receive(0, raw.slice(2)), null);
  assert.equal(await desk.receive(0, (raw[0] === "B" ? "A" : "B") + raw.slice(1)), null);
  assert.equal(desk.state.length, 0);
  assert.equal(await a.confirm(raw), false);
  const old = await desk.receive(0, raw);
  const fresh = new Mesh.Phone(codes[0]);
  await fresh.send(2, 0);
  assert.equal(await fresh.confirm(old), false);
  assert.equal(fresh.state.received, null);
  assert.equal(await desk.receive(0, old), null);
});

test("no receipt emitted when station storage fails", async () => {
  const station = new Mesh.Desk(codes, [], () => { throw new Error("storage"); });
  const a = new Mesh.Phone(codes[0]);
  await a.send(0, 0);
  await assert.rejects(station.receive(0, a.outgoing()), /storage/);
  assert.equal(station.state.length, 0);
  assert.equal(a.state.received, null);
});

test("unanswered attempt, late evidence and a typo in the pairing code", async () => {
  const { phones: [a], desk, advance } = trial();
  await a.send(1, 2);
  advance(6300);
  a.stop();
  assert.deepEqual(a.state.stops, [{ at: 6300, received: false }]);
  assert.equal(a.outgoing(), null);
  advance(500);
  await a.confirm(await desk.receive(0, a.state.packet));
  assert.equal(a.state.received, 6800);
  assert.equal(a.state.taken, null);
  const typo = codes[0].slice(0, -1) + (Number(codes[0][15]) + 1) % 10;
  assert.throws(() => Mesh.slotOf(typo));
});

test("fictitious fixes cross the radio encrypted without changing its size or slot", async () => {
  const { desk } = trial();
  for (const point of [null, { x: 0, y: 31, quality: 1 }, { x: 15, y: 16, quality: 2 },
                       { x: 16, y: 15, quality: 3 }, { x: 31, y: 0, quality: 1 }]) {
    const phone = new Mesh.Phone(codes[1]);
    assert.ok(await phone.send(2, 1, point));
    assert.equal(phone.outgoing().length, 64);
    assert.ok(!phone.outgoing().includes(Mesh.places[2]));
    const reply = await desk.receive(1, phone.outgoing());
    assert.ok(await phone.confirm(reply));
    const entry = desk.state.at(-1);
    assert.deepEqual(entry.point, point);
    assert.deepEqual([entry.place, entry.reason], [2, 1]);
    assert.equal(Mesh.locationLabel(entry), Mesh.locationLabel(phone.state));
    assert.match(Mesh.locationLabel(entry), point ? /la trimitere/ : /fără poziție/);
  }
  assert.equal(desk.state.length, 5);
  const a = new Mesh.Phone(codes[0]);
  for (const x of [-1, 32, 1.5, "1", NaN]) assert.equal(await a.send(0, 0, { x, y: 0, quality: 1 }), false);
  assert.equal(await a.send(0, 0, { x: 0, y: 0, quality: 4 }), false);
  assert.equal(a.outgoing(), null);
});

test("late receipt or take records the same timeout before and after the retry timer", async () => {
  for (const received of [false, true]) {
    for (const taken of [false, true]) {
      if (received && !taken) continue;
      for (const timerFirst of [true, false]) {
        const { phones: [a], desk, advance } = trial();
        await a.send(0, 0);
        const packet = a.outgoing();
        const receipt = await desk.receive(0, packet);
        if (received) await a.confirm(receipt);
        if (taken) desk.take(a.state.id, 0);
        const late = taken ? await desk.receive(0, packet) : receipt;
        advance(Mesh.windowMs + (taken ? 0 : 200));
        if (timerFirst) assert.equal(a.outgoing(), null);
        assert.equal(await a.confirm(late, () => assert.fail("route after deadline")), true);
        assert.equal(a.state.until, null);
        assert.equal(a.outgoing(), null);
        assert.deepEqual(a.state.stops, [{ at: Mesh.windowMs, received }]);
        assert.equal(a.state.received, received ? 0 : taken ? Mesh.windowMs : Mesh.windowMs + 200);
        assert.equal(a.state.taken, taken ? Mesh.windowMs : null);
        assert.equal(await a.confirm(late), false);
        assert.equal(a.state.stops.length, 1);
      }
    }
  }
});
