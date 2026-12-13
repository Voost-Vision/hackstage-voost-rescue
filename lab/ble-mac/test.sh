#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")"
umask 077
mkdir -p build
work=$(mktemp -d build/test.XXXXXX)
trap 'rm -rf "$work"' EXIT
bash -n build.sh
node --check run.mjs
node tests/report.mjs
cc -std=c11 -Wall -Wextra -Werror -pedantic Hop.c tests/check.c -o "$work/check"
"$work/check"

# Use the lab's own Android doubles and source files in this private build only.
if [[ -z "${JAVA_HOME:-}" && -d "$HOME/.local/opt/jdk-17.0.21+9" ]]; then
    JAVA_HOME="$HOME/.local/opt/jdk-17.0.21+9"
fi
if [[ -n "${JAVA_HOME:-}" ]]; then export PATH="$JAVA_HOME/bin:$PATH"; fi
cc -std=c11 -Wall -Wextra -Werror -pedantic Hop.c tests/round.c -o "$work/round"
node ../ble-hop/tests/doubles.cjs "$work"
for file in Frame CentralChannel BleRelayProtocol; do
    sed 's/^package ro.voost.mesh;$/package ro.voost.blehop;/' "../../android/src/$file.java" > "$work/$file.java"
done
javac -encoding UTF-8 --release 17 -d "$work/classes" "$work"/*.java ../ble-hop/src/*.java tests/RelayProbe.java
java -ea -cp "$work/classes" ro.voost.blehop.RelayProbe "$work/round"
