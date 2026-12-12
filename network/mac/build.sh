#!/bin/bash
# Aplicația macOS este compilată separat de stația aflată în exercițiu.
set -euo pipefail
cd "$(dirname "$0")/../.."
out="${1:-build/mac/Voost Dispecerat.app}"
if [[ $out != *.app || -e $out || -L $out ]]; then
    echo 'Alege un pachet .app nou pentru compilare.' >&2
    exit 1
fi
parent=$(dirname "$out")
mkdir -p "$parent"
tmp=$(mktemp -d "$parent/.voost.XXXXXXXX")
trap 'rm -rf -- "$tmp"' EXIT
app="$tmp/Voost Dispecerat.app"
mkdir -p "$app/Contents/MacOS"
plutil -lint network/mac/Info.plist
cp network/mac/Info.plist "$app/Contents/Info.plist"
xcrun clang -fobjc-arc -framework Cocoa -framework WebKit -framework CoreBluetooth \
    network/mac/Operator.m network/mac/radio/DeskRadio.m -o "$app/Contents/MacOS/Operator"
codesign --force --sign - "$app"
codesign --verify --strict "$app"
mv "$app" "$out"
printf 'Stație de exercițiu pregătită · %s\n' "$out"
