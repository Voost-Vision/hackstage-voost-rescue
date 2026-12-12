"use strict";

const assert = require("node:assert/strict");
const { execFileSync, spawn } = require("node:child_process");
const { once } = require("node:events");
const { existsSync, mkdtempSync, rmSync } = require("node:fs");
const { homedir } = require("node:os");
const { join } = require("node:path");
const { createInterface } = require("node:readline");
const { before, after, test } = require("node:test");
require("../../../web/mesh.js");

const jdk = process.env.JAVA_HOME || join(homedir(), ".local/opt/jdk-17.0.21+9");
function tool(name) {
  const file = join(jdk, "bin", name);
  return existsSync(file) ? file : name;
}

let classes;
before(() => {
  classes = mkdtempSync(join(__dirname, ".classes-"));
  const src = join(__dirname, "../../../android/src");
  execFileSync(tool("javac"), ["--release", "8", "-encoding", "UTF-8", "-d", classes,
    ...["Frame", "CentralChannel", "BleRelayProtocol"].map(name => join(src, name + ".java")),
    join(__dirname, "ChainProbe.java")], { stdio: "inherit" });
});
after(() => { if (classes) rmSync(classes, { recursive: true, force: true }); });

const DESK = 2;
function chain(t, count, entry) {
  const child = spawn(tool("java"), ["-cp", classes, "ro.voost.mesh.ChainProbe", String(count), entry],
    { stdio: ["pipe", "pipe", "inherit"] });
  const finished = once(child, "close");
  const output = createInterface({ input: child.stdout })[Symbol.asyncIterator]();
  t.after(async () => {
    child.stdin.end();
    assert.deepEqual(await finished, [0, null]);
  });
  async function command(line) {
    child.stdin.write(line + "\n");
    const result = await output.next();
    assert.ok(!result.done, "Proba Java s-a închis înainte de răspuns");
    return result.value;
  }

  const steps = Array.from({ length: count }, (_, i) => i + 1);
  const writes = steps.map(i => "W" + i);
  const notifications = steps.map(i => "N" + i).reverse();
  let down = 0;
  return {
    async disconnect(index) {
      assert.equal(await command("down " + index), "ok");
      down = index;
    },
    async reconnect() {
      assert.equal(await command("up " + down), "ok");
      down = 0;
    },
    async frame(source, slot, packet, omitAt = 0) {
      assert.ok(packet);
      const line = await command([source, slot, packet, omitAt].join(" "));
      if (down) {
        assert.equal(line, writes.slice(0, down - 1).join("") + "X" + down);
        return null;
      }
      if (omitAt) {
        assert.equal(line, writes.concat(notifications.slice(0, count - omitAt)).join("") + "M" + omitAt);
        return null;
      }
      const [path, port, targetSlot, body] = line.split(" ");
      assert.equal(path, writes.concat(notifications).join(""));
      assert.equal(Number(port), source === DESK ? slot : DESK);
      assert.equal(Number(targetSlot), slot);
      assert.equal(body, packet);
      return { port: Number(port), slot: Number(targetSlot), packet: body, path };
    }
  };
}

async function exercise() {
  let clock = 0;
  const now = () => clock;
  const codes = [Mesh.newCode(0), Mesh.newCode(1)];
  const phones = codes.map(code => new Mesh.Phone(code, null, undefined, now));
  const desk = new Mesh.Desk(codes, [], undefined, now);
  for (const phone of phones) assert.equal(await phone.send(1, 2), true);
  assert.notEqual(phones[0].state.id, phones[1].state.id);
  return { phones, desk, advance(ms) { clock += ms; } };
}

async function selective(t, count, entry, selected) {
  const link = chain(t, count, entry);
  const { phones, desk, advance } = await exercise();
  const other = 1 - selected;
  const original = phones.map(phone => phone.outgoing());
  const receipts = [];
  function checkPhones(taken) {
    assert.deepEqual(phones.map(({ state }) => [state.received, state.taken]),
      phones.map((_, slot) => [200, slot === selected ? taken : null]));
  }
  function checkDesk(taken) {
    assert.deepEqual(desk.state.map(c => [c.id, c.slot, c.place, c.reason, c.received, c.taken]),
      phones.map((phone, slot) => [phone.state.id, slot, 1, 2, 100, slot === selected ? taken : null]));
  }
  async function confirm(slot, packet, expected) {
    const result = await link.frame(DESK, slot, packet);
    // An authentic repeat on an active route validates it without changing the display.
    let validated = false;
    const changed = await phones[result.port].confirm(result.packet, () => { validated = true; });
    assert.equal(changed, expected === "new");
    assert.equal(validated, expected !== "ignored");
    return result.path;
  }

  advance(100);
  for (const slot of [0, 1]) {
    const request = await link.frame(slot, slot, original[slot]);
    const reply = await desk.receive(request.slot, request.packet);
    assert.ok(reply);
    receipts.push({ path: request.path, reply });
  }
  checkDesk(null);
  assert.ok(phones.every(phone => phone.state.received === null && phone.state.taken === null));
  advance(100);
  for (const slot of [0, 1]) {
    const path = await confirm(slot, receipts[slot].reply, "new");
    if (slot === selected) {
      const segments = (receipts[slot].path + path).match(/[WN]\d/g);
      const between = segments.filter(segment => segment[1] !== "1").length;
      t.diagnostic(`Simulare · cerere ${receipts[slot].path} + răspuns ${path} · ${segments.length} traversări, ${between} între tablete`);
    }
  }
  checkPhones(null);

  // With one tablet only the entry link exists. With three, exercise both internal links.
  const cut = count === 3 ? 2 + selected : count;
  await link.disconnect(cut);
  advance(800);
  const chosen = desk.state.find(c => c.slot === selected);
  assert.equal(desk.take(chosen.id, chosen.slot), true);
  for (const slot of [0, 1]) assert.equal(await link.frame(slot, slot, phones[slot].outgoing()), null);
  assert.equal(await link.frame(DESK, selected, receipts[selected].reply), null);
  checkDesk(1000);
  checkPhones(null);

  advance(1000);
  await link.reconnect();
  const replies = [];
  for (const slot of [other, selected]) {
    const packet = phones[slot].outgoing();
    assert.equal(packet, original[slot]);
    const retry = await link.frame(slot, slot, packet);
    replies[slot] = await desk.receive(retry.slot, retry.packet);
    assert.ok(replies[slot]);
  }
  checkDesk(1000);
  checkPhones(null);
  advance(200);
  await confirm(other, replies[other], "repeat");
  await confirm(other, replies[selected], "ignored"); // Valid format, wrong recipient.
  checkPhones(null);
  await confirm(selected, replies[selected], "new");
  checkPhones(2200);
  advance(100);
  await confirm(selected, replies[selected], "ignored");
  await confirm(selected, receipts[selected].reply, "ignored"); // Delayed receipt.
  checkPhones(2200);
  assert.equal(phones[selected].outgoing(), null);
  assert.equal(phones[other].outgoing(), original[other]);
  checkDesk(1000);
  const status = phones.map((p, i) => "AB"[i] + (p.state.taken === null ? " primită" : " preluată"));
  t.diagnostic(`După reconectarea la T${cut} · ${status.join(", ")} · ${desk.state.length} cazuri`);
}

async function faults(t, count) {
  const link = chain(t, count, "separate");
  const { phones, desk, advance } = await exercise();
  const [a, b] = phones;
  const alert = a.outgoing();
  const corrupt = packet => (packet[0] === "A" ? "B" : "A") + packet.slice(1);
  const broken = await link.frame(0, 0, corrupt(alert));
  assert.equal(await desk.receive(broken.slot, broken.packet), null);
  assert.equal(desk.state.length, 0);

  const omitAt = Math.min(2, count);
  assert.equal(await link.frame(0, 0, alert, omitAt), null);
  const request = await link.frame(0, 0, alert);
  const reply = await desk.receive(request.slot, request.packet);
  assert.ok(reply);
  const invalid = await link.frame(DESK, 0, corrupt(reply));
  assert.equal(await phones[invalid.port].confirm(invalid.packet), false);
  assert.equal(await link.frame(DESK, 0, reply, omitAt), null);

  // B receives no reply at all during the attempt, even though its case exists.
  const silent = b.outgoing();
  const second = await link.frame(1, 1, silent);
  assert.ok(await desk.receive(second.slot, second.packet));
  advance(Mesh.windowMs);
  for (const phone of phones) {
    assert.equal(phone.outgoing(), null);
    assert.deepEqual(phone.state.stops, [{ at: Mesh.windowMs, received: false }]);
    assert.equal(phone.state.received, null);
    assert.equal(phone.state.taken, null);
  }
  assert.equal(desk.state.length, 2);
  b.resume();
  assert.equal(b.outgoing(), silent);
  const retry = await link.frame(1, 1, b.outgoing());
  const result = await link.frame(DESK, retry.slot, await desk.receive(retry.slot, retry.packet));
  assert.equal(await phones[result.port].confirm(result.packet), true);
  assert.equal(b.state.received, Mesh.windowMs);
  assert.equal(b.state.taken, null);
  assert.equal(a.state.received, null);
  assert.equal(a.state.taken, null);
  assert.equal(desk.state.length, 2);
  const late = await link.frame(DESK, 0, reply);
  assert.equal(await phones[late.port].confirm(late.packet), true);
  assert.equal(a.state.received, Mesh.windowMs);
  assert.equal(a.state.taken, null);
  t.diagnostic(`Simulare · ${Mesh.windowMs / 1000} s fără confirmare · fragment absent la T${omitAt}`);
}

for (const count of [1, 2, 3]) {
  const route = ["T1", "T2", "T3"].slice(0, count).join("–");
  for (const entry of ["separate", "combined"]) {
    for (const selected of [0, 1]) {
      const mode = entry === "separate" ? "terminale separate" : "rol grupat";
      test(`${route} · ${mode} · preluare doar ${"AB"[selected]}`,
        t => selective(t, count, entry, selected));
    }
  }
  test(`${route} · corupere, fragment lipsă, expirare și reluare`, t => faults(t, count));
}
