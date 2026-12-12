#!/bin/sh
# Împachetează fișierele din commit, cu aceleași căi relative ca în proiect.
set -eu
cd "$(dirname "$0")/../.."
version=$(git rev-parse --verify "${1:-HEAD}^{commit}")
entry='<!doctype html>
<html lang="ro">
<meta charset="utf-8">
<title>Exercițiu · Simulare · Punctul SOS</title>
<meta http-equiv="refresh" content="0;url=concepts/sos/index.html">
<p>Exercițiu · Simulare</p>
<a href="concepts/sos/index.html">Deschide galeria SOS</a>
</html>'
git archive --format=zip --prefix=Voost-SOS/ \
  --add-virtual-file="Voost-SOS/index.html:$entry" \
  --output=concepts/sos/Voost-SOS.zip "$version" -- \
  web/mesh.js network/desk.js concepts/sos/index.html concepts/sos/README.md \
  concepts/sos/verifica.mjs concepts/sos/panorama concepts/sos/detaliu concepts/sos/simultan
