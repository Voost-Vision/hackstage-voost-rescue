"use strict";

// Each simulation runs in a fresh JVM. Instrument only temporary radio doubles.
const { readFileSync, writeFileSync } = require("node:fs");
const { join } = require("node:path");
const build = process.argv[2];
function inject(name, changes, from = build) {
  let source = readFileSync(join(from, name), "utf8");
  for (const [needle, replacement] of changes) {
    if (source.split(needle).length !== 2) throw new Error("Verifică " + name + " la " + needle);
    source = source.replace(needle, replacement);
  }
  writeFileSync(join(build, name), source);
}

inject("Unit.java", [
  ["configureAuto(tablet, label, mode", `configureAuto(tablet,
                label == 3 && Boolean.getBoolean("tablet.dedicatedT1") ? 1 : label, mode`]
]);

inject("Field.java", [
  ['case "reply":', 'case "check": mac.checkPort(); break;\n                case "reply":'],
  ['case "advance":', 'case "fault": System.setProperty("fault." + id, "yes"); return;\n            case "advance":']
]);

inject("BluetoothManager.java", [
  ["return RootRadio.snapshot(host, connections(profile));", `List<BluetoothDevice> list = RootRadio.snapshot(host, connections(profile));
    if (host.name.equals("R") && System.getProperty("fault.observe") != null) {
        List<String> names = new ArrayList<>();
        for (BluetoothDevice device : list) names.add(device.name);
        Collections.sort(names);
        host.log("snapshot " + String.join(",", names));
    }
    return list;`]
]);

// Hypothesis only. Use the existing, acknowledged desk registration between
// replies. A reply arriving during the check stays queued until its completion.
inject("Mac.java", [
  ["private boolean ready;", `private boolean ready, checking;
    void checkPort() {
        if (!ready || checking || fragment() != null) {
            context.hardware.log("check-skipped");
            return;
        }
        checking = true;
        write(new byte[]{(byte)0xf0, 2});
    }`],
  ["ready = false;", "ready = checking = false;"],
  ["if (ready ? !complete(status)", `if (checking) {
            checking = false;
            if (status != 0) throw new AssertionError("Desk port check failed");
            context.hardware.log("check-ok");
            write(fragment());
            return;
        }
        if (ready ? !complete(status)`],
  ["if (count == 1) write(fragment());", "if (count == 1 && !checking) write(fragment());"]
], "../recovery");

inject("BluetoothGatt.java", [
  ["server.host.callbacks.postDelayed(() -> server.callback.onConnectionStateChange(client, 0, 2), 1);",
    `if (client.name.equals("D") && System.clearProperty("fault.connect") != null)
            server.host.log("no-connect-callback");
        else server.host.callbacks.postDelayed(() -> server.callback.onConnectionStateChange(client, 0, 2), 1);`],
  ["int id = begin(status -> {",
    `if (client.name.equals("D") && (bytes[0] & 255) == 240 && System.clearProperty("fault.register") != null) {
            client.log("subscribed-without-role");
            return 0;
        }
        int id = begin(status -> {`],
  ["server.host.callbacks.postDelayed(() -> server.callback.onNotificationSent(client, 0), 2);",
    `boolean slow = client.name.equals("D") && System.clearProperty("fault.notify") != null;
        if (slow) server.host.log("slow-notify");
        server.host.callbacks.postDelayed(() -> server.callback.onNotificationSent(client, 0), slow ? 4500 : 2);`]
]);

inject("BluetoothGattServer.java", [
  ["return host.callbacks.postDelayed(() -> callback.onServiceAdded(0, value), 1);",
    `if (host.name.equals("R") && System.clearProperty("fault.service") != null) {
            host.log("missing-service");
            return host.callbacks.postDelayed(() -> callback.onServiceAdded(0, null), 1);
        }
        if (host.name.equals("R") && System.clearProperty("fault.late") != null) {
            host.log("late-service");
            return host.callbacks.postDelayed(() -> callback.onServiceAdded(0, value), 16000);
        }
        if (host.name.equals("R") && System.clearProperty("fault.duplicate") != null) {
            host.callbacks.postDelayed(() -> {
                host.log("duplicate-service");
                callback.onServiceAdded(0, value);
            }, 5000);
        }
        return host.callbacks.postDelayed(() -> callback.onServiceAdded(0, value), 1);`]
], "../topology/radio");
