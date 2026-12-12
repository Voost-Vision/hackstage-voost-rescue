#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
mkdir -p build
work=$(mktemp -d "$PWD/build/checks.XXXXXXXX")
trap 'rm -rf "$work"' EXIT
swiftc -swift-version 5 -parse-as-library -module-name CoreBluetooth \
  -emit-module -emit-module-path "$work/CoreBluetooth.swiftmodule" \
  -emit-object Tests/CoreBluetooth.swift -o "$work/CoreBluetooth.o"
swiftc -swift-version 5 -I "$work" ../Voost/Channel.swift RelayRouter.swift RelayService.swift \
  Tests/RelayChecks.swift "$work/CoreBluetooth.o" -o "$work/checks"
"$work/checks"
node Tests/exercise.cjs "$work/checks"
