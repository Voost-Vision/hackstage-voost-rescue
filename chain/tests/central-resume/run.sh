#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
jdk=${JAVA_HOME:-"$HOME/.local/opt/jdk-17.0.21+9"}
if [[ ! -x "$jdk/bin/javac" ]]; then
    jdk=$(dirname "$(dirname "$(readlink -f "$(command -v javac)")")")
fi
export PATH="$jdk/bin:$PATH"
tmp=$(mktemp -d "$PWD/.resume-XXXXXX")
trap 'rm -rf "$tmp"' EXIT
central=../../../android/src/Central.java
choice=../../../android/src/RelayChoice.java
if [[ ${1:-} == --central-ref || ${1:-} == --client-ref ]]; then
    ref=$(git rev-parse --verify --end-of-options "$2^{commit}")
    central="$tmp/ref/Central.java"
    mkdir "$tmp/ref"
    git show "$ref:android/src/Central.java" > "$central"
    if [[ $1 == --client-ref ]]; then
        choice="$tmp/ref/RelayChoice.java"
        git show "$ref:android/src/RelayChoice.java" > "$choice"
        echo "Central.java și RelayChoice.java din $ref, restul din copia locală."
    else
        echo "Central.java din $ref, restul din copia locală."
    fi
    shift 2
fi
mkdir "$tmp/radio" "$tmp/apps"
node doubles.cjs "$tmp"
javac --release 8 -encoding UTF-8 -h "$tmp" -d "$tmp/radio" "$tmp"/*.java \
  ../topology/radio/{BluetoothDevice,BluetoothGattServer,Context,Handler,Looper,PhoneOrTablet}.java \
  ../recovery/Mac.java Fault.java
javac --release 8 -encoding UTF-8 -cp "$tmp/radio" -d "$tmp/apps" \
  ../recovery/Unit.java ../../src/ChainService.java "$central" "$choice" \
  ../../../android/src/{CentralChannel,Radio,Frame,BleRelay,BleRelayProtocol}.java
cc -std=c11 -Wall -Wextra -Wno-unused-parameter -Werror -fPIC -shared \
  -I"$tmp" -I"$jdk/include" -I"$jdk/include/linux" ../recovery/wire.c -o "$tmp/libwire.so"
RESUME_BUILD="$tmp" node --test "$@" resume.cjs
