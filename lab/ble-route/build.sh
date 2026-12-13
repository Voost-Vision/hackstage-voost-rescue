#!/usr/bin/env bash
set -euo pipefail
export TZ=UTC
cd "$(dirname "$0")"
export JAVA_HOME="${JAVA_HOME:-$HOME/.local/opt/jdk-17.0.21+9}"
export PATH="$JAVA_HOME/bin:$PATH"
sdk="${ANDROID_HOME:-${ANDROID_SDK_ROOT:-$HOME/.local/opt/android-sdk}}"
tools="$sdk/build-tools/${BUILD_TOOLS:-34.0.0}"
platform="$sdk/platforms/android-${ANDROID_API:-33}/android.jar"
mkdir -p out
temp=$(mktemp -d out/build.XXXXXX)
trap 'rm -rf "$temp"' EXIT
mkdir "$temp/classes"
./sources.sh "$temp/generated"
javac --release 8 -encoding UTF-8 -classpath "$platform" -d "$temp/classes" "$temp"/generated/*.java src/*.java
"$tools/d8" --min-api 25 --lib "$platform" --output "$temp" "$temp"/classes/ro/voost/lab/route/*.class
"$tools/aapt2" link -I "$platform" --manifest AndroidManifest.xml -o "$temp/base.apk"
(cd "$temp" && touch -t 198001010000 classes.dex && zip -Xq base.apk classes.dex)
"$tools/zipalign" -f 4 "$temp/base.apk" "$temp/route.apk"
"$tools/zipalign" -c 4 "$temp/route.apk"
mv "$temp/route.apk" out/voost-ble-route-unsigned.apk
echo "APK nesemnat · $PWD/out/voost-ble-route-unsigned.apk"
sha256sum out/voost-ble-route-unsigned.apk
