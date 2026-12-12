#!/bin/sh
# Numai traficul local al probei are o cale spre serviciu.
exec "${VOOST_CHROME:-google-chrome}" --disable-component-update --disable-background-networking \
    --disable-sync --no-pings --disable-quic --proxy-server=http://127.0.0.1:0 \
    '--proxy-bypass-list=127.0.0.1' '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1' "$@"
