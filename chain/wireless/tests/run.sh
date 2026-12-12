#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
jdk="${JAVA_HOME:-$HOME/.local/opt/jdk-17.0.21+9}"
export PATH="$jdk/bin:$PATH"
umask 077
work=$(mktemp -d "${TMPDIR:-/tmp}/voost-tls.XXXXXXXX")
trap 'rm -rf -- "$work"' EXIT
javac --release 8 -encoding UTF-8 -Xlint:all -Werror -d "$work" shared/*.java server/Collector.java \
    client/*.java tests/android/util/Base64.java tests/ClientProbe.java tests/TransportTest.java
# Disposable test-only identity, created locally and never included in an APK.
keytool -genkeypair -alias test -storetype PKCS12 -keystore "$work/local.p12" -storepass voost-fictiv \
    -dname "CN=Voost Test" -keyalg EC -groupname secp256r1 -validity 1
java -ea -cp "$work" ro.voost.hub.TransportTest "$work/local.p12"
