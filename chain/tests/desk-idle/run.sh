#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
work=$(mktemp -d "$PWD/.idle-XXXXXX")
trap 'rm -rf "$work"' EXIT
export DESK_IDLE_BUILD="$work"
export GIT_NO_LAZY_FETCH=1
jdk=${JAVA_HOME:-"$HOME/.local/opt/jdk-17.0.21+9"}
if [[ ! -x "$jdk/bin/javac" ]]; then
    jdk=$(dirname "$(dirname "$(readlink -f "$(command -v javac)")")")
fi
export PATH="$jdk/bin:$PATH"

base= relay= central= mac= service=
while [[ $# -gt 0 ]]; do
    case "$1" in
        --base) base=$(git rev-parse --verify --end-of-options "$2^{commit}") ;;
        --relay) relay=$2 ;;
        --central) central=$2 ;;
        --mac) mac=$2 ;;
        --service) service=$2 ;;
        *) break ;;
    esac
    shift 2
done

# Read a consistent set of files from a local commit or the current checkout.
stage() {
    local ref=$1 file
    shift
    if [[ -n "$ref" ]]; then
        ref=$(git rev-parse --verify --end-of-options "$ref^{commit}")
    fi
    for file in "$@"; do
        if [[ -n "$ref" ]]; then
            git cat-file blob "$ref:$file" > "$work/src/${file##*/}"
        else
            cp "../../../$file" "$work/src/"
        fi
        printf '%s · %s · %s\n' "$file" "${ref:-local}" "$(git hash-object "$work/src/${file##*/}")"
    done
}

mkdir "$work"/{src,radio,apps}
stage "$base" android/src/{CentralChannel,RelayChoice,Radio,Frame,BleRelayProtocol}.java web/mesh.js
stage "${relay:-$base}" android/src/BleRelay.java
stage "${central:-$base}" android/src/Central.java
stage "${service:-$base}" chain/src/ChainService.java
stage "${mac:-$base}" network/mac/radio/{DeskRadio.m,DeskWire.h,DeskRecovery.h}
if ! grep -q 'VSTTimerSeconds(' "$work/src/DeskRadio.m"; then
    echo 'Versiunea Mac nu are controlul de repaus. Indică o versiune locală cu --mac 772600e.' >&2
    exit 2
fi
node doubles.cjs "$work"
javac --release 8 -encoding UTF-8 -h "$work" -d "$work/radio" "$work"/*.java Mac.java \
    ../topology/radio/{BluetoothGattServer,Context,Handler,Looper,PhoneOrTablet}.java
javac --release 8 -encoding UTF-8 -cp "$work/radio" -d "$work/apps" "$work/src"/*.java
cc -std=c11 -Wall -Wextra -Werror -Wno-unused-parameter -fPIC -shared \
    -I"$work" -I"$work/src" -I"$jdk/include" -I"$jdk/include/linux" desk.c -o "$work/libwire.so"
node --test "$@" idle.cjs
