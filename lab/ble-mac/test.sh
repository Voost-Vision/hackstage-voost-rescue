#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")"
umask 077
mkdir -p build
work=$(mktemp -d build/test.XXXXXX)
trap 'rm -rf "$work"' EXIT
bash -n build.sh
node --check run.mjs
cc -std=c11 -Wall -Wextra -Werror -pedantic Hop.c tests/check.c -o "$work/check"
"$work/check"
