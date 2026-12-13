"use strict";

// From the repo root, include this file in the existing offline radio run:
// RECOVERY_STRICT=1 bash chain/tests/recovery/run.sh "$PWD/tests/android-point-routes/routes.cjs"
const assert = require("node:assert/strict");
const { spawn } = require("node:child_process");
const { once } = require("node:events");
const { createInterface } = require("node:readline");
const { test } = require("node:test");
require("../../web/mesh.js");

const ids = "AB";
const slots = [0, 1];
const changeAt = 67000;

async function exercise(t, chosen, destination) {
  const build = process.env.RECOVERY_BUILD;
  assert.ok(build, "Rulează prin chain/tests/recovery/run.sh");
  const radio = spawn("java", ["-Xmx128m", "-Djava.library.path=" + build,
    "-cp", build + "/radio", "android.bluetooth.Field", build + "/apps"],
    { stdio: ["pipe", "pipe", "inherit"], timeout: 30000 });
  const exit = once(radio, "close");
  const lines = createInterface({ input: radio.stdout })[Symbol.asyncIterator]();
  t.after(async () => {
    radio.stdin.end();
    assert.deepEqual(await exit, [0, null]);
  });

  const id = ids[chosen];
  const codes = slots.map(s => Mesh.newCode(s));
  let time = -6000;
  const clock = () => time;
  const desk = new Mesh.Desk(codes, [], undefined, clock);
  const phones = codes.map(code => new Mesh.Phone(code, null, undefined, clock));
  const selected = phones[chosen];
  const connected = new Set(), ready = new Set(), path = [];
  let commands = [], point, proofs = 0, lastOtherReply = null;

  async function advance(ms) {
    radio.stdin.write([...commands, "advance " + ms].join(",") + "\n");
    commands = [];
    time += ms;
    for (;;) {
      const { value, done } = await lines.next();
      assert.ok(!done, "Pas radio incomplet");
      const [host, event, port, index, packet] = value.split(" ");
      if (host === "end") {
        assert.equal(Number(event), time + 6000);
        return;
      }
      if (host === id && event === "registered") path.push(port);
      if (event === "status" && ids.includes(host)) {
        if (port === "ready") {
          ready.add(host);
          connected.add(host);
        } else connected.delete(host);
      }
      if (event !== "packet") continue;
      const slot = Number(index);
      assert.ok(slots.includes(slot));
      const phone = phones[slot];
      if (host === "D") {
        const supplement = packet !== phone.state.packet;
        if (supplement) {
          assert.equal(slot, chosen);
          assert.equal(packet, point);
          if (time < changeAt || path.at(-1) !== destination) continue;
        }
        const reply = await desk.receive(slot, packet);
        assert.ok(reply);
        if (supplement && ++proofs === 1) continue; // Lose the first proof on the usable route.
        commands.push(`reply D ${slot} ${reply}`);
      } else {
        assert.equal(host, ids[slot]);
        let valid = false;
        await phone.confirm(packet, () => { valid = true; });
        assert.ok(valid);
        commands.push(`confirmed ${host} ${packet}`);
        if (slot !== chosen) {
          assert.equal(phone.state.taken, null);
          lastOtherReply = time;
        } else if (phone.state.lateGeoConfirmed != null) commands.push("stop " + host);
      }
    }
  }

  await advance(6000);
  assert.deepEqual([...connected].sort(), [...ids]);
  for (const slot of slots) assert.ok(await phones[slot].sendGeo(0, null, { allowLateGeo: slot === chosen }));
  while (time < Mesh.windowMs) {
    if (time === 2500) assert.ok(await selected.addLateGeo({ lat: 1, lon: -2, accuracy: 10, ageMs: 200 }));
    if (time === 5000) commands.push(`restore ${id}R`);
    if (time === 11000) {
      assert.deepEqual(path, ["L"]);
      assert.ok(desk.take(selected.state.id, chosen));
    }
    if (time === changeAt) {
      assert.deepEqual(path, ["L", "R"], "Telefonul trebuie să încerce R și să rămână conectat");
      assert.ok(selected.state.taken >= 11000 && selected.state.taken < changeAt);
      assert.equal(selected.state.lateGeoConfirmed, undefined);
      commands.push(destination === "M" ? `restore ${id}M` : `cut ${id}R`);
    }
    if (destination === "R" && time === 85000) {
      assert.deepEqual(path, ["L", "R", "L"]);
      assert.equal(selected.state.lateGeoConfirmed, undefined);
      commands.push(`restore ${id}R`);
    }
    for (const slot of slots) {
      const host = ids[slot], phone = phones[slot];
      if (!connected.has(host) || (time % 1500 !== 0 && !ready.has(host))) continue;
      const packet = phone.outgoing();
      if (!packet) continue;
      if (phone.state.taken !== null) assert.notEqual(packet, phone.state.packet);
      if (packet !== phone.state.packet) point ??= packet;
      commands.push(`send ${host} ${packet}`);
    }
    ready.clear();
    await advance(100);
  }

  assert.deepEqual(path, destination === "R" ? ["L", "R", "L", "R"] : ["L", "R", destination]);
  assert.equal(proofs, 2);
  const proof = selected.state.lateGeoConfirmed;
  assert.ok(proof > changeAt && proof < Mesh.windowMs);
  assert.ok(lastOtherReply > proof);
  assert.equal(desk.state.length, 2);
  for (const phone of phones) {
    const record = desk.state.find(row => row.slot === phone.slot);
    assert.equal(record.id, phone.state.id);
    assert.equal(record.taken, phone === selected ? 11000 : null);
    assert.equal(record.lateGeo?.delayMs, phone === selected ? 2500 : undefined);
    assert.equal(phone.state.received, 200);
  }
  t.diagnostic(`${id} · ${path.join(" → ")} · preluare ${selected.state.taken} ms · dovadă ${proof} ms · ultimul răspuns pe ${ids[1 - chosen]} la ${lastOtherReply} ms`);
}

for (const chosen of slots) {
  test(`Punct ${ids[chosen]} · la pierderea lui R revine prin L`, t => exercise(t, chosen, "L"));
  test(`Punct ${ids[chosen]} · cu R conectat descoperă M`, t => exercise(t, chosen, "M"));
  test(`Punct ${ids[chosen]} · numai R răspunde după ce dispare și revine`, t => exercise(t, chosen, "R"));
}
