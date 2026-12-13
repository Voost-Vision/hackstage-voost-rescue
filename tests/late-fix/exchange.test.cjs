"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
require("../../web/mesh.js");
require("../../network/desk.js");
require("../../network/fast/fast.js");
require("../../desktop/transport.js");

const fix = { lat: 1.23456748, lon: -1.76543246, accuracy: 9.16, ageMs: 200.5 };
const expected = { lat: 1.234567, lon: -1.765432, accuracy: 9.3, ageMs: 201 };

function relay(slot, packet) {
  assert.match(packet, /^[A-Za-z0-9+/]{61}[AQgw]==$/);
  const assembler = new DesktopBLE.Assembler();
  const frames = DesktopBLE.fragments(slot, packet).map(part => assembler.push(new DataView(part.buffer)));
  assert.deepEqual(frames, [null, null, null, { slot, packet }]);
  return frames.at(-1).packet;
}

for (const selected of [0, 1]) {
  test("FastBLE la 51 s · reconectare după preluare doar " + "AB"[selected] +
    ", primire întârziată pe celălalt telefon", async t => {
    let ms = 0;
    const now = () => ms;
    const codes = [Mesh.newCode(0), Mesh.newCode(1)];
    const phones = codes.map(code => new Mesh.Phone(code, null, undefined, now));
    const desk = new Mesh.Desk(codes, [], undefined, () => ms + 800000);
    const fast = new FastBLE(desk, () => assert.fail("răspuns nesolicitat"));
    const other = 1 - selected;
    const chosen = phones[selected], waiting = phones[other];
    const offline = { canSendLateGeo: false };
    const sos = [], receipts = [];
    for (const p of phones) {
      assert.ok(await p.sendGeo(0, null, { allowLateGeo: true }));
      sos.push(p.outgoing());
      receipts.push(await fast.receive(p.slot, relay(p.slot, sos[p.slot])));
    }
    ms = 200;
    assert.ok(await chosen.confirm(receipts[selected]));
    ms = 500;
    assert.ok(desk.take(chosen.state.id, selected));
    ms = 900;
    const take = await fast.receive(selected, chosen.outgoing());
    assert.ok(await chosen.confirm(take));
    assert.equal(await waiting.confirm(take), false);
    assert.equal(waiting.state.received, null);
    fast.clear();

    ms = 2000;
    for (const p of phones) assert.ok(await p.addLateGeo({ ...fix, lat: fix.lat + p.slot }));
    for (ms = 3000; ms < 51000; ms += 1500) {
      assert.equal(chosen.outgoing(offline), null);
      assert.equal(waiting.outgoing(), sos[other]);
    }
    assert.equal(ms, 51000);
    assert.equal(waiting.outgoing(), sos[other]);
    assert.ok(await waiting.confirm(receipts[other]));
    const points = phones.map(p => p.outgoing());
    const replies = [];
    for (const p of phones) {
      const { slot } = p;
      assert.ok(points[slot] && points[slot] !== sos[slot]);
      assert.equal(await fast.receive(1 - slot, points[slot]), null);
      replies.push(relay(slot, await fast.receive(slot, relay(slot, points[slot]))));
      assert.equal(desk.state[slot].lateGeo.delayMs, 2000);
      assert.equal(desk.state[slot].lateGeo.lat, expected.lat + slot);
    }
    assert.equal(waiting.outgoing(), sos[other]);
    ms = 52500;
    const saved = desk.state;
    for (const p of phones) {
      const { slot } = p;
      assert.equal(await p.confirm(take), false);
      assert.equal(await p.confirm(receipts[slot]), false);
      assert.equal(await p.confirm(replies[1 - slot], () => assert.fail("alt telefon")), false);
      assert.equal(p.state.lateGeoConfirmed, undefined);
      assert.equal(p.outgoing(), points[slot]);
      assert.ok(await p.confirm(await fast.receive(slot, points[slot])));
      assert.equal(await p.confirm(replies[slot]), false);
      assert.equal(p.state.received, slot === selected ? 200 : 51000);
      assert.equal(p.state.taken, slot === selected ? 900 : null);
      assert.equal(p.state.lateGeoConfirmed, 52500);
      assert.equal(p.outgoing(), slot === selected ? null : sos[slot]);
    }
    assert.equal(desk.state, saved);
    assert.equal(desk.state.length, 2);
    for (const c of desk.state) {
      assert.equal(c.id, phones[c.slot].state.id);
      assert.equal(c.received, 800000);
      assert.equal(c.taken, c.slot === selected ? 800500 : null);
    }
    t.diagnostic("Două completări la 51 s, ambele confirmate la 52,5 s. Preluare numai pe " + "AB"[selected]);
  });

  for (const fast of [false, true]) {
    test((fast ? "FastBLE" : "Desk") + " · preluare doar " + "AB"[selected] + ", apoi punct pe cazul preluat", async t => {
      let ms = 100;
      const now = () => ms;
      const saved = [], pushed = [];
      const station = new Station(null, data => saved.push(structuredClone(data.cases)), undefined, now);
      const phones = station.codes.map(code => new Mesh.Phone(code, null, undefined, now));
      const { desk } = station;
      const target = fast ? new FastBLE(desk, (slot, packet) => {
        pushed.push(relay(slot, packet));
        assert.equal(slot, selected);
        return true;
      }) : desk;
      async function exchange(slot, packet) {
        return relay(slot, await target.receive(slot, relay(slot, packet)));
      }

      const other = 1 - selected;
      const a = phones[selected], b = phones[other];
      await Promise.all(phones.map(p => p.sendGeo(1, null, { allowLateGeo: true })));
      const sos = phones.map(p => p.outgoing()); // Prima trimitere se pierde pe ambele sloturi.
      ms = 500;
      assert.ok(await b.addLateGeo(fix));
      assert.equal(b.outgoing(), sos[other]);
      assert.equal(desk.state.length, 0);
      ms = 1000;
      const receipts = [];
      for (const phone of phones) {
        const { slot } = phone;
        assert.equal(phone.outgoing(), sos[slot]);
        receipts.push(await exchange(slot, phone.outgoing()));
        assert.equal(phone.outgoing(), sos[slot]); // Nici răspunsul încă în tranzit nu e dovadă.
      }
      assert.deepEqual(desk.state.map(c => c.slot), [0, 1]);
      ms = 1100;
      for (const phone of phones) assert.ok(await phone.confirm(receipts[phone.slot]));

      // Celălalt telefon pierde confirmarea completării. Copiile nu schimbă ordinea fișelor.
      ms = 1600;
      const bLate = b.outgoing();
      assert.notEqual(bLate, sos[other]);
      const bLost = await exchange(other, bLate);
      assert.equal(await b.confirm(receipts[other]), false);
      assert.equal(b.state.lateGeoConfirmed, undefined);
      assert.equal(await a.confirm(bLost), false);
      assert.equal(b.outgoing(), sos[other]);
      const before = saved.length;
      ms = 3200;
      assert.equal(b.outgoing(), bLate);
      const bReply = await exchange(other, bLate);
      assert.notEqual(bReply, bLost);
      assert.equal(saved.length, before);
      assert.ok(await b.confirm(bReply));
      assert.equal(b.outgoing(), sos[other]);
      assert.equal(b.lateGeoUntil, null);
      assert.equal(b.state.taken, null);

      ms = 3800;
      const original = desk.state[selected];
      assert.ok(station.take(original));
      assert.equal(a.state.taken, null);
      if (fast) assert.ok(await target.afterTake(original));
      const taken = fast ? pushed[0] : await exchange(selected, a.outgoing());
      assert.equal(await b.confirm(taken), false);
      ms = 4100;
      assert.ok(await a.confirm(taken));
      assert.equal(a.state.until, null);
      assert.equal(a.outgoing(), null);
      assert.equal(a.lateGeoUntil, 30100);
      assert.equal(a.state.lateGeoConfirmed, undefined);

      ms = 6300;
      assert.ok(await a.addLateGeo(fix));
      const aLate = a.outgoing();
      assert.notEqual(aLate, sos[selected]);
      assert.equal(await target.receive(other, aLate), null);
      const aLost = await exchange(selected, aLate);
      assert.equal(await a.confirm(taken), false);
      assert.equal(await a.confirm(receipts[selected]), false);
      assert.equal(a.state.lateGeoConfirmed, undefined);
      assert.equal(await b.confirm(aLost), false);
      ms = 8400;
      assert.equal(a.outgoing(), aLate);
      let authenticated = 0;
      assert.ok(await a.confirm(await exchange(selected, aLate), () => authenticated++));
      assert.equal(authenticated, 1);
      assert.equal(a.lateGeoUntil, null);
      assert.equal(a.outgoing(), null);
      assert.equal(await a.confirm(aLost), false);
      assert.equal(await b.confirm(bLost), false);

      assert.equal(saved.length, 6); // Initializare, 2 SOS, 2 completări, 1 preluare.
      assert.deepEqual(saved.at(-1), desk.state);
      assert.deepEqual(desk.state.map(c => c.slot), [0, 1]);
      for (const p of phones) {
        const c = desk.state[p.slot];
        assert.equal(c.id, p.state.id);
        assert.equal(c.received, 1000);
        assert.equal(c.taken, p === a ? 3800 : null);
        assert.equal(c.geo, null);
        assert.deepEqual(c.lateGeo, { ...expected, delayMs: p === a ? 6200 : 400 });
        assert.equal(p.state.sent, 100);
        assert.equal(p.state.packet, sos[p.slot]);
        assert.equal(p.state.received, 1100);
        assert.equal(p.state.taken, p === a ? 4100 : null);
        assert.equal(p.state.lateGeoConfirmed, p === a ? 8400 : 3200);
        assert.equal(p.state.geo, null);
        assert.equal(p.state.lateGeo, undefined);
        assert.match(Mesh.locationLabel(c), /Poziție după SOS.*1\.234567, -1\.765432.*±10 m/);
        assert.match(Mesh.locationLabel(c), p === a ? /6,2 s/ : /sub 1 s/);
        assert.doesNotMatch(Mesh.locationLabel(c), /la SOS|la trimitere/);
      }
      t.diagnostic(phones.map((p, i) => "AB"[i] + (p.state.taken == null ? " primită" : " preluată")).join(", "));
    });
  }
}

test("FastBLE · preluare după completare, răspunsurile ajung în ordine inversă", async () => {
  let ms = 0, pushed;
  const now = () => ms;
  const code = Mesh.newCode(0);
  const phone = new Mesh.Phone(code, null, undefined, now);
  const desk = new Mesh.Desk([code], [], undefined, now);
  const fast = new FastBLE(desk, (_, packet) => { pushed = packet; return true; });
  await phone.sendGeo(0, null, { allowLateGeo: true });
  const receipt = await fast.receive(0, phone.outgoing());
  assert.ok(await phone.confirm(receipt));
  ms = 400;
  assert.ok(await phone.addLateGeo(fix));
  const late = phone.outgoing();
  const stale = await fast.receive(0, late);
  const entry = desk.state[0];
  ms = 120000;
  assert.equal(phone.lateGeoUntil, null);
  assert.ok(desk.take(entry.id, 0));
  assert.ok(await fast.afterTake(entry));
  assert.ok(await phone.confirm(pushed));
  assert.equal(phone.state.lateGeoConfirmed, ms);
  assert.equal(phone.state.taken, ms);
  assert.equal(phone.state.received, 0);
  assert.equal(await phone.confirm(stale), false);
  assert.equal(await phone.confirm(receipt), false);
  assert.equal(phone.outgoing(), null);
  assert.equal(desk.state.length, 1);
});
