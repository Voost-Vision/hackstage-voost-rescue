"use strict";

// Modify only the generated Android doubles and the virtual field.
const { readFileSync, writeFileSync } = require("node:fs");
const { basename, join } = require("node:path");
const dir = process.argv[2];
require("../recovery/radio.cjs");

function adapt(file, changes) {
  let source = readFileSync(file, "utf8");
  for (const [anchor, change] of changes) {
    if (source.split(anchor).length !== 2) throw new Error(file + " · verifică " + anchor);
    source = source.replace(anchor, change);
  }
  writeFileSync(join(dir, basename(file)), source);
}

adapt("../recovery/Field.java", [
  ["? 25 : 33", '? Fault.TABLET : id.equals("D") ? 33 : Fault.PHONE'],
  ['case "advance":', `case "fault": Fault.change(devices, id, parts[2]); return;
            case "advance":`]
]);
adapt(join(dir, "BluetoothProfile.java"), [["GATT_SERVER = 8", "GATT = 7, GATT_SERVER = 8"]]);
adapt(join(dir, "BluetoothManager.java"), [
  ["if (profile != BluetoothProfile.GATT_SERVER)", `if (profile == BluetoothProfile.GATT) return Fault.connections(host);
      if (profile != BluetoothProfile.GATT_SERVER)`]
]);
adapt(join(dir, "BluetoothGatt.java"), [
  ["private boolean connected = true;", `boolean mute, lostSubscription, skipDisconnect, skipWrite, lateDescriptor;
    private boolean connected = true;`],
  ["int id = begin(status -> {", `if (!connected) {
            client.log("dead_write");
            return 0; // the abandoned request will never complete
        }
        int id = begin(status -> {`],
  ["callback.onCharacteristicWrite(this, tx, status);\n        });", `if (!skipWrite) callback.onCharacteristicWrite(this, tx, status);
            else client.log("no_ack");
        });`],
  ["int id = begin(status -> callback.onDescriptorWrite(this, descriptor, status));", `client.log("subscribe");
        int id = begin(status -> {
            if (status == 0) lostSubscription = false;
            if (lateDescriptor) worker.postDelayed(() -> {
                client.log("late_descriptor");
                callback.onDescriptorWrite(this, descriptor, status);
            }, 18000);
            else callback.onDescriptorWrite(this, descriptor, status);
        });`],
  ["if (Build.VERSION.SDK_INT >= 33)", `if (mute || lostSubscription) {
                if (bytes[1] == 3) client.log("silent");
                return;
            }
            if (Build.VERSION.SDK_INT >= 33)`],
  ["worker.post(() -> callback.onConnectionStateChange(this, 0, 0));", `if (!skipDisconnect) worker.post(() -> callback.onConnectionStateChange(this, 0, 0));
        else client.log("no_callback");`]
]);
