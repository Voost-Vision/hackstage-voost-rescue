#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "$0")/../../.."
here="$PWD/network/mac/stability"
trial=$(mktemp -d "$here/.trial-XXXXXX")
trap 'rm -rf "$trial"' EXIT
if [[ ${1:-} == --queue ]]; then
    cc -std=c11 -O1 -Wall -Wextra -Werror -pedantic -fsanitize=address,undefined \
        -fno-sanitize-recover=all -fno-omit-frame-pointer "$here/queue.c" -o "$trial/queue"
    "$trial/queue"
    exit
fi

# The original simulator lives on another local branch of this repository.
git archive aae69318d8724ba20b236616c2522350737be835 -- \
    chain/tests/recovery network/mac/radio/DeskWire.h | tar -xf - -C "$trial"
ln -s "$PWD/chain/tests/topology" "$trial/chain/tests/topology"
ln -s "$PWD/chain/src" "$trial/chain/src"
ln -s "$PWD"/{android,web} "$trial/"
cd "$trial/chain/tests/recovery"
unset STABILITY_FAULT
case ${1:-} in
    --baseline)
        shift
        RECOVERY_STRICT=0 bash run.sh "$@"
        exit
        ;;
    --fail-check) export STABILITY_FAULT=port; shift ;;
    --fail-write) export STABILITY_FAULT=transport; shift ;;
esac
cp "$here/../radio/DeskWire.h" "$trial/network/mac/radio/"
patch --batch --fuzz=0 -p0 < "$here/simulation.patch"
export RECOVERY_STRICT=1
if [[ -n ${STABILITY_FAULT:-} ]]; then export RECOVERY_STRICT=0; fi
bash run.sh "$@"
