#!/bin/sh
set -eu
cd "$(dirname "$0")"
build=$(mktemp -d "$PWD/.route.XXXXXXXX")
trap 'rm -rf "$build"' EXIT
swiftc -swift-version 5 -parse-as-library -module-cache-path "$build/modules" \
    ../NetworkRoute.swift RouteChecks.swift -o "$build/checks"
node exercise.cjs "$build/checks"
