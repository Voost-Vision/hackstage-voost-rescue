"use strict";

const assert = require("node:assert/strict");
const { execFileSync, spawn } = require("node:child_process");
const { once } = require("node:events");
const { existsSync, mkdtempSync, rmSync, writeFileSync } = require("node:fs");
const { homedir } = require("node:os");
const { join } = require("node:path");
const { createInterface } = require("node:readline");
const { after, before, test } = require("node:test");
const android = require("../../../tests/RelayChoiceAndroid.cjs");
require("../../../web/mesh.js");

const root = join(__dirname, "../../..");
const home = process.env.JAVA_HOME || join(homedir(), ".local/opt/jdk-17.0.21+9");
const tool = name => existsSync(join(home, "bin", name)) ? join(home, "bin", name) : name;
let classes;
before(() => {
  classes = mkdtempSync(join(__dirname, ".classes-"));
  const files = new Set(android(classes));
  // Keep the project's GATT doubles and virtual clock. Supply records with
  // explicit UUID lists and verify which service the scanner filtered for.
  function stub(pkg, name, body) {
    const file = join(classes, name + ".java");
    writeFileSync(file, `package android.${pkg};
      import android.os.ParcelUuid;
      import android.bluetooth.BluetoothDevice;
      import java.util.*;
      public class ${name} { ${body} }`);
    files.add(file);
  }
  stub("bluetooth.le", "ScanFilter", `
    public static UUID service;
    public static class Builder {
      public Builder setServiceUuid(ParcelUuid uuid) { service = uuid.getUuid(); return this; }
      public ScanFilter build() { return new ScanFilter(); }
    }`);
  // The original branch predates the shared scan records in 6399d8b.
  if (!files.has(join(classes, "ScanRecord.java"))) {
    stub("os", "ParcelUuid", `
      private final UUID uuid;
      public ParcelUuid(UUID uuid) { this.uuid = uuid; }
      public UUID getUuid() { return uuid; }`);
    stub("bluetooth.le", "ScanRecord", `
      private final List<ParcelUuid> ids;
      public ScanRecord(List<ParcelUuid> ids) { this.ids = ids; }
      public List<ParcelUuid> getServiceUuids() { return ids; }`);
    stub("bluetooth.le", "ScanResult", `
      private final BluetoothDevice device;
      private final int rssi;
      private final ScanRecord record;
      public ScanResult(BluetoothDevice device) { this(device, null, -60); }
      public ScanResult(BluetoothDevice device, ScanRecord record, int rssi) {
        this.device = device; this.rssi = rssi; this.record = record;
      }
      public BluetoothDevice getDevice() { return device; }
      public ScanRecord getScanRecord() { return record; }
      public int getRssi() { return rssi; }
      public boolean isConnectable() {
        assert android.os.Build.VERSION.SDK_INT >= 26;
        return device != null;
      }`);
  }
  const source = ["Frame", "Radio", "RelayChoice", "CentralChannel", "Central", "BleRelayProtocol"];
  execFileSync(tool("javac"), ["--release", "8", "-encoding", "UTF-8", "-d", classes, ...files,
    ...source.map(name => join(root, "android/src", name + ".java")),
    join(root, "tests/RelayChoiceTest.java"), join(__dirname, "AutoCentralTest.java"),
    join(__dirname, "PhonePathTest.java")
  ], { stdio: "inherit" });
});
after(() => { if (classes) rmSync(classes, { recursive: true, force: true }); });

function args(name, ...params) {
  return ["-ea", "-cp", classes, "ro.voost.mesh." + name, ...params];
}

test("constructori existenți · roluri fixe, API 25 și selecția participantului", () => {
  execFileSync(tool("java"), args("RelayChoiceTest"), { stdio: "inherit" });
});

for (const api of ["31", "33"]) {
  for (const [mode, title] of [
    ["order", "toate ordinele, lungime, semnal și cale directă"],
    ["failure", "refuz la înregistrare, rezervă recentă și expirare"],
    ["legacy", "ecou exclus, anunț retras și releu fără traseu"],
    ["silence", "lipsa returului după primire și schimbare între cereri"],
    ["steady", "primiri repetate și verdict târziu păstrează traseul"],
    ["airplane", "Bluetooth oprit la SOS și revenire după reactivare"]
  ]) test(`Telefon API ${api} simulat · ${title}`, () => {
    execFileSync(tool("java"), args("PhonePathTest", api, mode), { stdio: "inherit" });
  });
}

for (const api of ["25", "33"]) {
  for (const [mode, title] of [
    ["trial", "probă cu trei POS-uri · ignoră scurtăturile și ecourile"],
    ["absent", "fără părinte, bucle, UUID ambiguu, ritmul scanărilor"],
    ["order", "ordinea anunțurilor, semnal, lungime, ecou și IP/USB"],
    ["swap", "două tablete schimbă locurile, traseul se oprește la trei"],
    ["move", "eliberarea ordonată la plecarea unui participant, chiar cu coada plină"],
    ["failures", "refuz, expirare, ramură căzută și revenire"]
  ]) test(`API ${api} simulat · ${title}`, () => {
    execFileSync(tool("java"), args("AutoCentralTest", api, mode), { stdio: "inherit" });
  });

  for (const selected of [0, 1]) test(`API ${api} simulat · doar ${"AB"[selected]} vede preluarea după schimbarea ramurii`, async t => {
    const child = spawn(tool("java"), args("AutoCentralTest", api, "exchange"),
      { stdio: ["pipe", "pipe", "inherit"], timeout: 15000 });
    const done = once(child, "close");
    t.after(() => { if (child.exitCode === null) child.kill(); });
    const output = createInterface({ input: child.stdout })[Symbol.asyncIterator]();
    async function through(message) {
      child.stdin.write(message + "\n");
      const line = await output.next();
      assert.equal(line.done, false);
      return line.value;
    }

    const codes = [Mesh.newCode(0), Mesh.newCode(1)];
    const desk = new Mesh.Desk(codes);
    const phones = codes.map(code => new Mesh.Phone(code));
    for (const phone of phones) await phone.send(0, 1);
    const requests = phones.map(phone => phone.outgoing());
    for (let round = 0; round < 2; round++) {
      for (const slot of [0, 1]) {
        const request = await through(phones[slot].outgoing());
        assert.equal(request, requests[slot]);
        const reply = await desk.receive(slot, request);
        assert.ok(reply);
        const returned = await through(reply);
        assert.equal(returned, reply);
        assert.equal(await phones[slot].confirm(returned), round === 0 || slot === selected);
      }
      assert.equal(desk.state.length, 2);
      if (round === 0) {
        assert.equal(await through("drop"), "offline");
        assert.ok(desk.take(phones[selected].state.id, selected));
        assert.ok(phones.every(p => p.state.received !== null && p.state.taken === null));
        assert.equal(await through("resume"), "ready");
      }
    }
    assert.equal(desk.state.filter(c => c.taken !== null).length, 1);
    assert.notEqual(phones[selected].state.taken, null);
    assert.equal(phones[1 - selected].state.taken, null);
    assert.deepEqual(await done, [0, null]);
  });
}
