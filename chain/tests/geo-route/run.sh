#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
work=$(mktemp -d "$PWD/.geo-XXXXXX")
trap 'rm -rf "$work"' EXIT
export GEO_BUILD="$work"
export GEO_MESH="$PWD/../../../web/mesh.js"
if [[ ${1:-} == --mesh-ref ]]; then
    rev=$(git rev-parse --verify --end-of-options "$2^{commit}")
    export GEO_MESH="$work/mesh.js"
    git show "$rev:web/mesh.js" > "$GEO_MESH"
    echo "Doar web/mesh.js din $rev. Restul din copia de lucru."
    shift 2
fi
node -e 'require(process.env.GEO_MESH)
if (typeof Mesh.Phone.prototype.sendGeo !== "function") {
    console.error("Lipsește Phone.sendGeo. Integrează protocolul SOS sau indică versiunea locală prin --mesh-ref.")
    process.exit(1)
}'

jdk=${JAVA_HOME:-"$HOME/.local/opt/jdk-17.0.21+9"}
if [[ ! -x "$jdk/bin/javac" ]]; then
    jdk=$(dirname "$(dirname "$(readlink -f "$(command -v javac)")")")
fi
export PATH="$jdk/bin:$PATH"
mkdir "$work/radio" "$work/apps"
node -e 'require("../topology/android.cjs")(process.argv[1])' "$work"
javac --release 8 -encoding UTF-8 -h "$work" -d "$work/radio" "$work"/*.java \
  ../topology/radio/{BluetoothDevice,BluetoothGatt,BluetoothGattServer,Context,Handler,Looper,PhoneOrTablet}.java \
  ../recovery/Mac.java GeoRoute.java
javac --release 8 -encoding UTF-8 -cp "$work/radio" -d "$work/apps" \
  ../recovery/Unit.java ../../src/ChainService.java \
  ../../../android/src/{Central,CentralChannel,RelayChoice,Radio,Frame,BleRelay,BleRelayProtocol}.java
cc -std=c11 -Wall -Wextra -Wno-unused-parameter -Werror -fPIC -shared \
  -I"$work" -I"$jdk/include" -I"$jdk/include/linux" ../recovery/wire.c -o "$work/libwire.so"
node --test "$@" route.cjs
