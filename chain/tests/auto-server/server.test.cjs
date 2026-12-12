"use strict";

const assert = require("node:assert/strict");
const { execFileSync, spawn } = require("node:child_process");
const { once } = require("node:events");
const { existsSync, mkdtempSync, rmSync } = require("node:fs");
const { homedir } = require("node:os");
const { join } = require("node:path");
const { createInterface } = require("node:readline");
const { after, before, test } = require("node:test");
const android = require("./Android25.cjs");
require("../../../web/mesh.js");

function tool(name) {
  const jdk = process.env.JAVA_HOME || join(homedir(), ".local/opt/jdk-17.0.21+9");
  const file = join(jdk, "bin", name);
  return existsSync(file) ? file : name;
}

let classes;
before(() => {
  classes = mkdtempSync(join(__dirname, ".classes-"));
  execFileSync(tool("javac"), ["--release", "8", "-encoding", "UTF-8", "-d", classes, ...android(classes),
    ...["Frame", "CentralChannel", "BleRelayProtocol", "BleRelay"].map(name => "../../../android/src/" + name + ".java"),
    "ServerProbe.java"], { cwd: __dirname, stdio: "inherit" });
});
after(() => { if (classes) rmSync(classes, { recursive: true, force: true }); });
const args = name => ["-ea", "-cp", classes, "ro.voost.mesh.ServerProbe", name];

for (const [scenario, title] of Object.entries({
  advertisements: "UUID de rută, anunț expirat, limită la 13 octeți și compatibilitate",
  branches: "două relee și un telefon grupat, coliziuni, saturare și reconectare",
  siblings: "două ramuri extinse active, cereri intercalate și răspunsuri în ordine inversă",
  separate: "porturi individuale lângă un releu, ecou și anularea returului vechi",
  move: "mutarea unui singur telefon, cu ramurile active și returul celuilalt păstrat",
  lost: "V2 recuperează abonarea și ultimul fragment după o excepție Android la răspuns",
  restart: "răspuns GATT eșuat, repornire și evenimente întârziate"
})) {
  test("API 25 simulat · " + title, () => {
    execFileSync(tool("java"), args(scenario), { stdio: "inherit" });
  });
}

for (const scenario of ["exercise", "roam", "mac"]) for (const chosen of [0, 1]) {
  test("API 25 simulat · " + (scenario === "mac" ? "Mac BLE, A prin ramură și B direct" : scenario === "roam" ? "ramuri active" : "reconectare") + ", preluare doar " + "AB"[chosen], async t => {
    const child = spawn(tool("java"), args(scenario), { stdio: ["pipe", "pipe", "inherit"], timeout: 30000 });
    const output = createInterface({ input: child.stdout })[Symbol.asyncIterator]();
    const exit = once(child, "close");
    t.after(async () => {
      child.stdin.end();
      assert.deepEqual(await exit, [0, null]);
    });
    async function command(line) {
      child.stdin.write(line + "\n");
      const reply = await output.next();
      assert.ok(!reply.done, "Proba s-a închis înainte de livrare");
      return reply.value;
    }

    const codes = [Mesh.newCode(0), Mesh.newCode(1)];
    const phones = codes.map(code => new Mesh.Phone(code));
    const desk = new Mesh.Desk(codes);
    await Promise.all(phones.map(phone => phone.send(1, 2)));
    const original = phones.map(phone => phone.outgoing());
    async function exchange(order) {
      const replies = [];
      for (const slot of order) {
        const request = await command([slot, slot, phones[slot].outgoing()].join(" "));
        assert.equal(request, original[slot]);
        replies[slot] = await desk.receive(slot, request);
        assert.ok(replies[slot]);
      }
      for (const slot of order.slice().reverse()) {
        const reply = await command([2, slot, replies[slot]].join(" "));
        assert.equal(reply, replies[slot]);
        assert.equal(await phones[1 - slot].confirm(reply), false);
        await phones[slot].confirm(reply);
      }
      assert.equal(desk.state.length, 2);
    }
    await exchange([0, 1]);
    assert.ok(phones.every(p => p.state.received !== null && p.state.taken === null));
    assert.equal(await command("down"), "ok");
    assert.equal(desk.take(phones[chosen].state.id, chosen), true);
    assert.ok(phones.every(p => p.state.received !== null && p.state.taken === null));
    assert.equal(await command("up"), "ok");
    await exchange([1, 0]);
    assert.deepEqual(desk.state.filter(c => c.taken !== null).map(c => c.slot), [chosen]);
    assert.notEqual(phones[chosen].state.taken, null);
    assert.equal(phones[chosen].outgoing(), null);
    assert.notEqual(phones[1 - chosen].state.received, null);
    assert.equal(phones[1 - chosen].state.taken, null);
    assert.equal(phones[1 - chosen].outgoing(), original[1 - chosen]);
  });
}
