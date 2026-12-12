#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/../../.."
export JAVA_HOME="${JAVA_HOME:-$HOME/.local/opt/jdk-17.0.21+9}"
export PATH="$JAVA_HOME/bin:$PATH"
sdk="${ANDROID_HOME:-${ANDROID_SDK_ROOT:-$HOME/.local/opt/android-sdk}}"
platform="$sdk/platforms/android-${ANDROID_API:-33}/android.jar"
tools="$sdk/build-tools/${BUILD_TOOLS:-34.0.0}"
temp=$(mktemp -d chain/tests/auto-server/.compile-XXXXXX)
trap 'rm -rf "$temp"' EXIT

compile() {
    local name=$1 minimum=$2
    shift 2
    local output="$temp/$name"
    mkdir -p "$output/classes"
    javac --release 8 -encoding UTF-8 -classpath "$platform" -d "$output/classes" "$@"
    "$tools/d8" --min-api "$minimum" --lib "$platform" --output "$output" "$output"/classes/ro/voost/*/*.class
    test -s "$output/classes.dex"
    echo "OK · $name · Java 8 + DEX · min API $minimum"
}

compile chain 24 android/src/{Frame,Radio,CentralChannel,Central,RelayChoice,BleRelayProtocol,BleRelay,NetworkRoute}.java chain/src/*.java \
    chain/wireless/{client,shared,sunmiwifi/src}/*.java
compile android 23 android/src/*.java
javac -encoding UTF-8 -classpath "$temp/android/classes" -d "$temp/tests" tests/{Frames,Combined,BleRelayTest}.java
for probe in Frames Combined BleRelayTest; do
    java -ea -cp "$temp/android/classes:$temp/tests" "ro.voost.mesh.$probe"
done
