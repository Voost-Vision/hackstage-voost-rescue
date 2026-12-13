#!/usr/bin/env bash
set -euo pipefail
export TZ=UTC
cd "$(dirname "$0")"
export JAVA_HOME="${JAVA_HOME:-$HOME/.local/opt/jdk-17.0.21+9}"
export PATH="$JAVA_HOME/bin:$PATH"
source ../ble-hop/sdk.sh
apk="out/voost-ble-route$suffix-unsigned.apk"
mkdir -p out
temp=$(mktemp -d out/build.XXXXXX)
trap 'rm -rf "$temp"' EXIT
mkdir "$temp/classes"
./sources.sh "$temp/generated"
javac --release 8 -encoding UTF-8 -classpath "$platform" -d "$temp/classes" "$temp"/generated/*.java src/*.java
"$tools/d8" --min-api 25 --lib "$platform" --output "$temp" "$temp"/classes/ro/voost/lab/route/*.class
"$tools/aapt2" link -I "$platform" --target-sdk-version "$api" --manifest AndroidManifest.xml -o "$temp/base.apk"
(cd "$temp" && touch -t 198001010000 classes.dex && zip -Xq base.apk classes.dex)
"$tools/zipalign" -f 4 "$temp/base.apk" "$temp/route.apk"
check_apk "$temp/route.apk"
mv "$temp/route.apk" "$apk"
sha256sum "$apk"
