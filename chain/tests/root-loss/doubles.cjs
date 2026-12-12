"use strict";

// Apply hooks only to temporary test doubles. Compile all product sources in place.
const { readFileSync, writeFileSync } = require("node:fs");
const { basename, join } = require("node:path");
const dir = process.argv[2];
require("../topology/android.cjs")(dir);

function adapt(file, changes) {
  let source = readFileSync(file, "utf8");
  for (const [before, after] of changes) {
    if (source.split(before).length !== 2) throw new Error("Verifică dublura " + file + " la " + before);
    source = source.replace(before, after);
  }
  writeFileSync(join(dir, basename(file)), source);
}

adapt(join(dir, "BluetoothAdapter.java"), [
  ["boolean isEnabled() { return true;", "boolean isEnabled() { return RootRadio.isEnabled(host);"],
  ["return new BluetoothLeAdvertiser(host);", "return RootRadio.advertiserMissing(host) ? null : new BluetoothLeAdvertiser(host);"]
]);
adapt(join(dir, "BluetoothManager.java"), [
  ["return new BluetoothGattServer(host, cb);", "return RootRadio.gattAvailable(host) ? new BluetoothGattServer(host, cb) : null;"]
]);
adapt("../topology/radio/BluetoothDevice.java", [
  ["private AdvertiseCallback advertising;", "AdvertiseCallback advertising;"],
  ["System.out.println(name +", 'System.out.println(Looper.now + " " + name +']
]);
adapt("../topology/radio/BluetoothGatt.java", [
  ["server.host.callbacks.post(() -> server.callback.onConnectionStateChange(client, 0, 0));",
   "if (!RootRadio.silent(server.host)) server.host.callbacks.post(() -> server.callback.onConnectionStateChange(client, 0, 0));"]
]);
adapt("../recovery/Field.java", [
  ['case "advance":', 'case "radio": RootRadio.change(devices.get("R"), id); return;\n            case "advance":']
]);
adapt("../recovery/Unit.java", [
  ['if (event.equals("receive")', 'if (event.equals("status") && side.equals("in")) host.log("entrance " + code);\n        if (event.equals("receive")']
]);
