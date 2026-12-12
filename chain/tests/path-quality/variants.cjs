"use strict";

const assert = require("node:assert/strict");
const { copyFileSync, cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } = require("node:fs");
const { join } = require("node:path");

const repo = join(__dirname, "../../..");
const topology = "chain/tests/topology";
const central = "android/src/Central.java";

function replace(source, anchor, change) {
  assert.equal(source.split(anchor).length, 2, "Verifică baza laboratorului la " + anchor);
  return source.replace(anchor, () => change);
}

// Each experiment starts with the unmodified client. Keep history on the
// candidate, so removal, a new scan or a change of path cannot mix samples.
const variants = {
  produs: source => source,
  rapid: source => replace(source, "COLLECT_MS = 600;", "COLLECT_MS = 300;"),
  extins: source => replace(source, "COLLECT_MS = 600;", "COLLECT_MS = 900;"),
  semnal: source => replace(source, "EXTRA_HOP_DB = 12;", "EXTRA_HOP_DB = 0;"),
  pereche(source) {
    const timer = "worker.postDelayed(deadline, AutoRoute.COLLECT_MS);";
    return replace(source, timer, `${timer}
                        worker.postDelayed(() -> {
                            if (search == this && route.candidates.size() >= 2) finish();
                        }, AutoRoute.COLLECT_MS / 2);`);
  },
  mediana(source) {
    source = replace(source, "candidates.removeIf(p -> device.equals(p.device));", `
            Parent previous = null;
            for (Parent p : candidates) if (device.equals(p.device)) previous = p;
            candidates.remove(previous);`);
    source = replace(source, "result.getRssi(), missed.indexOf(device)", "result.getRssi(), missed.indexOf(device), previous");
    source = replace(source, "Parent(BluetoothDevice device, byte[] path, int rssi, int missed) {", `
            final int latest, prior;
            Parent(BluetoothDevice device, byte[] path, int rssi, int missed, Parent previous) {`);
    return replace(source, "score = signal -", `
                latest = signal;
                prior = previous != null && Arrays.equals(path, previous.path) ? previous.latest : 0;
                if (prior != 0 && previous.prior != 0) {
                    int[] samples = {previous.prior, prior, latest};
                    Arrays.sort(samples);
                    signal = samples[1];
                }
                score = signal -`);
  }
};

// Work only on private copies inside this directory. Use the same loader,
// clock, simulated Android classes and GATT fragment transport for all runs.
async function withRadio(name, run) {
  const temp = mkdtempSync(join(__dirname, ".trial-"));
  const file = path => join(temp, path);
  const radio = path => file(join(topology, "radio", path));
  try {
    mkdirSync(file("android/src"), { recursive: true });
    mkdirSync(file("chain/src"), { recursive: true });
    for (const part of ["Central", "CentralChannel", "RelayChoice", "Radio", "Frame", "BleRelay", "BleRelayProtocol"]) {
      const path = "android/src/" + part + ".java";
      copyFileSync(join(repo, path), file(path));
    }
    const service = "chain/src/ChainService.java";
    copyFileSync(join(repo, service), file(service));
    const source = readFileSync(file(central), "utf8");
    const client = variants[name](source);
    assert.equal(client === source, name === "produs");
    if (client !== source) writeFileSync(file(central), client);
    for (const part of ["bridge.cjs", "android.cjs", "radio", "app"]) {
      const path = join(topology, part);
      cpSync(join(repo, path), file(path), { recursive: true });
    }
    function adapt(path, anchor, change) {
      const target = radio(path);
      writeFileSync(target, replace(readFileSync(target, "utf8"), anchor, change));
    }

    // Stop at the next callback so the JS endpoints see its actual virtual
    // timestamp, including the last fragment. No sleep or wall-clock samples.
    adapt("Looper.java", "public static void advance(long ms) {", `
    public static void tick(long limit) {
        advance(queue.isEmpty() ? limit : Math.min(limit, queue.peek().at - now));
    }
    public static void advance(long ms) {`);
    adapt("Driver.java", "BluetoothDevice device = devices.get(cmd[1]);", `
        if (cmd[0].equals("tick")) {
            Looper.tick(Long.parseLong(cmd[1]));
            return;
        }
        BluetoothDevice device = devices.get(cmd[1]);`);
    adapt("Driver.java", 'case "start":', `
                case "link":
                    android.bluetooth.Mobility.update(devices.get("L"), device, Integer.parseInt(cmd[2]));
                    break;
                case "start":`);
    copyFileSync(join(__dirname, "Mobility.java"), radio("Mobility.java"));
    // A cached advertisement can outlive an edge or L's withdrawn entrance.
    // Model connectGatt returning null only for these two races.
    const check = "if (!neighbors.containsKey(client) || server == null || !connectable || data == null)";
    adapt("BluetoothDevice.java", check, `
        if (!neighbors.containsKey(client) || (name.equals("L") && data == null
                && (client.name.equals("A") || client.name.equals("B")))) {
            client.log("miss " + name);
            return null;
        }
        ${check}`);
    const bridge = require(file(join(topology, "bridge.cjs")))();
    try { return await run(bridge); }
    finally { await bridge.close(); }
  } finally {
    rmSync(temp, { recursive: true, force: true });
  }
}

module.exports = { variants, withRadio };
