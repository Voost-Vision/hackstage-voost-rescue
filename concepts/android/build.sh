#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/../.."
export JAVA_HOME="${JAVA_HOME:-$HOME/.local/opt/jdk-17.0.21+9}"
export PATH="$JAVA_HOME/bin:$PATH"
sdk="${ANDROID_HOME:-${ANDROID_SDK_ROOT:-$HOME/.local/opt/android-sdk}}"
tools="$sdk/build-tools/${BUILD_TOOLS:-34.0.0}"
platform="$sdk/platforms/android-${ANDROID_API:-33}/android.jar"
out=build/android
mkdir -p "$out" .data
temp=$(mktemp -d "$out/gallery.XXXXXX")
trap 'rm -rf "$temp"' EXIT
mkdir "$temp/classes" "$temp/assets"
node concepts/mobile/pachet.mjs
cp concepts/mobile/build/Voost-Rescue-Mesh.html "$temp/assets/index.html"
javac -encoding UTF-8 --release 8 -classpath "$platform" -d "$temp/classes" concepts/android/GalleryActivity.java
"$tools/d8" --min-api 23 --lib "$platform" --output "$temp" "$temp"/classes/ro/voost/galerie/*.class
"$tools/aapt2" compile --dir concepts/android/res -o "$temp/res.zip"
"$tools/aapt2" link -I "$platform" --manifest concepts/android/AndroidManifest.xml \
    -A "$temp/assets" "$temp/res.zip" -o "$temp/base.apk"
(cd "$temp" && zip -q base.apk classes.dex)
"$tools/zipalign" -f 4 "$temp/base.apk" "$temp/aligned.apk"
android/sign-demo.sh "$tools" "$temp/aligned.apk" "$out/voost-variante.apk"
if "$tools/aapt2" dump permissions "$out/voost-variante.apk" | grep -q 'uses-permission'; then
    echo 'Galeria trebuie să funcționeze fără permisiuni.' >&2
    exit 1
fi
