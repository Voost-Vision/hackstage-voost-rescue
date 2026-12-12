#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
jdk=${JAVA_HOME:-"$HOME/.local/opt/jdk-17.0.21+9"}
if [[ ! -x "$jdk/bin/javac" ]]; then
    jdk=$(dirname "$(dirname "$(readlink -f "$(command -v javac)")")")
fi
export PATH="$jdk/bin:$PATH"
tmp=$(mktemp -d "$PWD/.root-loss-XXXXXX")
trap 'rm -rf "$tmp"' EXIT
mkdir "$tmp/radio" "$tmp/apps"
node doubles.cjs "$tmp"
mv "$tmp/Unit.java" "$tmp/apps/Unit.java"
javac --release 8 -encoding UTF-8 -h "$tmp" -d "$tmp/radio" "$tmp"/*.java \
  ../topology/radio/{BluetoothGattServer,Context,Handler,Looper,PhoneOrTablet}.java \
  ../recovery/Mac.java RootRadio.java
javac --release 8 -encoding UTF-8 -cp "$tmp/radio" -d "$tmp/apps" \
  "$tmp/apps/Unit.java" ../../src/ChainService.java \
  ../../../android/src/{Central,CentralChannel,RelayChoice,Radio,Frame,BleRelay,BleRelayProtocol}.java
cc -std=c11 -Wall -Wextra -Wno-unused-parameter -Werror -fPIC -shared \
  -I"$tmp" -I"$jdk/include" -I"$jdk/include/linux" ../recovery/wire.c -o "$tmp/libwire.so"
ROOT_LOSS_BUILD="$tmp" node --test "$@" root-loss.cjs
