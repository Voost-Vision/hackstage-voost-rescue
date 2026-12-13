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
java -ea -cp "$work/classes" ro.voost.blehop.Probe
python3 -B -m unittest discover -s tests -p "test_*.py"
