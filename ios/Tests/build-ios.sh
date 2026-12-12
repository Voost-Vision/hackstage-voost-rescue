#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
set -- index.html style.css mesh.js orbit.css orbit.js range.css range.js trial-log.js sos-fix.js app.js
for file do
  if [ ! -s "../web/$file" ]; then
    echo "Lipsește web/$file. Folosește versiunea integrată a proiectului." >&2
    exit 1
  fi
done
xcodebuild -jobs "${XCODE_JOBS:-2}" -project Voost.xcodeproj -scheme Voost -configuration Debug \
  -destination 'generic/platform=iOS Simulator' -derivedDataPath "$PWD/build/DerivedData" \
  CODE_SIGNING_ALLOWED=NO build
app=build/DerivedData/Build/Products/Debug-iphonesimulator/Voost.app
for file do
  cmp "../web/$file" "$app/web/$file"
done
echo "OK · aplicație compilată pentru simulator cu resursele comune"
