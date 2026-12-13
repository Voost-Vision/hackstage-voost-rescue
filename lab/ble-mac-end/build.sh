#!/bin/sh
set -eu
cd "$(dirname "$0")"
umask 077
app=build/VoostBLEEnd.app
mkdir -p "$app/Contents/MacOS"
plutil -lint Info.plist
cp Info.plist "$app/Contents/Info.plist"
xcrun --sdk macosx clang -mmacosx-version-min=11.0 -fobjc-arc -Wall -Wextra -O2 \
    main.m echo.c -framework AppKit -framework CoreBluetooth -framework Foundation \
    -o "$app/Contents/MacOS/VoostBLEEnd"
printf '%s\n' "$PWD/$app"
