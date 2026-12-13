#!/usr/bin/env bash
# Probe locale ale produsului. Vezi tests/OFFLINE.md.
set -euo pipefail

usage() {
    echo 'Utilizare: tests/run.sh [--minimal | --browser]'
}
if (( $# > 1 )); then usage >&2; exit 2; fi
case ${1-} in
    ''|--minimal) mode=minimal ;;
    --browser) mode=browser ;;
    -h|--help) usage; exit 0 ;;
    *) usage >&2; exit 2 ;;
esac
cd "$(dirname "$0")/.."
shopt -s globstar

fail() { echo "EROARE · $*" >&2; exit 1; }
section() { printf '\n== %s ==\n' "$*"; }

# Aceeași ordine ca în probele Node care pornesc Java.
local_jdk="$HOME/.local/opt/jdk-17.0.21+9"
if [[ -z ${JAVA_HOME:-} && -x "$local_jdk/bin/javac" ]]; then
    export JAVA_HOME="$local_jdk"
fi
if [[ -n ${JAVA_HOME:-} ]]; then
    [[ -x "$JAVA_HOME/bin/java" && -x "$JAVA_HOME/bin/javac" ]] || fail "Verifică JAVA_HOME (JDK 17)."
    export PATH="$JAVA_HOME/bin:$PATH"
fi
for tool in node python3 java javac cc keytool; do
    command -v "$tool" >/dev/null || fail "Lipsește $tool. Vezi tests/OFFLINE.md."
done

work=$(mktemp -d "${TMPDIR:-/tmp}/voost-tests.XXXXXXXX")
trap 'rm -rf -- "$work"' EXIT
# Probele folosesc propriile dubluri. Blochează o căutare accidentală în PATH.
for tool in adb ssh; do
    cat > "$work/$tool" <<'BLOCK'
#!/bin/sh
echo "Comandă blocată în proba offline: ${0##*/}" >&2
: > "${0%/*}/blocked"
exit 126
BLOCK
    chmod +x "$work/$tool"
done
export PATH="$work:$PATH" PYTHONDONTWRITEBYTECODE=1
for tool in adb ssh; do
    [[ $(command -v "$tool") == "$work/$tool" ]] || fail "Protecția pentru $tool nu este activă. Verifică TMPDIR."
done
unset CAPTURE ORBIT_SHOTS SOS_WEB_INDEX PYTHON NODE_USE_ENV_PROXY STABILITY_FAULT DESK_IDLE_CONTROL BLE_CENTRAL_REF
export NO_PROXY=127.0.0.1,localhost no_proxy=127.0.0.1,localhost

section "Voost · $mode · alerte fictive, legături simulate și HTTP pe 127.0.0.1"
node --version
python3 --version
javac -version
echo 'OMIS · aparate, radio fizic, LAN, Swift/Xcode, semnare, filme și evaluare.'
if [[ $mode == browser ]]; then
    if [[ -z ${CHROME:-} ]]; then
        CHROME=$(command -v google-chrome || command -v chromium || command -v chromium-browser) ||
            fail "Lipsește Chrome/Chromium local. Setează CHROME sau folosește --minimal."
    fi
    VOOST_CHROME=$(command -v "$CHROME") || fail "Executabilul CHROME nu a fost găsit."
    export VOOST_CHROME
    "$VOOST_CHROME" --version
    # Fără rezoluție externă. Numai loopback ocolește proxy-ul inactiv.
    cat > "$work/browser" <<'BROWSER'
#!/bin/sh
exec "$VOOST_CHROME" --disable-background-networking --disable-component-update \
    --disable-sync --disable-quic --no-pings --proxy-server=http://127.0.0.1:0 \
    '--proxy-bypass-list=127.0.0.1;localhost' \
    '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1, EXCLUDE localhost' "$@"
BROWSER
    chmod +x "$work/browser"
    export CHROME="$work/browser"
else
    # network/test_network.py activează pagina consolei prin simpla prezență a CHROME.
    unset CHROME
    echo 'OMIS · browser (tests/ui, gestul Android, tests/late-flow, desktop, hall, consola network). Adaugă --browser pentru aceste probe.'
fi

section 'Poziția după SOS, compatibilitatea stației și selecția pe harta simulată'
# O clonă parțială nu trebuie să descarce obiecte Git în timpul probei.
old=4365acd77a8d6ec621c77e800cdabcc7cea4a2e1
late_options=(--test-concurrency=3)
if [[ ! -e .git ]] ||
   ! GIT_ALLOW_PROTOCOL='' git cat-file -e "$old:web/mesh.js" 2>/dev/null ||
   ! GIT_ALLOW_PROTOCOL='' git cat-file -e "$old:network/fast/fast.js" 2>/dev/null; then
    echo 'OMIS · numai comparația din tests/late-fix/compat.test.cjs cu Mesh și FastBLE din 4365acd (Git sau surse istorice indisponibile local). Proba cu trei relee rulează.'
    late_options+=(--test-skip-pattern='^stația geografică anterioară ')
fi
GIT_ALLOW_PROTOCOL='' node --test "${late_options[@]}" \
    tests/late-fix/*.test.cjs network/mac/maps/tests/selection.test.cjs

section 'Mesh A/B, BLE, dispecerat, laborator, sală, protocolul și jurnalul lanțului'
node --test --test-concurrency=3 tests/mesh.test.cjs tests/trial-log/trial-log.test.mjs \
    tests/{geo-packet,phone-fix}/*.test.cjs tests/{BleRelay,Central,RelayChoice}.test.cjs \
    tests/ble-stability/*.test.cjs \
    desktop/tests/receiver.test.cjs lab/*.test.mjs hall/formulas.test.mjs \
    hall/auto/model.test.mjs presentation/replay/trace.test.cjs tests/latency/lab.test.mjs \
    network/fast/fast.test.cjs network/mac/radio/tests/radio.test.cjs \
    network/mac/radio/resume/resume.test.cjs chain/tests/t1-recovery/recovery.test.cjs \
    chain/tests/{auto-central,auto-server,topology,burst,fairness,path-quality}/*.test.cjs \
    chain/tests/protocol/chain.test.cjs chain/tests/service/service.test.cjs chain/tests/log/{log.test,incidents}.cjs

section 'Java · cadre, roluri grupate și ruta HTTP pe loopback'
javac --release 8 -encoding UTF-8 -d "$work" \
    android/src/{Frame,CentralChannel,BleRelayProtocol,NetworkRoute}.java tests/NetworkRouteTest.java
# Frames și Combined folosesc String.repeat din JDK-ul gazdă.
javac -encoding UTF-8 -cp "$work" -d "$work" tests/{Frames,Combined}.java
for probe in Frames Combined NetworkRouteTest; do
    java -ea -cp "$work" "ro.voost.mesh.$probe"
done
section 'Semnal pe tot ecranul și recuperarea lanțului cu stație BLE simulată'
bash chain/tests/signal/run.sh
RECOVERY_STRICT=1 bash chain/tests/recovery/run.sh
bash chain/tests/root-loss/run.sh
bash chain/tests/central-resume/run.sh
bash tests/ble-stability/route.sh
bash chain/tests/relay-health/run.sh
bash chain/tests/desk-idle/run.sh
bash chain/tests/geo-route/run.sh

# Din verificarea hubului alegem doar simularea JVM, fără DEX sau APK.
hub=chain/wireless/hub
if [[ -f $hub/tests/HotspotTest.java ]]; then
    section 'Diagnostic wireless · hotspot și server simulate'
    javac --release 8 -encoding UTF-8 -d "$work" "$hub/src/Hotspot.java" \
        "$hub/tests/doubles/HubServer.java" "$hub"/tests/android/{net/wifi,os,content}/*.java \
        "$hub/tests/HotspotTest.java"
    java -ea -cp "$work" ro.voost.hub.HotspotTest
else
    echo "OMIS · $hub/tests/HotspotTest.java lipsește din această copie."
fi

section 'Stație HTTP · Python, Node și două telefoane simulate'
python3 -B network/test_network.py
python3 -B -m unittest network.tests.backend.test_backend -v
node ios/Network/Tests/exercise.cjs --server-only
section 'Diagnostic local · trei tablete simulate și legătură TLS pe loopback'
bash chain/wireless/tests/run.sh

# Procese separate pentru modulele cu importuri locale, inclusiv subdirectoare
# fără __init__.py. Nu executăm comenzile de colectare pe aparate.
for dir in chain/collect chain/report chain/timing tests/devices/{chain,auto,readiness,signal} chain/wireless chain/wired; do
    found=false
    for suite in "$dir"/**/test*.py; do
        [[ -f "$suite" ]] || continue
        found=true
        section "Python · $suite"
        python3 -B -m unittest discover -s "${suite%/*}" -p "${suite##*/}" -v
    done
    if [[ $found == false ]]; then
        case $dir in
            chain/wireless|chain/wired) echo "OMIS · $dir fără teste Python în această copie." ;;
            *) fail "Lipsesc probele Python din $dir." ;;
        esac
    fi
done

if [[ $mode == browser ]]; then
    section 'Mac · reluarea recepției și continuitatea după 1.000 de cazuri'
    node --test network/mac/relaunch/relaunch.test.cjs
    python3 -B -m unittest -v network.mac.continuity.test_screen
    section 'Chrome local · simulator A/B, poziție, Orbită, rază, dispecerat și sală'
    late_ui=(tests/phone-fix/{gesture,renderer}.test.mjs tests/late-flow/{flow,reconnect}.test.mjs)
    if compgen -G 'tests/ui/sos-late*.test.mjs' >/dev/null; then
        late_ui+=(tests/ui/sos-late*.test.mjs)
    else
        echo 'OMIS · tests/ui/sos-late*.test.mjs lipsesc din această copie.'
    fi
    node --test --test-concurrency=1 tests/ui/{simulator,location,orbit,sos-fix}.test.mjs \
        "${late_ui[@]}" \
        tests/ui/range*.test.mjs tests/field-alert/field.test.mjs tests/next-trial/next-trial.test.mjs tests/trial-log/panel.test.mjs \
        desktop/tests/browser.test.cjs hall/browser.test.mjs hall/auto/browser.test.mjs \
        network/mentor/test.cjs presentation/replay/browser.test.mjs
fi
[[ ! -e "$work/blocked" ]] || fail "O probă a încercat să invoce adb sau ssh prin PATH."
section "OK · $mode · două cazuri simulate, doar telefonul ales confirmă preluarea"
