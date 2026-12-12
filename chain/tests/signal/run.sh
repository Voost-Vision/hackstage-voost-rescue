#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
jdk="${JAVA_HOME:-$HOME/.local/opt/jdk-17.0.21+9}"
if [[ -x "$jdk/bin/javac" ]]; then export PATH="$jdk/bin:$PATH"; fi
classes=$(mktemp -d .classes.XXXXXX)
trap 'rm -rf "$classes"' EXIT
javac --release 8 -encoding UTF-8 -d "$classes" ../../src/SignalScreen.java android/*/*.java SignalProbe.java
java -Djava.awt.headless=true -ea -cp "$classes" ro.voost.mesh.SignalProbe
