#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
mkdir -p build
swiftc -frontend -parse -swift-version 5 Voost/*.swift
swiftc -swift-version 5 -warnings-as-errors -module-cache-path build/cache \
  Voost/Channel.swift Tests/ChannelChecks.swift -o build/channel-checks
build/channel-checks
node Tests/exercise.cjs "$PWD/build/channel-checks"
plutil -lint -- Voost.xcodeproj/project.pbxproj Voost/Info.plist
if [ "$(uname -s)" = Linux ]; then
  mkdir -p build/mock
  swiftc -swift-version 5 -module-cache-path build/cache -module-name CoreBluetooth \
    -parse-as-library -emit-module -emit-module-path build/mock/CoreBluetooth.swiftmodule \
    -emit-object Tests/RadioDouble.swift -o build/mock/CoreBluetooth.o
  swiftc -swift-version 5 -warnings-as-errors -module-cache-path build/cache -I build/mock \
    Voost/Channel.swift Voost/RelayCentral.swift Tests/RadioChecks.swift build/mock/CoreBluetooth.o \
    -o build/radio-checks
  build/radio-checks
fi
