#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
export TZ=UTC
export JAVA_HOME="${JAVA_HOME:-$HOME/.local/opt/jdk-17.0.21+9}"
export PATH="$JAVA_HOME/bin:$PATH"
sdk="${ANDROID_HOME:-${ANDROID_SDK_ROOT:-$HOME/.local/opt/android-sdk}}"
tools="$sdk/build-tools/${BUILD_TOOLS:-34.0.0}"
platform="$sdk/platforms/android-${ANDROID_API:-33}/android.jar"
mkdir -p build
work=$(mktemp -d build/tmp.XXXXXX)
trap 'rm -rf "$work"' EXIT
mkdir "$work/classes"
# Reuse only the three wire classes. Keep the whole APK in its own namespace.
for file in Frame CentralChannel BleRelayProtocol; do
    sed 's/^package ro.voost.mesh;$/package ro.voost.blehop;/' "../../android/src/$file.java" > "$work/$file.java"
done
javac -encoding UTF-8 --release 8 -cp "$platform" -d "$work/classes" "$work"/*.java src/*.java
"$tools/d8" --min-api 25 --lib "$platform" --output "$work" "$work"/classes/ro/voost/blehop/*.class
"$tools/aapt2" link -I "$platform" --manifest AndroidManifest.xml -o "$work/base.apk"
# Use the same ZIP epoch as aapt2. No timestamp from the local build host.
(cd "$work" && touch -t 198001010000 classes.dex && zip -Xq base.apk classes.dex)
"$tools/zipalign" -f 4 "$work/base.apk" "$work/aligned.apk"
mv "$work/aligned.apk" build/ble-hop-unsigned.apk
sha256sum build/ble-hop-unsigned.apk
