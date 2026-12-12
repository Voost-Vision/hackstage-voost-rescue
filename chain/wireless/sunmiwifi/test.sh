#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
jdk="${JAVA_HOME:-$HOME/.local/opt/jdk-17.0.21+9}"
export PATH="$jdk/bin:$PATH"
sdk="${ANDROID_HOME:-${ANDROID_SDK_ROOT:-$HOME/.local/opt/android-sdk}}"
platform="$sdk/platforms/android-33"
out=$(mktemp -d .test.XXXXXXXX)
trap 'rm -rf "$out"' EXIT
mkdir "$out"/{app,tests}
javac --release 8 -encoding UTF-8 -Xlint:all,-deprecation -Werror \
    -classpath "$platform/android.jar" -d "$out/app" src/LocalWifi.java
javap -verbose "$out"/app/ro/voost/mesh/*.class | python3 tests/api25.py "$platform/data/api-versions.xml"
javac --release 8 -encoding UTF-8 -Xlint:all -Werror -classpath "$out/app" -d "$out/tests" \
    tests/android/{content,os,net,net/wifi}/*.java tests/LocalWifiTest.java
# Exercise the exact SDK-compiled classes. The VM only sees our doubles for android.*.
java -classpath "$out/app:$out/tests" ro.voost.mesh.LocalWifiTest
