"use strict";

// Only the temporary Android doubles and app hosts are instrumented.
const { readFileSync, writeFileSync } = require("node:fs");
const { basename, join } = require("node:path");
const dir = process.argv[2];
require("../recovery/radio.cjs");

function adapt(file, replacements, dest = dir) {
  let source = readFileSync(file, "utf8");
  for (const [needle, value] of replacements) {
    if (source.split(needle).length !== 2) throw new Error(file + " · verifică " + needle);
    source = source.replace(needle, value);
  }
  writeFileSync(join(dest, basename(file)), source);
}

adapt("../topology/radio/BluetoothDevice.java", [
  ["System.out.println(name +", 'System.out.println(Looper.now + " " + name +'],
  ["private AdvertiseCallback advertising;", "AdvertiseCallback advertising;\n    boolean omitDesk;"]
]);

// Expose the client-side profile too, using live GATT links.
adapt(join(dir, "BluetoothProfile.java"), [["GATT_SERVER = 8", "GATT = 7, GATT_SERVER = 8"]]);
adapt(join(dir, "BluetoothManager.java"), [
  ["if (profile != BluetoothProfile.GATT_SERVER)", `if (profile == BluetoothProfile.GATT) {
        List<BluetoothDevice> peers = new ArrayList<>();
        for (BluetoothDevice peer : host.neighbors.keySet())
          if (peer.server != null && peer.server.clients.containsKey(host)) peers.add(peer);
        return peers;
      }
      if (profile != BluetoothProfile.GATT_SERVER)`],
  ["return host.server == null ? new ArrayList<>() : new ArrayList<>(host.server.clients.keySet());",
   `List<BluetoothDevice> clients = host.server == null ? new ArrayList<>() : new ArrayList<>(host.server.clients.keySet());
      if (host.omitDesk) clients.removeIf(peer -> peer.name.equals("D"));
      return clients;`]
]);

adapt("../recovery/Field.java", [
  ["? 25 : 33", '? Integer.getInteger("tablet.sdk", 25) : 33'],
  ['case "advance":', `case "fade":
                BluetoothDevice root = devices.get("R");
                if (root.advertising == null) throw new AssertionError("No ad to lose");
                root.stopAdvertising(root.advertising);
                return;
            case "omit": devices.get("R").omitDesk = id.equals("on"); return;
            case "port": mac.fault(id); return;
            case "advance":`]
]);

adapt("../recovery/Unit.java", [
  ["tablet.hardware = host;", `tablet.hardware = host;
            ChainService.listen(new ChainService.Observer() {
                int requests = -1, replies = -1;
                public void report(boolean enabled, int position, int size, String origin,
                        String lower, String upper, int received, int returned) {
                    if (requests != received || replies != returned)
                        host.log("counts " + received + " " + returned);
                    requests = received;
                    replies = returned;
                }
                public void traffic(int position, boolean reply) {
                    if (position != label) throw new AssertionError("Light on wrong relay");
                    host.log("light " + (reply ? "blue" : "green"));
                }
            });`],
  ['if (event.equals("receive")', 'if (event.equals("reply")) host.log("reply " + frame.slot);\n        if (event.equals("receive")']
], join(dir, "src"));
