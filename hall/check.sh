#!/bin/sh
# Keep even the disposable Chrome profiles inside hall/.
set -eu
cd "$(dirname "$0")"
mkdir -p .data
temp=$(mktemp -d "$PWD/.data/run.XXXXXXXX")
trap 'rm -rf -- "$temp"' EXIT
mkdir -p "$temp/tests/ui" "$temp/hall"
ln -s "$PWD/../web" "$temp/web"
ln -s "$PWD/../tests/ui/chrome.mjs" "$PWD/../tests/ui/simulator.test.mjs" "$temp/tests/ui/"
ln -s "$PWD/browser.test.mjs" "$PWD/index.html" "$temp/hall/"
if [ -f ../tests/ui/range.test.mjs ]; then
  ln -s "$PWD/../tests/ui/range.test.mjs" "$temp/tests/ui/"
fi
node --preserve-symlinks --preserve-symlinks-main --test formulas.test.mjs "$temp/hall/browser.test.mjs" "$temp"/tests/ui/*.test.mjs
