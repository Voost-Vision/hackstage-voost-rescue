#!/usr/bin/env bash
# Never patch a checkout. Apply the lab adapter to a fresh build directory.
set -euo pipefail
cd "$(dirname "$0")"
dest=${1:?}
[[ "$dest" == out/*/generated && "$dest" != *..* ]]
mkdir "$dest"
sed 's/^package ro\.voost\.blehop;$/package ro.voost.lab.route;/' ../ble-hop/src/LabScreen.java > "$dest/LabScreen.java"
for input in ../../android/src/{Frame,Radio,CentralChannel,Central,RelayChoice,BleRelayProtocol,BleRelay}.java ../../chain/src/TraceLog.java; do
    sed 's/^package ro\.voost\.mesh;$/package ro.voost.lab.route;/' "$input" > "$dest/${input##*/}"
done
patch -s -d "$dest" -p0 --batch --forward --fuzz=0 < radio.patch
# The Mac bridge probe uses the radio adapter alone with an in-memory log.
patch -s -d "$dest" -p0 --batch --forward --fuzz=0 < trace.patch
if grep -qiE '63c31e|56524d|ro\.voost\.mesh' "$dest"/*.java; then
    echo "Sursă de laborator neizolată" >&2
    exit 1
fi
