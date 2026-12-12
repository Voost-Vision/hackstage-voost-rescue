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
temp=$(mktemp -d "$out/run.XXXXXX")
trap 'rm -rf "$temp"' EXIT
mkdir "$temp/classes"
javac -encoding UTF-8 --release 8 -classpath "$platform" -d "$temp/classes" android/src/*.java
javac -encoding UTF-8 -classpath "$temp/classes" -d "$temp/tests" tests/Frames.java tests/Combined.java
java -ea -cp "$temp/classes:$temp/tests" ro.voost.mesh.Frames
java -ea -cp "$temp/classes:$temp/tests" ro.voost.mesh.Combined
test "${1:-}" != --java-only || exit 0
for asset in web/{index.html,style.css,mesh.js,app.js}; do test -s "$asset"; done
"$tools/d8" --min-api 23 --lib "$platform" --output "$temp" "$temp"/classes/ro/voost/mesh/*.class
"$tools/aapt2" link -I "$platform" --manifest android/AndroidManifest.xml -A web -o "$temp/base.apk"
(cd "$temp" && zip -q base.apk classes.dex)
"$tools/zipalign" -f 4 "$temp/base.apk" "$temp/aligned.apk"
# Local demonstration signature only. Reuse it for upgrades from this checkout.
umask 077
if [[ ! -f .data/demo.jks ]]; then
    openssl rand -hex 24 > .data/demo.pass
    keytool -genkeypair -alias exercitiu -keyalg RSA -keysize 2048 -validity 3650 \
        -keystore .data/demo.jks -storepass:file .data/demo.pass -dname "CN=Voost Exercitiu"
fi
"$tools/apksigner" sign --ks .data/demo.jks --ks-pass file:.data/demo.pass \
    --out "$out/voost.apk" "$temp/aligned.apk"
"$tools/apksigner" verify --verbose "$out/voost.apk"
"$tools/aapt2" dump permissions "$out/voost.apk"
sha256sum "$out/voost.apk"
