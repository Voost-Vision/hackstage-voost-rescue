#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
export JAVA_HOME="${JAVA_HOME:-$HOME/.local/opt/jdk-17.0.21+9}"
export PATH="$JAVA_HOME/bin:$PATH"
sdk="${ANDROID_HOME:-${ANDROID_SDK_ROOT:-$HOME/.local/opt/android-sdk}}"
platform="$sdk/platforms/android-33/android.jar"
tools="$sdk/build-tools/${BUILD_TOOLS:-34.0.0}"
mkdir -p build
out="$(mktemp -d "$PWD/build/check.XXXXXXXX")"
trap 'rm -rf "$out"' EXIT
mkdir "$out/classes" "$out/test"
javac --release 8 -encoding UTF-8 -classpath "$platform" -d "$out/classes" src/*.java tests/doubles/*.java
"$tools/d8" --min-api 33 --lib "$platform" --output "$out" "$out"/classes/ro/voost/hub/*.class
"$tools/aapt2" link -I "$platform" --manifest AndroidManifest.xml -o "$out/manifest.apk"
"$tools/aapt2" dump badging "$out/manifest.apk" > "$out/permissions"
for field in "sdkVersion:'33'" "targetSdkVersion:'33'" "launchable-activity: name='ro.voost.hub.MainActivity'" \
    "android.permission.NEARBY_WIFI_DEVICES' usesPermissionFlags='neverForLocation'"; do
    grep -Fq "$field" "$out/permissions" || { echo "Lipsește $field" >&2; exit 1; }
done
if grep -q 'android.permission.*LOCATION' "$out/permissions"; then
    echo "Permisiune de locație neașteptată." >&2
    exit 1
fi
"$tools/aapt2" dump xmltree "$out/manifest.apk" --file AndroidManifest.xml > "$out/manifest"
for field in ro.voost.hub.LogProvider ro.voost.hub.logs android.permission.DUMP; do
    grep -Fq "\"$field\"" "$out/manifest" || { echo "Lipsește $field" >&2; exit 1; }
done
echo "Compilare Java 8, DEX și manifest cu SDK 33, folosind dubluri."
javac --release 8 -encoding UTF-8 -d "$out/test" src/Hotspot.java tests/doubles/HubServer.java \
    tests/android/{net/wifi,os,content}/*.java tests/HotspotTest.java
java -ea -cp "$out/test" ro.voost.hub.HotspotTest
