#!/bin/sh
# Build the project's patched lab radio and Android JVM doubles only in our scratch directory.
set -eu
cd "$(dirname "$0")"
umask 077
export PATH="${JAVA_HOME:-$HOME/.local/opt/jdk-17.0.21+9}/bin:$PATH"
mkdir -p build
work=$(mktemp -d "$PWD/build/route.XXXXXXXX")
trap 'rm -rf "$work"' EXIT
export TMPDIR="$work"
cc -std=c11 -D_POSIX_C_SOURCE=200809L -Wall -Wextra -Werror -pedantic -I. \
   echo.c tests/probe.c -l:libcrypto.so.3 -o "$work/probe"
node ../ble-route/tests/android.cjs "$work"
mkdir "$work/generated"
for file in Frame Radio CentralChannel Central RelayChoice BleRelayProtocol BleRelay; do
    sed 's/^package ro\.voost\.mesh;$/package ro.voost.lab.route;/' \
        "../../android/src/$file.java" > "$work/generated/$file.java"
done
patch -s -d "$work/generated" -p0 --batch --forward --fuzz=0 < ../ble-route/radio.patch
javac -encoding UTF-8 -d "$work/classes" "$work"/android/*.java "$work"/generated/*.java \
      ../ble-route/src/Plan.java ../ble-route/src/Relay.java tests/Bridge.java
python3 -IB tests/route.py "$work"
