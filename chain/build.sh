#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
export JAVA_HOME="${JAVA_HOME:-$HOME/.local/opt/jdk-17.0.21+9}"
export PATH="$JAVA_HOME/bin:$PATH"
sdk="${ANDROID_HOME:-${ANDROID_SDK_ROOT:-$HOME/.local/opt/android-sdk}}"
tools="$sdk/build-tools/${BUILD_TOOLS:-34.0.0}"
platform="$sdk/platforms/android-${ANDROID_API:-33}/android.jar"
out=build/android
mkdir -p "$out" .data
temp=$(mktemp -d "$out/chain.XXXXXX")
trap 'rm -rf "$temp"' EXIT
mkdir "$temp/classes"
javac -encoding UTF-8 --release 8 -classpath "$platform" -d "$temp/classes" \
    android/src/{Frame,Radio,CentralChannel,Central,RelayChoice,BleRelayProtocol,BleRelay,NetworkRoute}.java chain/src/*.java \
    chain/wireless/{client,shared,sunmiwifi/src}/*.java
"$tools/d8" --min-api 24 --lib "$platform" --output "$temp" "$temp"/classes/ro/voost/{diagnostic,mesh}/*.class
"$tools/aapt2" link -I "$platform" --manifest chain/AndroidManifest.xml -o "$temp/base.apk"
(cd "$temp" && zip -q base.apk classes.dex)
"$tools/zipalign" -f 4 "$temp/base.apk" "$temp/aligned.apk"
android/sign-demo.sh "$tools" "$temp/aligned.apk" "$out/voost-sunmi.apk"
