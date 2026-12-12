#!/usr/bin/env bash
set -euo pipefail
tools=$1
aligned=$2
apk=$3
# Local demonstration signature only. Reuse it for upgrades from this checkout.
umask 077
if [[ ! -f .data/demo.jks ]]; then
    openssl rand -hex 24 > .data/demo.pass
    keytool -genkeypair -alias exercitiu -keyalg RSA -keysize 2048 -validity 3650 \
        -keystore .data/demo.jks -storepass:file .data/demo.pass -dname "CN=Voost Exercitiu"
fi
"$tools/apksigner" sign --ks .data/demo.jks --ks-pass file:.data/demo.pass \
    --out "$apk" "$aligned"
"$tools/apksigner" verify --verbose "$apk"
"$tools/aapt2" dump permissions "$apk"
sha256sum "$apk"
