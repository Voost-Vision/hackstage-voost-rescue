#!/bin/sh
set -eu
cd "$(dirname "$0")"
umask 077
mkdir -p build
work=$(mktemp -d "$PWD/build/test.XXXXXXXX")
trap 'rm -rf "$work"' EXIT
export TMPDIR="$work"
cc -std=c11 -D_POSIX_C_SOURCE=200809L -Wall -Wextra -Werror -pedantic -I. \
   echo.c tests/probe.c -l:libcrypto.so.3 -o "$work/probe"
python3 -IB tests/test_echo.py "$work/probe"
