#!/bin/sh
set -eu
cd "$(dirname "$0")"
umask 077
usage() { echo 'Utilizare: ./run.sh fixed:2:2|fixed:3:3 secunde (1–600)' >&2; exit 2; }
[ "$#" -eq 2 ] || usage
case "$1" in fixed:2:2|fixed:3:3) ;; *) usage ;; esac
case "$2" in ''|*[!0-9]*|0*|????*) usage ;; esac
[ "$2" -le 600 ] || usage
app="$PWD/build/VoostBLEEnd.app"
[ -x "$app/Contents/MacOS/VoostBLEEnd" ] || { echo 'Rulează întâi ./build.sh' >&2; exit 1; }
log=$(mktemp -d "$PWD/build/session.XXXXXXXX")/events.jsonl
/usr/bin/open -n "$app" --args "$1" "$2" "$log"
printf '%s\n' "$log"
