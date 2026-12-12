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
// The original topology doubles predate the optional profile snapshot.
// On integration the shared method may already exist. Always inject faults
// here, without replacing connections with the relay's own callback history.
const manager = join(dir, "BluetoothManager.java");
const profile = join(dir, "BluetoothProfile.java");
if (!readFileSync(profile, "utf8").includes("GATT_SERVER")) {
  adapt(profile, [["STATE_CONNECTED = 2", "GATT_SERVER = 8, STATE_CONNECTED = 2"]]);
}
const method = /public List<BluetoothDevice> getConnectedDevices\(int \w+\)\s*\{/;
const definition = readFileSync(manager, "utf8").match(method);
if (definition) {
  adapt(manager, [[definition[0], definition[0].replace("getConnectedDevices", "connections")]]);
} else {
  adapt(manager, [["public BluetoothAdapter getAdapter()", `private List<BluetoothDevice> connections(int profile) {
    if (profile != BluetoothProfile.GATT_SERVER) throw new IllegalArgumentException();
    return host.server == null ? new ArrayList<>() : new ArrayList<>(host.server.clients.keySet());
  }
  public BluetoothAdapter getAdapter()`]]);
}
adapt(manager, [
  ["public BluetoothAdapter getAdapter()", `public List<BluetoothDevice> getConnectedDevices(int profile) {
    return RootRadio.snapshot(host, connections(profile));
  }
  public BluetoothAdapter getAdapter()`],
  ["return new BluetoothGattServer(host, cb);", "return RootRadio.open(host, cb);"]
]);
const callback = join(dir, "AdvertiseCallback.java");
if (!readFileSync(callback, "utf8").includes("ADVERTISE_FAILED_INTERNAL_ERROR")) {
  adapt(callback, [["ADVERTISE_FAILED_FEATURE_UNSUPPORTED = 5",
    "ADVERTISE_FAILED_INTERNAL_ERROR = 4, ADVERTISE_FAILED_FEATURE_UNSUPPORTED = 5"]]);
}
adapt("../topology/radio/BluetoothDevice.java", [
  ["private AdvertiseCallback advertising;", "AdvertiseCallback advertising;"],
  ["if (advertising != null)", "if (RootRadio.delayOrReject(this, settings, callback)) return;\n        if (advertising != null)"],
  ["System.out.println(name +", 'System.out.println(Looper.now + " " + name +']
]);
adapt("../topology/radio/BluetoothGatt.java", [
  ["server.host.callbacks.post(() -> server.callback.onConnectionStateChange(client, 0, 0));",
   "if (!RootRadio.silent(server.host)) server.host.callbacks.post(() -> server.callback.onConnectionStateChange(client, 0, 0));"]
]);
adapt("../recovery/Field.java", [
  ['? 25 : 33', '? RootRadio.SDK : 33'],
  ['case "advance":', `case "radio": RootRadio.change(devices.get("R"), id); return;
            case "profile": RootRadio.profile(devices.get("R"), id); return;
            case "advance":`]
]);
adapt("../recovery/Unit.java", [
  ['if (event.equals("receive")', `if (event.equals("status") && side.equals("in")) host.log("entrance " + code);
        if (side.equals("in") && (event.equals("connect") || event.equals("disconnect"))) {
            if (frame != null) throw new AssertionError("Unexpected frame in connection log");
            if (event.equals("disconnect") && !code.matches("gatt_-?[0-9]+"))
                throw new AssertionError("Invalid disconnect status in TraceLog");
            host.log(event + " " + code);
        }
        if (event.equals("receive")`]
]);
