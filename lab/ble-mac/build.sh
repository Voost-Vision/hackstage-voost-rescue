#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")"
umask 077
export MACOSX_DEPLOYMENT_TARGET=12.0
app=build/VoostHopLab.app
mkdir -p "$app/Contents/MacOS"
plutil -lint Info.plist
cp Info.plist "$app/Contents/"
xcrun clang -std=c11 -O2 -Wall -Wextra -Werror -c Hop.c -o build/Hop.o
xcrun swiftc -swift-version 5 -O -import-objc-header Hop.h main.swift build/Hop.o \
    -framework AppKit -framework CoreBluetooth -framework CryptoKit \
    -o "$app/Contents/MacOS/VoostHopLab"
# Local ad hoc bundle only. No signing identity or provisioning profile.
codesign --force --sign - --timestamp=none "$app"
codesign --verify --strict "$app"
