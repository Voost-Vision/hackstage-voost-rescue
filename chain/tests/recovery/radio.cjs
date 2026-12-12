"use strict";

// The topology tests require every GATT write to succeed. Here a late reply
// can legitimately arrive after the participant has released its route.
// Deliver the actual server status to the client, including nonzero codes.
const { readFileSync, writeFileSync } = require("node:fs");
const { join } = require("node:path");
const dir = process.argv[2];
require("../topology/android.cjs")(dir);
const gatt = readFileSync("../topology/radio/BluetoothGatt.java", "utf8");
const check = /^ +if \(status != 0\) throw new AssertionError\("Rejected write .*$/m;
if (!check.test(gatt)) throw new Error("Verifică adaptarea dublurii GATT");
writeFileSync(join(dir, "BluetoothGatt.java"), gatt.replace(check, `            if (status != 0) {
                client.log("rejected " + server.host.name + " " + status + " " + bytes[0] + " " + bytes[1]);
                callback.onCharacteristicWrite(this, tx, status);
                return;
            }`));
