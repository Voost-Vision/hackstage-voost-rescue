"use strict";

const { test } = require("node:test");
const assert = require("node:assert/strict");
const { execFileSync, spawn } = require("node:child_process");
const { once } = require("node:events");
const { existsSync, mkdirSync, mkdtempSync, rmSync } = require("node:fs");
const { homedir } = require("node:os");
const { join } = require("node:path");
const { createInterface } = require("node:readline");
const androidDoubles = require("./RelayChoiceAndroid.cjs");
require("../web/mesh.js");

const root = join(__dirname, "..");
const jdk = process.env.JAVA_HOME || join(homedir(), ".local/opt/jdk-17.0.21+9");
const binary = name => existsSync(join(jdk, "bin", name)) ? join(jdk, "bin", name) : name;

test("Central Android · selecția releului și RSSI cu radio simulat", { timeout: 30000 }, async t => {
  mkdirSync(join(root, "build"), { recursive: true });
  const dir = mkdtempSync(join(root, "build", "relay-choice-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  execFileSync(binary("javac"), [
    "--release", "8", "-encoding", "UTF-8", "-d", dir, ...androidDoubles(dir),
    ...["Frame", "Radio", "CentralChannel", "Central", "RelayChoice", "BleRelayProtocol"]
      .map(name => "android/src/" + name + ".java"),
    "tests/RelayChoiceTest.java"
  ], { cwd: root });
  const args = ["-ea", "-cp", dir, "ro.voost.mesh.RelayChoiceTest"];

  function start(t, ...params) {
    const child = spawn(binary("java"), [...args, ...params], { stdio: ["pipe", "pipe", "inherit"] });
    const lines = createInterface({ input: child.stdout })[Symbol.asyncIterator]();
    const exit = once(child, "close");
    t.after(() => { if (child.exitCode === null) child.kill(); });
    return {
      send: value => child.stdin.write(value + "\n"),
      read: async () => {
        const line = await lines.next();
        assert.equal(line.done, false, "Clientul s-a oprit înainte de livrare");
        return line.value;
      },
      exit
    };
  }

  for (const api of [25, 31, 33]) {
    await t.test(`RSSI pe API ${api} · coadă plină, citiri pierdute, numai A vede preluarea după reconectare`, async t => {
      const codes = [Mesh.newCode(0), Mesh.newCode(1)];
      const desk = new Mesh.Desk(codes);
      const phones = codes.map(code => new Mesh.Phone(code));
      const link = start(t, "signal", String(api));
      async function traverse(packet) {
        link.send(packet);
        const delivered = await link.read();
        assert.equal(delivered, packet);
        return delivered;
      }
      async function exchange(phone) {
        const request = await traverse(phone.outgoing());
        const response = await desk.receive(phone.slot, request);
        assert.ok(response);
        return phone.confirm(await traverse(response));
      }
      for (const phone of phones) {
        await phone.send(0, 1);
        assert.equal(await exchange(phone), true);
      }
      assert.equal(await link.read(), "offline");
      assert.equal(desk.take(phones[0].state.id, 0), true);
      assert.ok(phones.every(p => p.state.received !== null && p.state.taken === null));
      link.send("resume");
      assert.equal(await exchange(phones[0]), true);
      assert.equal(await exchange(phones[1]), false);
      assert.notEqual(phones[0].state.taken, null);
      assert.equal(phones[1].state.taken, null);
      assert.equal(desk.state.length, 2);
      assert.deepEqual(await link.exit, [0, null]);
    });
  }

  await t.test("releu unic, confirmări întârziate, scanare limitată, roluri fixe", () => {
    execFileSync(binary("java"), args, { stdio: "inherit" });
  });

  await t.test("primul acceptă scrierile fără răspuns, al doilea livrează, numai A vede preluarea", async t => {
    const codes = [Mesh.newCode(0), Mesh.newCode(1)];
    const desk = new Mesh.Desk(codes);
    const phones = codes.map(code => new Mesh.Phone(code));
    const links = phones.map(phone => start(t, String(phone.slot)));

    async function exchange(phone) {
      const link = links[phone.slot];
      const request = await link.read();
      assert.equal(request, phone.outgoing());
      const reply = await desk.receive(phone.slot, request);
      assert.ok(reply);
      link.send(reply);
      return phone.confirm(await link.read());
    }

    for (const phone of phones) {
      await phone.send(0, 1);
      const link = links[phone.slot];
      link.send(phone.outgoing());
      assert.equal(await exchange(phone), true);
      link.send("verified");
    }
    assert.ok(phones.every(p => p.state.received !== null && p.state.taken === null));
    assert.equal(desk.take(phones[0].state.id, 0), true);
    assert.equal(await exchange(phones[1]), false);
    assert.equal(await exchange(phones[0]), true);
    assert.equal(desk.state.length, 2);
    assert.notEqual(phones[0].state.taken, null);
    assert.equal(phones[1].state.taken, null);
    for (const link of links) assert.deepEqual(await link.exit, [0, null]);
  });
});
