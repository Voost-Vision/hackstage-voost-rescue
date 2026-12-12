#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
jdk=${JAVA_HOME:-"$HOME/.local/opt/jdk-17.0.21+9"}
if [[ ! -x "$jdk/bin/javac" ]]; then
    jdk=$(dirname "$(dirname "$(readlink -f "$(command -v javac)")")")
fi
export PATH="$jdk/bin:$PATH"
build=$(mktemp -d "$PWD/.health-XXXXXX")
trap 'rm -rf "$build"' EXIT
mkdir "$build"/{radio,apps,contact}
node -e 'require("../auto-server/Android25.cjs")(process.argv[1])' "$build/contact"
javac --release 8 -encoding UTF-8 -d "$build/contact" "$build"/contact/*.java ContactProbe.java \
    ../../../android/src/{Frame,BleRelay,BleRelayProtocol}.java
java -ea -cp "$build/contact" ro.voost.mesh.ContactProbe
(cd ../root-loss && node doubles.cjs "$build")
node faults.cjs "$build"
mv "$build/Unit.java" "$build/apps/"
javac --release 8 -encoding UTF-8 -h "$build" -d "$build/radio" "$build"/*.java \
    ../topology/radio/{Context,Handler,Looper,PhoneOrTablet}.java ../root-loss/RootRadio.java
javac --release 8 -encoding UTF-8 -cp "$build/radio" -d "$build/apps" \
    "$build/apps/Unit.java" ../../src/ChainService.java \
    ../../../android/src/{Central,CentralChannel,Radio,RelayChoice,Frame,BleRelay,BleRelayProtocol}.java
cc -std=c11 -Wall -Wextra -Werror -Wno-unused-parameter -fPIC -shared \
    -I"$build" -I"$jdk/include" -I"$jdk/include/linux" ../recovery/wire.c -o "$build/libwire.so"
HEALTH_BUILD="$build" node --test "$@" health.cjs
