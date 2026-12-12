"use strict";

const assert = require("node:assert/strict");
const { execFileSync } = require("node:child_process");
const { existsSync, mkdtempSync, rmSync } = require("node:fs");
const { homedir, tmpdir } = require("node:os");
const { join } = require("node:path");
const { after, before, test } = require("node:test");
require("../../../../web/mesh.js");

const jdk = process.env.JAVA_HOME || join(homedir(), ".local/opt/jdk-17.0.21+9");
const tool = name => existsSync(join(jdk, "bin", name)) ? join(jdk, "bin", name) : name;
const android = join(__dirname, "../../../../android/src");
let dir, probe;

before(() => {
  dir = mkdtempSync(join(tmpdir(), "voost-resume-"));
  probe = join(dir, "probe");
  execFileSync(process.env.CC || "cc", ["-std=c11", "-Wall", "-Wextra", "-Werror", "-pedantic",
    join(__dirname, "probe.c"), "-o", probe]);
  execFileSync(tool("javac"), ["-d", dir, join(__dirname, "Port.java"),
    join(android, "BleRelayProtocol.java"), join(android, "Frame.java")]);
});

after(() => { if (dir) rmSync(dir, { recursive: true, force: true }); });

test("Pornire fără callback, Bluetooth indisponibil, repaus, coadă plină și verificări întârziate", () => {
  execFileSync(probe);
});

const elapsed = { first: 0, known: 5100, idle: 10100, lost: 35700, reset: 43700, refused: 35800, error: 35800, timeout: 43700 };
const slots = [0, 1];

for (const fault of ["known", "idle", "lost", "reset", "refused", "error", "timeout"]) {
  for (const chosen of slots) test(`${fault} · preluare doar ${"AB"[chosen]}`, async t => {
    let time = 0;
    const now = () => time;
    const codes = slots.map(slot => Mesh.newCode(slot));
    const phones = codes.map(code => new Mesh.Phone(code, null, undefined, now));
    const desk = new Mesh.Desk(codes, [], undefined, now);
    for (const phone of phones) assert.ok(await phone.send(0, 1));

    async function exchange(scenario) {
      const requests = phones.map(phone => phone.outgoing());
      const replies = [];
      for (const slot of slots) replies.push(await desk.receive(slot, requests[slot]));
      const trace = execFileSync(probe, [scenario], { input: replies.join("") });
      const line = trace.indexOf(10);
      assert.equal(Number(trace.toString("ascii", 0, line)), elapsed[scenario]);
      const writes = trace.subarray(line + 1);
      const registrationLength = scenario === "known" ? 9 : 2;
      assert.equal(writes.length, registrationLength + 8 * 18);
      const input = Buffer.concat([writes.subarray(0, registrationLength), Buffer.from(requests.join("")),
        writes.subarray(registrationLength)]);
      const output = execFileSync(tool("java"), ["-ea", "-cp", dir, "ro.voost.mesh.Port", scenario], { input });
      assert.equal(output.toString("ascii", 0, 128), requests.join(""));
      assert.equal(output.toString("ascii", 128), replies.join(""));
      return slots.map(slot => output.toString("ascii", 128 + slot * 64, 192 + slot * 64));
    }

    time = 100;
    const first = await exchange("first");
    time = 200;
    for (const slot of slots) assert.ok(await phones[slot].confirm(first[slot]));
    const cases = () => desk.state.map(c => [c.id, c.slot, c.received]);
    const original = cases();
    const takenAt = fault === "known" ? 3500 : 700;
    time = takenAt;
    assert.ok(desk.take(phones[chosen].state.id, chosen));
    time = (fault === "known" ? 0 : 200) + elapsed[fault];
    for (const { state } of phones) assert.deepEqual([state.received, state.taken], [200, null]);
    const after = await exchange(fault);
    time += 100;
    assert.equal(await phones[1 - chosen].confirm(after[chosen]), false);
    const authenticated = [];
    for (const slot of slots) await phones[slot].confirm(after[slot], () => authenticated.push(slot));
    assert.deepEqual(authenticated, slots);
    assert.equal(await phones[chosen].confirm(first[chosen]), false);
    assert.deepEqual(cases(), original);
    assert.equal(desk.state.length, 2);
    assert.deepEqual(desk.state.filter(c => c.taken !== null).map(c => c.slot), [chosen]);
    assert.deepEqual(phones.map(p => p.state.received), [200, 200]);
    assert.deepEqual(phones.map(p => p.state.taken), chosen ? [null, time] : [time, null]);
    t.diagnostic(`După alegere până la preluare pe telefon · ${time - takenAt} ms simulate`);
  });
}
