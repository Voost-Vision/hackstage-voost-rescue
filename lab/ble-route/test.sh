#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
export JAVA_HOME="${JAVA_HOME:-$HOME/.local/opt/jdk-17.0.21+9}"
export PATH="$JAVA_HOME/bin:$PATH"
source ../ble-hop/sdk.sh
./build.sh
temp=$(mktemp -d out/test.XXXXXX)
trap 'rm -rf "$temp"' EXIT
apk="out/voost-ble-route$suffix-unsigned.apk"
"$tools/aapt" dump xmltree "$apk" AndroidManifest.xml > "$temp/manifest"
grep -q '"ro.voost.lab.route"' "$temp/manifest"
grep -q '"ro.voost.lab.route.logs"' "$temp/manifest"
grep -q '"android.permission.DUMP"' "$temp/manifest"
unzip -p "$apk" classes.dex > "$temp/code"
if grep -aEq '63c31e|ro[/.]voost[/.](mesh|chain)|android[/.](location|net/wifi)|android.permission.(INTERNET|.*WIFI)' "$temp"/{manifest,code}; then
    echo 'APK cu referințe străine probei' >&2
    exit 1
fi
echo 'OK · pachet, autoritate și separare față de aplicația demonstrativă'
./sources.sh "$temp/generated"
node tests/android.cjs "$temp" --service
sed 's/TraceLog/FileTraceLog/g' "$temp/generated/TraceLog.java" > "$temp/FileTraceLog.java"
log=../../chain/tests/log
javac --release 8 -encoding UTF-8 -d "$temp/classes" "$temp"/android/*.java \
    "$temp"/generated/{Frame,Radio,CentralChannel,Central,RelayChoice,BleRelayProtocol,BleRelay}.java \
    "$log"/android/{os/BatteryManager,text/TextUtils}.java "$log"/org/json/*.java "$temp/FileTraceLog.java" \
    src/*.java tests/{RouteTest,LifecycleProbe}.java
for api in 25 36 37; do java -ea -cp "$temp/classes" ro.voost.lab.route.LifecycleProbe "$api"; done
node tests/ab.cjs "$temp/classes"
trial="${1:-../ble-hop/src/Trial.java}"
if [[ -f "$trial" ]]; then
    sed 's/^package ro\.voost\.blehop;$/package ro.voost.lab.route;/' "$trial" > "$temp/Trial.java"
    javac --release 8 -encoding UTF-8 -cp "$temp/classes" -d "$temp/classes" "$temp/Trial.java" tests/{TrialProbe,LockedTrial}.java
    for api in 25 36 37; do
        java -ea -cp "$temp/classes" ro.voost.lab.route.TrialProbe "$api"
        java -ea -cp "$temp/classes" ro.voost.lab.route.LockedTrial "$api" "$temp/$api"
        python3 ../ble-verify/verify.py A "$temp/$api/result.txt" "$temp/$api"/r{1,2}.jsonl
    done
else
    echo "Fără Trial.java din ble-hop în copie · am verificat doar terminalele web/mesh.js"
    [[ $# -eq 0 ]]
fi
