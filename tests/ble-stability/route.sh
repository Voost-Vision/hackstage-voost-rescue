#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
jdk=${JAVA_HOME:-"$HOME/.local/opt/jdk-17.0.21+9"}
if [[ ! -x "$jdk/bin/javac" ]]; then
    jdk=$(dirname "$(dirname "$(readlink -f "$(command -v javac)")")")
fi
export PATH="$jdk/bin:$PATH"
tmp=$(mktemp -d "$PWD/.route-XXXXXX")
trap 'rm -rf "$tmp"' EXIT
mkdir "$tmp"/{radio,apps}
central=../../android/src/Central.java
if [[ -n ${BLE_CENTRAL_REF:-} ]]; then
    ref=$(git rev-parse --verify --end-of-options "$BLE_CENTRAL_REF^{commit}")
    central="$tmp/apps/Central.java"
    git show "$ref:android/src/Central.java" > "$central"
    echo "Central.java din $ref"
fi
if [[ -n ${BLE_MESH_REF:-} ]]; then
    ref=$(git rev-parse --verify --end-of-options "$BLE_MESH_REF^{commit}")
    git show "$ref:web/mesh.js" > "$tmp/mesh.js"
    echo "mesh.js din $ref"
fi

chain=../../chain/tests
(cd "$chain/central-resume" && node doubles.cjs "$tmp")
sed -i '/BluetoothDevice device = devices.get(id);/i\
        if ("start".equals(parts[0]) && "L".equals(id)) Discovery.restart(devices);
' "$tmp/Field.java"
# ColdField uses the Android desk (slot 2) and can expose a new scan handle
# for the very same running server. Adapt only the generated JVM doubles.
sed 's/"AB".indexOf(host.name)/"ABD".indexOf(host.name)/' "$chain/recovery/Unit.java" > "$tmp/apps/Unit.java"
sed '
    /public final class BluetoothDevice {/a\
    BluetoothDevice radio;
    s/new ScanResult(peer,/new ScanResult(Discovery.visible(this, peer),/
    /BluetoothDevice client = context.hardware;/a\
        if (radio != null) {\
            client.log("new_handle");\
            return radio.connectGatt(context, auto, callback, transport, phy, handler);\
        }
' "$chain/topology/radio/BluetoothDevice.java" > "$tmp/BluetoothDevice.java"
# Reject one submission before the virtual controller can forward it or
# schedule its callback. The counter spans reconnections in this JVM.
sed -i '
    /worker.postDelayed(.*onServicesDiscovered/c\
        Discovery.start(client, worker, () -> callback.onServicesDiscovered(this, 0), () -> {\
            service = null;\
            callback.onServicesDiscovered(this, 0);\
        });
    s/return id.equals(service.getUuid())/return service != null \&\& id.equals(service.getUuid())/
    /public final class BluetoothGatt {/a\
    private static int submissions;
    /if (type != BluetoothGattCharacteristic.WRITE_TYPE_DEFAULT)/a\
        if (client.name.equals(System.getProperty("target")) && ++submissions == Integer.getInteger("reject")) {\
            if (!connected || pending != null) throw new AssertionError("Unexpected write");\
            client.log("busy " + (value[0] \& 255) + " " + value[1]);\
            return 201;\
        }
' "$tmp/BluetoothGatt.java"
javac --release 8 -encoding UTF-8 -h "$tmp" -d "$tmp/radio" "$tmp"/*.java \
    "$chain"/topology/radio/{BluetoothGattServer,Context,Handler,Looper,PhoneOrTablet}.java \
    "$chain"/recovery/Mac.java "$chain"/central-resume/Fault.java Discovery.java ColdField.java
javac --release 8 -encoding UTF-8 -cp "$tmp/radio" -d "$tmp/apps" \
    "$tmp/apps/Unit.java" ../../chain/src/ChainService.java "$central" \
    ../../android/src/{CentralChannel,RelayChoice,Radio,Frame,BleRelay,BleRelayProtocol}.java
cc -std=c11 -Wall -Wextra -Wno-unused-parameter -Werror -fPIC -shared \
    -I"$tmp" -I"$jdk/include" -I"$jdk/include/linux" "$chain"/recovery/wire.c -o "$tmp/libwire.so"
BLE_ROUTE="$tmp" node --test "$@" route.cjs
