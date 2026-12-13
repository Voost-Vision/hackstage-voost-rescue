#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
export JAVA_HOME="${JAVA_HOME:-$HOME/.local/opt/jdk-17.0.21+9}"
export PATH="$JAVA_HOME/bin:$PATH"
mkdir -p build
work=$(mktemp -d build/test.XXXXXX)
trap 'rm -rf "$work"' EXIT
node tests/doubles.cjs "$work"
for file in Frame CentralChannel BleRelayProtocol; do
    sed 's/^package ro.voost.mesh;$/package ro.voost.blehop;/' "../../android/src/$file.java" > "$work/$file.java"
done
javac -encoding UTF-8 --release 8 -d "$work/classes" "$work"/*.java src/*.java tests/*.java
java -ea -cp "$work/classes" ro.voost.blehop.Probe "$work/results"
# The ordinary API 25 path cannot rely on extended advertising or the modern bar APIs.
mv "$work"/classes/android/{bluetooth/le/AdvertisingSet*,graphics/Insets,view/WindowInsetsController,view/WindowInsets\$Type}.class "$work/"
java -ea -cp "$work/classes" ro.voost.blehop.Probe api25
HOP_JVM_RESULTS="$work/results" python3 -B -m unittest discover -s tests -p "test_*.py"
